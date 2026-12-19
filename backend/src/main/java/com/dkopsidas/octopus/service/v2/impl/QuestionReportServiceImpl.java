package com.dkopsidas.octopus.service.v2.impl;

import com.dkopsidas.octopus.domain.dto.v2.CourseFixesSeenDto;
import com.dkopsidas.octopus.domain.dto.v2.CourseResolvedUpdateItemDto;
import com.dkopsidas.octopus.domain.dto.v2.CourseResolvedUpdatesDto;
import com.dkopsidas.octopus.domain.dto.v2.CreateQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.CreatedQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.MyQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.PublicResolvedReportDto;
import com.dkopsidas.octopus.domain.dto.v2.QuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.ReportCountsDto;
import com.dkopsidas.octopus.domain.dto.v2.ResolveQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.UnreadReportCountDto;
import com.dkopsidas.octopus.domain.entity.AuditAction;
import com.dkopsidas.octopus.domain.entity.Question;
import com.dkopsidas.octopus.domain.entity.QuestionReport;
import com.dkopsidas.octopus.domain.entity.QuizAttempt;
import com.dkopsidas.octopus.domain.entity.ReportReason;
import com.dkopsidas.octopus.domain.entity.ReportStatus;
import com.dkopsidas.octopus.domain.entity.User;
import com.dkopsidas.octopus.domain.entity.UserRole;
import com.dkopsidas.octopus.mapper.QuestionMapper;
import com.dkopsidas.octopus.repository.CourseRepository;
import com.dkopsidas.octopus.repository.QuestionReportRepository;
import com.dkopsidas.octopus.repository.QuestionRepository;
import com.dkopsidas.octopus.repository.QuizAttemptRepository;
import com.dkopsidas.octopus.repository.UserCourseReportSeenRepository;
import com.dkopsidas.octopus.repository.UserRepository;
import com.dkopsidas.octopus.security.audit.AuditEvent;
import com.dkopsidas.octopus.service.BadgeEvaluationService;
import com.dkopsidas.octopus.service.v2.QuestionReportService;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@RequiredArgsConstructor
@Service
public class QuestionReportServiceImpl implements QuestionReportService {

    private static final Set<ReportStatus> ACTIVE_STATUSES = EnumSet.of(ReportStatus.OPEN, ReportStatus.IN_PROGRESS);
    private static final Set<ReportStatus> CLOSED_STATUSES = EnumSet.of(ReportStatus.RESOLVED, ReportStatus.DISMISSED);
    private static final Duration COURSE_UPDATES_WINDOW = Duration.ofDays(14);
    private static final int COURSE_UPDATES_FETCH_LIMIT = 100;
    private static final int COURSE_UPDATES_ITEM_LIMIT = 50;

