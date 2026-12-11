package com.dkopsidas.octopus.service.v2;

import com.dkopsidas.octopus.domain.dto.QuestionResponseDto;
import com.dkopsidas.octopus.domain.dto.v2.CreateQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.QuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.ResolveQuestionReportDto;
import com.dkopsidas.octopus.domain.entity.AuditAction;
import com.dkopsidas.octopus.domain.entity.Course;
import com.dkopsidas.octopus.domain.entity.ExamType;
import com.dkopsidas.octopus.domain.entity.Question;
import com.dkopsidas.octopus.domain.entity.QuestionReport;
import com.dkopsidas.octopus.domain.entity.ReportReason;
import com.dkopsidas.octopus.domain.entity.ReportStatus;
import com.dkopsidas.octopus.domain.entity.User;
import com.dkopsidas.octopus.domain.entity.UserRole;
import com.dkopsidas.octopus.mapper.QuestionMapper;
import com.dkopsidas.octopus.repository.QuestionReportRepository;
import com.dkopsidas.octopus.repository.QuestionRepository;
import com.dkopsidas.octopus.repository.QuizAttemptRepository;
import com.dkopsidas.octopus.repository.UserRepository;
import com.dkopsidas.octopus.security.audit.AuditEvent;
import com.dkopsidas.octopus.service.BadgeEvaluationService;
import com.dkopsidas.octopus.service.v2.impl.QuestionReportServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class QuestionReportServiceTest {

    @Mock private QuestionReportRepository reportRepository;
    @Mock private QuestionRepository questionRepository;
    @Mock private QuizAttemptRepository attemptRepository;
    @Mock private UserRepository userRepository;
    @Mock private QuestionMapper questionMapper;
    @Mock private BadgeEvaluationService badgeEvaluationService;
    @Mock private ApplicationEventPublisher eventPublisher;

    private QuestionReportServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new QuestionReportServiceImpl(
                reportRepository,
                questionRepository,
                attemptRepository,
                userRepository,
                questionMapper,
                badgeEvaluationService,
                eventPublisher
        );
    }

    @Test
    void createReport_rejectsInactiveQuestionWithConflict() {
        UUID studentId = UUID.randomUUID();
        Question q = question(10L, false);
        when(questionRepository.findById(10L)).thenReturn(Optional.of(q));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.createReport(10L, new CreateQuestionReportDto(ReportReason.TYPO, "test", null), studentId)
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        verify(reportRepository, never()).saveAndFlush(any());
    }

    @Test
    void createReport_rejectsDuplicateActiveReportWithConflict() {
        UUID studentId = UUID.randomUUID();
        User student = user(studentId, "student1", UserRole.STUDENT);
        Question q = question(10L, true);

        when(questionRepository.findById(10L)).thenReturn(Optional.of(q));
        when(userRepository.findById(studentId)).thenReturn(Optional.of(student));
        when(reportRepository.existsByReporterIdAndQuestionIdAndStatusIn(eq(studentId), eq(10L), anySet()))
                .thenReturn(true);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.createReport(10L, new CreateQuestionReportDto(ReportReason.WRONG_ANSWER, null, null), studentId)
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void createReport_savesReportTrimsCommentAndPublishesAudit() {
        UUID studentId = UUID.randomUUID();
        UUID reportId = UUID.randomUUID();
        User student = user(studentId, "student1", UserRole.STUDENT);
        Question q = question(42L, true);

        when(questionRepository.findById(42L)).thenReturn(Optional.of(q));
        when(userRepository.findById(studentId)).thenReturn(Optional.of(student));
        when(reportRepository.existsByReporterIdAndQuestionIdAndStatusIn(eq(studentId), eq(42L), anySet()))
                .thenReturn(false);
        when(reportRepository.saveAndFlush(any(QuestionReport.class))).thenAnswer(inv -> {
            QuestionReport r = inv.getArgument(0);
            r.setId(reportId);
            r.setCreated(Instant.now());
            return r;
        });
        when(reportRepository.countActiveByQuestionIds(List.of(42L)))
                .thenReturn(List.of(activeCount(42L, 3L)));
        when(questionMapper.toDto(q)).thenReturn(questionDto(q));

        QuestionReportDto dto = service.createReport(
                42L,
                new CreateQuestionReportDto(ReportReason.UNCLEAR, "  ασαφής διατύπωση  ", null),
                studentId
        );

        assertEquals(reportId, dto.id());
        assertEquals(ReportStatus.OPEN, dto.status());
        assertEquals("ασαφής διατύπωση", dto.comment());
        assertEquals(2L, dto.otherOpenCount());

        ArgumentCaptor<AuditEvent> auditCaptor = ArgumentCaptor.forClass(AuditEvent.class);
        verify(eventPublisher).publishEvent(auditCaptor.capture());
        assertEquals(AuditAction.QUESTION_REPORT_CREATED, auditCaptor.getValue().action());
    }

    @Test
    void claimReport_whenAlreadyClaimed_throwsConflict() {
        UUID reportId = UUID.randomUUID();
        UUID helperId = UUID.randomUUID();
        User helper = user(helperId, "helper1", UserRole.HELPER);
        QuestionReport alreadyClaimed = new QuestionReport();
        alreadyClaimed.setId(reportId);
        alreadyClaimed.setStatus(ReportStatus.IN_PROGRESS);

        when(userRepository.findById(helperId)).thenReturn(Optional.of(helper));
        when(reportRepository.claimIfOpen(eq(reportId), eq(helper), any(Instant.class))).thenReturn(0);
        when(reportRepository.findWithDetailsById(reportId)).thenReturn(Optional.of(alreadyClaimed));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.claimReport(reportId, helperId)
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void releaseReport_rejectsDifferentHelperAndAllowsClaimer() {
        UUID reportId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        UUID otherHelperId = UUID.randomUUID();
        User owner = user(ownerId, "owner", UserRole.HELPER);
        User otherHelper = user(otherHelperId, "other", UserRole.HELPER);
        Question q = question(12L, true);

        QuestionReport report = new QuestionReport();
        report.setId(reportId);
        report.setQuestion(q);
        report.setReporter(user(UUID.randomUUID(), "reporter", UserRole.STUDENT));
        report.setReason(ReportReason.TYPO);
        report.setStatus(ReportStatus.IN_PROGRESS);
        report.setClaimedBy(owner);
        report.setClaimedAt(Instant.now());

        when(userRepository.findById(otherHelperId)).thenReturn(Optional.of(otherHelper));
        when(reportRepository.findWithDetailsById(reportId)).thenReturn(Optional.of(report));

        ResponseStatusException forbidden = assertThrows(
                ResponseStatusException.class,
                () -> service.releaseReport(reportId, otherHelperId)
        );
        assertEquals(HttpStatus.FORBIDDEN, forbidden.getStatusCode());

        when(userRepository.findById(ownerId)).thenReturn(Optional.of(owner));
        when(reportRepository.saveAndFlush(any(QuestionReport.class))).thenAnswer(inv -> inv.getArgument(0));
        when(reportRepository.countActiveByQuestionIds(List.of(12L)))
                .thenReturn(List.of(activeCount(12L, 1L)));
        when(questionMapper.toDto(q)).thenReturn(questionDto(q));

        QuestionReportDto released = service.releaseReport(reportId, ownerId);
        assertEquals(ReportStatus.OPEN, released.status());
        assertNull(released.claimedByUsername());
        assertNull(released.claimedAt());
    }

    @Test
    void resolveReport_rejectsOtherHelperWhenLocked_andAllowsDirectResolveClearingClaim() {
        UUID reportId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        UUID otherHelperId = UUID.randomUUID();
        User owner = user(ownerId, "owner", UserRole.HELPER);
        User otherHelper = user(otherHelperId, "other", UserRole.HELPER);
        Question q = question(55L, true);

        QuestionReport locked = new QuestionReport();
        locked.setId(reportId);
        locked.setQuestion(q);
        locked.setReporter(user(UUID.randomUUID(), "rep", UserRole.STUDENT));
        locked.setReason(ReportReason.WRONG_ANSWER);
        locked.setStatus(ReportStatus.IN_PROGRESS);
        locked.setClaimedBy(owner);
        locked.setClaimedAt(Instant.now());

        when(userRepository.findById(otherHelperId)).thenReturn(Optional.of(otherHelper));
        when(reportRepository.findWithDetailsById(reportId)).thenReturn(Optional.of(locked));

        ResponseStatusException lockedEx = assertThrows(
                ResponseStatusException.class,
                () -> service.resolveReport(
                        reportId,
                        new ResolveQuestionReportDto(ReportStatus.RESOLVED, "fixed", false),
                        otherHelperId
                )
        );
        assertEquals(HttpStatus.CONFLICT, lockedEx.getStatusCode());

        QuestionReport sibling = new QuestionReport();
        sibling.setId(UUID.randomUUID());
        sibling.setQuestion(q);
        sibling.setReporter(user(UUID.randomUUID(), "rep2", UserRole.STUDENT));
        sibling.setReason(ReportReason.TYPO);
        sibling.setStatus(ReportStatus.OPEN);

        when(userRepository.findById(ownerId)).thenReturn(Optional.of(owner));
        when(reportRepository.findByQuestionIdAndStatusInAndIdNot(eq(55L), anySet(), eq(reportId)))
                .thenReturn(List.of(sibling));
        when(reportRepository.saveAllAndFlush(anyList())).thenAnswer(inv -> inv.getArgument(0));
        when(reportRepository.countActiveByQuestionIds(List.of(55L))).thenReturn(List.of());
        when(questionMapper.toDto(q)).thenReturn(questionDto(q));

        QuestionReportDto resolved = service.resolveReport(
                reportId,
                new ResolveQuestionReportDto(ReportStatus.RESOLVED, "  Διορθώθηκε η σωστή επιλογή  ", true),
                ownerId
        );

        assertEquals(ReportStatus.RESOLVED, resolved.status());
        assertNull(resolved.claimedByUsername());
        assertNull(resolved.claimedAt());
        assertEquals("owner", resolved.resolvedByUsername());
        assertEquals("Διορθώθηκε η σωστή επιλογή", resolved.resolutionNote());
        assertEquals(ReportStatus.RESOLVED, sibling.getStatus());
        assertNull(sibling.getClaimedBy());
        verify(badgeEvaluationService).evaluateReportMilestones(ownerId);
    }

    @Test
    void resolveReport_dismissedDoesNotEvaluateFixerBadge() {
        UUID reportId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();
        User admin = user(adminId, "admin1", UserRole.ADMIN);
        Question q = question(77L, true);

        QuestionReport openReport = new QuestionReport();
        openReport.setId(reportId);
        openReport.setQuestion(q);
        openReport.setReporter(user(UUID.randomUUID(), "rep", UserRole.STUDENT));
        openReport.setReason(ReportReason.OTHER);
        openReport.setStatus(ReportStatus.OPEN);

        when(userRepository.findById(adminId)).thenReturn(Optional.of(admin));
        when(reportRepository.findWithDetailsById(reportId)).thenReturn(Optional.of(openReport));
        when(reportRepository.saveAllAndFlush(anyList())).thenAnswer(inv -> inv.getArgument(0));
        when(reportRepository.countActiveByQuestionIds(List.of(77L))).thenReturn(List.of());
        when(questionMapper.toDto(q)).thenReturn(questionDto(q));

        QuestionReportDto dismissed = service.resolveReport(
                reportId,
                new ResolveQuestionReportDto(ReportStatus.DISMISSED, "Η ερώτηση είναι σωστή", false),
                adminId
        );

        assertEquals(ReportStatus.DISMISSED, dismissed.status());
        verify(badgeEvaluationService, never()).evaluateReportMilestones(any());
    }

    private static User user(UUID id, String username, UserRole role) {
        User u = new User();
        u.setId(id);
        u.setUsername(username);
        u.setDisplayName(username);
        u.setRole(role);
        u.setActive(true);
        return u;
    }

    private static Question question(Long id, boolean active) {
        Course c = new Course();
        c.setId(100L);
        c.setName("Course 100");

        Question q = new Question();
        q.setId(id);
        q.setCourse(c);
        q.setTitle("Sample Question");
        q.setExamType(ExamType.EXAM);
        q.setIsActive(active);
        return q;
    }

    private static QuestionResponseDto questionDto(Question q) {
        return new QuestionResponseDto(
                q.getId(), q.getTitle(), null, Boolean.TRUE.equals(q.getIsActive()),
                q.getExamType(), List.of(), q.getCourse().getId(), null, null, null
        );
    }

    private static QuestionReportRepository.ActiveQuestionCount activeCount(Long qId, long cnt) {
        return new QuestionReportRepository.ActiveQuestionCount() {
            @Override
            public Long getQuestionId() {
                return qId;
            }

            @Override
            public Long getCnt() {
                return cnt;
            }
        };
    }
}