    private final QuestionReportRepository reportRepository;
    private final QuestionRepository questionRepository;
    private final QuizAttemptRepository attemptRepository;
    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final UserCourseReportSeenRepository seenRepository;
    private final QuestionMapper questionMapper;
    private final BadgeEvaluationService badgeEvaluationService;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public CreatedQuestionReportDto createReport(Long questionId, CreateQuestionReportDto dto, UUID reporterId) {
        Question question = questionRepository.findById(questionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found"));
        if (!question.getIsActive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Question is not active");
        }

        User reporter = requireActiveUser(reporterId);
        if (reportRepository.existsByReporterIdAndQuestionIdAndStatusIn(reporterId, questionId, ACTIVE_STATUSES)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Έχεις ήδη μια ενεργή αναφορά για αυτή την ερώτηση.");
        }

        QuizAttempt attempt = resolveOptionalAttempt(dto.attemptId(), question.getCourse().getId(), reporterId);

        QuestionReport report = new QuestionReport();
        report.setQuestion(question);
        report.setAttempt(attempt);
        report.setReporter(reporter);
        report.setReason(dto.reason());
        report.setComment(trimToNull(dto.comment()));
        report.setStatus(ReportStatus.OPEN);

        QuestionReport saved;
        try {
            saved = reportRepository.saveAndFlush(report);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Έχεις ήδη μια ενεργή αναφορά για αυτή την ερώτηση.", ex);
        }

        eventPublisher.publishEvent(AuditEvent.success(
                reporter.getId(),
                reporter.getUsername(),
                AuditAction.QUESTION_REPORT_CREATED,
                "QUESTION_REPORT",
                saved.getId().toString(),
                "Reported question #" + questionId + " (" + dto.reason() + ")"
        ));

        return new CreatedQuestionReportDto(
                saved.getId(),
                questionId,
                saved.getStatus(),
                saved.getReason(),
                saved.getComment(),
                saved.getCreated()
        );
    }

    @Override
    @Transactional(readOnly = true)
    public Page<QuestionReportDto> listReports(
            ReportStatus status,
            Long courseId,
            ReportReason reason,
            boolean mineOnly,
            UUID actorId,
            Pageable pageable
    ) {
        Specification<QuestionReport> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (courseId != null) {
                predicates.add(cb.equal(root.get("question").get("course").get("id"), courseId));
            }
            if (reason != null) {
                predicates.add(cb.equal(root.get("reason"), reason));
            }
            if (mineOnly) {
                predicates.add(cb.equal(root.get("claimedBy").get("id"), actorId));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<QuestionReport> page = reportRepository.findAll(spec, pageable);
        Set<Long> questionIds = page.getContent().stream()
                .map(r -> r.getQuestion().getId())
                .collect(Collectors.toSet());
        Map<Long, Long> activeCounts = questionIds.isEmpty()
                ? Map.of()
                : reportRepository.countActiveByQuestionIds(questionIds).stream()
                        .collect(Collectors.toMap(
                                QuestionReportRepository.ActiveQuestionCount::getQuestionId,
                                c -> c.getCnt() != null ? c.getCnt() : 0L
                        ));

        return page.map(r -> {
            long totalActive = activeCounts.getOrDefault(r.getQuestion().getId(), 0L);
            long self = ACTIVE_STATUSES.contains(r.getStatus()) ? 1L : 0L;
            return toDto(r, Math.max(0L, totalActive - self));
        });
    }

    @Override
    @Transactional(readOnly = true)
    public Page<MyQuestionReportDto> listMyReports(UUID reporterId, ReportStatus status, Pageable pageable) {
        Page<QuestionReport> page = status == null
                ? reportRepository.findByReporterId(reporterId, pageable)
                : reportRepository.findByReporterIdAndStatus(reporterId, status, pageable);
        return page.map(QuestionReportServiceImpl::toMyDto);
    }

    @Override
    @Transactional(readOnly = true)
    public UnreadReportCountDto getMyUnreadCount(UUID reporterId) {
        long count = reportRepository.countByReporterIdAndStatusInAndReporterSeenAtIsNull(reporterId, CLOSED_STATUSES);
        return new UnreadReportCountDto(count);
    }

    @Override
    @Transactional
    public UnreadReportCountDto markMyReportsSeen(UUID reporterId) {
        reportRepository.markReporterSeen(reporterId, CLOSED_STATUSES, Instant.now());
        return new UnreadReportCountDto(0L);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<PublicResolvedReportDto> listPublicResolvedReports(Long courseId, Pageable pageable) {
        Page<QuestionReport> page = courseId == null
                ? reportRepository.findByStatus(ReportStatus.RESOLVED, pageable)
                : reportRepository.findByStatusAndQuestionCourseId(ReportStatus.RESOLVED, courseId, pageable);
        return page.map(QuestionReportServiceImpl::toPublicResolvedDto);
    }

    @Override
    @Transactional(readOnly = true)
    public CourseResolvedUpdatesDto getCourseResolvedUpdates(Long courseId, UUID actorId) {
        Instant windowStart = Instant.now().minus(COURSE_UPDATES_WINDOW);
        Instant lastSeenAt = actorId == null
                ? null
                : seenRepository.findLastSeenAt(actorId, courseId).orElse(null);

        List<QuestionReport> recentReports = reportRepository
                .findByStatusAndQuestionCourseIdAndResolvedAtAfterOrderByResolvedAtDesc(
                        ReportStatus.RESOLVED,
                        courseId,
                        windowStart,
                        PageRequest.of(0, COURSE_UPDATES_FETCH_LIMIT)
                );

        List<Question> recentEdits = questionRepository
                .findByCourseIdAndLastEditedAtAfterOrderByLastEditedAtDesc(
                        courseId,
                        windowStart,
                        PageRequest.of(0, COURSE_UPDATES_ITEM_LIMIT)
                );

        // Merge resolved reports & direct question edits, keeping the newest event per question
        // (on timestamp tie, prefer REPORT because it carries reason/comment/resolution context).
        Map<Long, CourseResolvedUpdateItemDto> merged = new HashMap<>();
        for (QuestionReport r : recentReports) {
            CourseResolvedUpdateItemDto item = toCourseUpdateItemDto(r, lastSeenAt);
            mergeCourseUpdate(merged, item);
        }
        for (Question q : recentEdits) {
            if (q.getLastEditedAt() == null) continue;
            CourseResolvedUpdateItemDto item = toDirectEditItemDto(q, lastSeenAt);
            mergeCourseUpdate(merged, item);
        }

        List<CourseResolvedUpdateItemDto> items = merged.values().stream()
                .sorted(Comparator.comparing(
                        CourseResolvedUpdateItemDto::resolvedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())
                ))
                .limit(COURSE_UPDATES_ITEM_LIMIT)
                .toList();
        long unseenCount = items.stream().filter(CourseResolvedUpdateItemDto::unread).count();

        return new CourseResolvedUpdatesDto(unseenCount, lastSeenAt, windowStart, items);
    }

    private static void mergeCourseUpdate(
            Map<Long, CourseResolvedUpdateItemDto> target,
            CourseResolvedUpdateItemDto candidate
    ) {
        CourseResolvedUpdateItemDto existing = target.get(candidate.questionId());
        if (existing == null) {
            target.put(candidate.questionId(), candidate);
            return;
        }
        Instant existingAt = existing.resolvedAt();
        Instant candidateAt = candidate.resolvedAt();
        int cmp = Comparator.nullsFirst(Instant::compareTo).compare(candidateAt, existingAt);
        if (cmp > 0 || (cmp == 0 && "REPORT".equals(candidate.source()) && !"REPORT".equals(existing.source()))) {
            target.put(candidate.questionId(), candidate);
        }
    }

    @Override
    @Transactional
    public CourseFixesSeenDto markCourseUpdatesSeen(Long courseId, UUID actorId) {
        requireActiveUser(actorId);
        if (!courseRepository.existsById(courseId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found");
        }
        Instant now = Instant.now();
        seenRepository.upsertLastSeen(actorId, courseId, now);
        return new CourseFixesSeenDto(now);
    }

    @Override
    @Transactional(readOnly = true)
    public ReportCountsDto getCounts(UUID actorId) {
        QuestionReportRepository.CountsProjection p = reportRepository.countSummary(actorId);
        long open = p != null && p.getOpenCount() != null ? p.getOpenCount() : 0L;
        long inProgress = p != null && p.getInProgressCount() != null ? p.getInProgressCount() : 0L;
        long myClaimed = p != null && p.getMyClaimedCount() != null ? p.getMyClaimedCount() : 0L;
        long resolved = p != null && p.getResolvedCount() != null ? p.getResolvedCount() : 0L;
        long dismissed = p != null && p.getDismissedCount() != null ? p.getDismissedCount() : 0L;
        return new ReportCountsDto(open, inProgress, open + inProgress, myClaimed, resolved, dismissed);
    }

    @Override
    @Transactional
    public QuestionReportDto claimReport(UUID reportId, UUID helperId) {
        User helper = requireActiveUser(helperId);
        Instant now = Instant.now();

        int updated = reportRepository.claimIfOpen(reportId, helper, now);
        if (updated == 0) {
            QuestionReport existing = reportRepository.findWithDetailsById(reportId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));
            if (existing.getStatus() == ReportStatus.IN_PROGRESS) {
                boolean claimedBySelf = existing.getClaimedBy() != null && existing.getClaimedBy().getId().equals(helperId);
                String msg = claimedBySelf
                        ? "Έχεις ήδη αναλάβει αυτή την αναφορά."
                        : "Η αναφορά έχει ήδη αναληφθεί από άλλον helper.";
                throw new ResponseStatusException(HttpStatus.CONFLICT, msg);
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Η αναφορά έχει ήδη ολοκληρωθεί.");
        }

        QuestionReport claimed = reportRepository.findWithDetailsById(reportId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));

        eventPublisher.publishEvent(AuditEvent.success(
                helper.getId(),
                helper.getUsername(),
                AuditAction.QUESTION_REPORT_CLAIMED,
                "QUESTION_REPORT",
                claimed.getId().toString(),
                "Claimed report for question #" + claimed.getQuestion().getId()
        ));

        return toDto(claimed, Math.max(0L, countActiveForQuestion(claimed.getQuestion().getId()) - 1L));
    }

    @Override
    @Transactional
    public QuestionReportDto releaseReport(UUID reportId, UUID actorId) {
        User actor = requireActiveUser(actorId);
        QuestionReport report = reportRepository.findForUpdateById(reportId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));

        if (report.getStatus() != ReportStatus.IN_PROGRESS) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Η αναφορά δεν βρίσκεται σε εξέλιξη.");
        }
        boolean isAdmin = actor.getRole() == UserRole.ADMIN;
        boolean isOwner = report.getClaimedBy() != null && report.getClaimedBy().getId().equals(actorId);
        if (!isAdmin && !isOwner) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Μόνο όποιος ανέλαβε την αναφορά ή διαχειριστής μπορεί να την αποδεσμεύσει.");
        }

        report.setStatus(ReportStatus.OPEN);
        report.setClaimedBy(null);
        report.setClaimedAt(null);
        QuestionReport saved = reportRepository.saveAndFlush(report);

        eventPublisher.publishEvent(AuditEvent.success(
                actor.getId(),
                actor.getUsername(),
                AuditAction.QUESTION_REPORT_RELEASED,
                "QUESTION_REPORT",
                saved.getId().toString(),
                "Released report for question #" + saved.getQuestion().getId()
        ));

        return toDto(saved, Math.max(0L, countActiveForQuestion(saved.getQuestion().getId()) - 1L));
    }

    @Override
    @Transactional
    public QuestionReportDto resolveReport(UUID reportId, ResolveQuestionReportDto dto, UUID actorId) {
        if (dto.status() != ReportStatus.RESOLVED && dto.status() != ReportStatus.DISMISSED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status must be RESOLVED or DISMISSED");
        }

        User actor = requireActiveUser(actorId);
        QuestionReport report = reportRepository.findForUpdateById(reportId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));

        if (!ACTIVE_STATUSES.contains(report.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Η αναφορά έχει ήδη κλείσει.");
        }

        boolean isAdmin = actor.getRole() == UserRole.ADMIN;
        if (report.getStatus() == ReportStatus.IN_PROGRESS) {
            boolean isOwner = report.getClaimedBy() != null && report.getClaimedBy().getId().equals(actorId);
            if (!isAdmin && !isOwner) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Η αναφορά έχει αναληφθεί από άλλον helper.");
            }
        }

        Instant now = Instant.now();
        String note = trimToNull(dto.resolutionNote());
        List<QuestionReport> toSave = new ArrayList<>();
        applyResolution(report, dto.status(), actor, note, now);
        toSave.add(report);

        if (dto.resolveAllForQuestion()) {
            List<QuestionReport> siblings = reportRepository.findActiveSiblingsForUpdate(
                    report.getQuestion().getId(), ACTIVE_STATUSES, report.getId());
            for (QuestionReport sibling : siblings) {
                boolean lockedByOther = sibling.getStatus() == ReportStatus.IN_PROGRESS
                        && !isAdmin
                        && (sibling.getClaimedBy() == null || !sibling.getClaimedBy().getId().equals(actorId));
                if (lockedByOther) {
                    continue;
                }
                applyResolution(sibling, dto.status(), actor, note, now);
                toSave.add(sibling);
            }
        }

        reportRepository.saveAllAndFlush(toSave);

        boolean resolvedExternalReport = toSave.stream()
                .anyMatch(r -> r.getReporter() != null && !actor.getId().equals(r.getReporter().getId()));
        if (dto.status() == ReportStatus.RESOLVED && resolvedExternalReport) {
            badgeEvaluationService.evaluateReportMilestones(actor.getId());
        }

        AuditAction action = dto.status() == ReportStatus.RESOLVED
                ? AuditAction.QUESTION_REPORT_RESOLVED
                : AuditAction.QUESTION_REPORT_DISMISSED;
        eventPublisher.publishEvent(AuditEvent.success(
                actor.getId(),
                actor.getUsername(),
                action,
                "QUESTION_REPORT",
                report.getId().toString(),
                dto.status() + " report(s) (" + toSave.size() + ") for question #" + report.getQuestion().getId()
        ));

        return toDto(report, Math.max(0L, countActiveForQuestion(report.getQuestion().getId())));
    }

    private static void applyResolution(
            QuestionReport report,
            ReportStatus targetStatus,
            User resolver,
            String note,
            Instant now
    ) {
        report.setStatus(targetStatus);
        report.setResolvedBy(resolver);
        report.setResolvedAt(now);
        report.setResolutionNote(note);
        // Self-resolved reports should not create an unread badge for the same user.
        if (report.getReporter() != null && resolver != null && resolver.getId().equals(report.getReporter().getId())) {
            report.setReporterSeenAt(now);
        }
        // Satisfy ck_question_reports_claimed constraint cleanly when closing claimed reports.
        report.setClaimedBy(null);
        report.setClaimedAt(null);
    }

    private User requireActiveUser(UUID userId) {
        return userRepository.findById(userId)
                .filter(User::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not active"));
    }

    private QuizAttempt resolveOptionalAttempt(UUID attemptId, Long questionCourseId, UUID reporterId) {
        if (attemptId == null) return null;
        return attemptRepository.findById(attemptId)
                .filter(a -> a.getCourse().getId().equals(questionCourseId))
                .filter(a -> a.getUser() == null || a.getUser().getId().equals(reporterId))
                .orElse(null);
    }

    private long countActiveForQuestion(Long questionId) {
        List<QuestionReportRepository.ActiveQuestionCount> rows = reportRepository.countActiveByQuestionIds(List.of(questionId));
        return rows.isEmpty() || rows.getFirst().getCnt() == null ? 0L : rows.getFirst().getCnt();
    }

    private QuestionReportDto toDto(QuestionReport r, long otherOpenCount) {
        User reporter = r.getReporter();
        User claimer = r.getClaimedBy();
        User resolver = r.getResolvedBy();
        return new QuestionReportDto(
                r.getId(),
                r.getStatus(),
                r.getReason(),
                r.getComment(),
                r.getCreated(),
                r.getQuestion().getCourse().getId(),
                r.getQuestion().getCourse().getName(),
                r.getAttempt() != null ? r.getAttempt().getId() : null,
                questionMapper.toDto(r.getQuestion()),
                otherOpenCount,
                activeUsername(reporter),
                reporter != null ? reporter.publicName() : null,
                reporter != null ? reporter.getRole() : null,
                activeUsername(claimer),
                claimer != null ? claimer.publicName() : null,
                claimer != null ? claimer.getRole() : null,
                r.getClaimedAt(),
                activeUsername(resolver),
                resolver != null ? resolver.publicName() : null,
                resolver != null ? resolver.getRole() : null,
                r.getResolvedAt(),
                r.getResolutionNote()
        );
    }

    private static MyQuestionReportDto toMyDto(QuestionReport r) {
        Question q = r.getQuestion();
        User resolver = r.getResolvedBy();
        boolean unread = CLOSED_STATUSES.contains(r.getStatus()) && r.getReporterSeenAt() == null;
        return new MyQuestionReportDto(
                r.getId(),
                r.getStatus(),
                r.getReason(),
                r.getComment(),
                r.getCreated(),
                q.getCourse().getId(),
                q.getCourse().getName(),
                q.getId(),
                q.getTitle(),
                Boolean.TRUE.equals(q.getIsActive()),
                activeUsername(resolver),
                resolver != null ? resolver.publicName() : null,
                resolver != null ? resolver.getRole() : null,
                r.getResolvedAt(),
                r.getResolutionNote(),
                unread
        );
    }

    private static PublicResolvedReportDto toPublicResolvedDto(QuestionReport r) {
        Question q = r.getQuestion();
        User resolver = r.getResolvedBy();
        return new PublicResolvedReportDto(
                r.getId(),
                r.getReason(),
                r.getComment(),
                r.getCreated(),
                q.getCourse().getId(),
                q.getCourse().getName(),
                q.getId(),
                q.getTitle(),
                Boolean.TRUE.equals(q.getIsActive()),
                activeUsername(resolver),
                resolver != null ? resolver.publicName() : null,
                resolver != null ? resolver.getRole() : null,
                r.getResolvedAt(),
                r.getResolutionNote()
        );
    }

    private static CourseResolvedUpdateItemDto toCourseUpdateItemDto(QuestionReport r, Instant lastSeenAt) {
        Question q = r.getQuestion();
        User resolver = r.getResolvedBy();
        boolean unread = lastSeenAt == null
                || (r.getResolvedAt() != null && r.getResolvedAt().isAfter(lastSeenAt));
        return new CourseResolvedUpdateItemDto(
                r.getId(),
                "REPORT",
                null,
                r.getReason(),
                r.getComment(),
                r.getCreated(),
                q.getCourse().getId(),
                q.getCourse().getName(),
                q.getId(),
                q.getTitle(),
                Boolean.TRUE.equals(q.getIsActive()),
                activeUsername(resolver),
                resolver != null ? resolver.publicName() : null,
                resolver != null ? resolver.getRole() : null,
                r.getResolvedAt(),
                r.getResolutionNote(),
                unread
        );
    }

    private static CourseResolvedUpdateItemDto toDirectEditItemDto(Question q, Instant lastSeenAt) {
        User editor = q.getLastEditedBy();
        Instant editedAt = q.getLastEditedAt();
        boolean unread = lastSeenAt == null || (editedAt != null && editedAt.isAfter(lastSeenAt));
        UUID syntheticId = UUID.nameUUIDFromBytes(
                ("q-edit:" + q.getId() + ":" + editedAt).getBytes(StandardCharsets.UTF_8)
        );
        String changeType = q.getLastChangeType() != null ? q.getLastChangeType() : "UPDATED";
        String note = q.getLastChangeNote() != null
                ? q.getLastChangeNote()
                : ("ANSWER_CHANGED".equals(changeType)
                        ? "Άλλαξε η σωστή απάντηση."
                        : "Ενημερώθηκε η εκφώνηση ή οι επιλογές της ερώτησης.");
        return new CourseResolvedUpdateItemDto(
                syntheticId,
                "DIRECT_EDIT",
                changeType,
                null,
                null,
                editedAt,
                q.getCourse().getId(),
                q.getCourse().getName(),
                q.getId(),
                q.getTitle(),
                Boolean.TRUE.equals(q.getIsActive()),
                activeUsername(editor),
                editor != null ? editor.publicName() : null,
                editor != null ? editor.getRole() : null,
                editedAt,
                note,
                unread
        );
    }

    private static String activeUsername(User u) {
        return u != null && u.isActive() ? u.getUsername() : null;
    }

    private static String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
