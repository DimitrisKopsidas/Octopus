package com.dkopsidas.octopus.service.v2;

import com.dkopsidas.octopus.domain.dto.QuestionResponseDto;
import com.dkopsidas.octopus.domain.dto.v2.CreateQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.CreatedQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.MyQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.PublicResolvedReportDto;
import com.dkopsidas.octopus.domain.dto.v2.QuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.ResolveQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.UnreadReportCountDto;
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
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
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
    void createReport_mapsConcurrentUniqueViolationToConflict() {
        UUID studentId = UUID.randomUUID();
        User student = user(studentId, "student1", UserRole.STUDENT);
        Question q = question(10L, true);

        when(questionRepository.findById(10L)).thenReturn(Optional.of(q));
        when(userRepository.findById(studentId)).thenReturn(Optional.of(student));
        when(reportRepository.existsByReporterIdAndQuestionIdAndStatusIn(eq(studentId), eq(10L), anySet()))
                .thenReturn(false);
        when(reportRepository.saveAndFlush(any(QuestionReport.class)))
                .thenThrow(new DataIntegrityViolationException("uk_question_reports_open_user_question"));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.createReport(10L, new CreateQuestionReportDto(ReportReason.TYPO, null, null), studentId)
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void createReport_returnsSlimDtoTrimsCommentAndNeverLoadsAnswers() {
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

        CreatedQuestionReportDto dto = service.createReport(
                42L,
                new CreateQuestionReportDto(ReportReason.UNCLEAR, "  ασαφής διατύπωση  ", null),
                studentId
        );

        assertEquals(reportId, dto.id());
        assertEquals(42L, dto.questionId());
        assertEquals(ReportStatus.OPEN, dto.status());
        assertEquals("ασαφής διατύπωση", dto.comment());
        verify(questionMapper, never()).toDto(any(Question.class));

        ArgumentCaptor<AuditEvent> auditCaptor = ArgumentCaptor.forClass(AuditEvent.class);
        verify(eventPublisher).publishEvent(auditCaptor.capture());
        assertEquals(AuditAction.QUESTION_REPORT_CREATED, auditCaptor.getValue().action());
    }

    @Test
    void claimReport_distinguishesSelfReclaimVsClaimedByOther() {
        UUID reportId = UUID.randomUUID();
        UUID helperId = UUID.randomUUID();
        User helper = user(helperId, "helper1", UserRole.HELPER);
        User other = user(UUID.randomUUID(), "helper2", UserRole.HELPER);

        QuestionReport claimedByOther = new QuestionReport();
        claimedByOther.setId(reportId);
        claimedByOther.setStatus(ReportStatus.IN_PROGRESS);
        claimedByOther.setClaimedBy(other);

        when(userRepository.findById(helperId)).thenReturn(Optional.of(helper));
        when(reportRepository.claimIfOpen(eq(reportId), eq(helper), any(Instant.class))).thenReturn(0);
        when(reportRepository.findWithDetailsById(reportId)).thenReturn(Optional.of(claimedByOther));

        ResponseStatusException otherEx = assertThrows(
                ResponseStatusException.class,
                () -> service.claimReport(reportId, helperId)
        );
        assertEquals(HttpStatus.CONFLICT, otherEx.getStatusCode());
        assertTrue(otherEx.getReason().contains("άλλον helper"));

        claimedByOther.setClaimedBy(helper);
        ResponseStatusException selfEx = assertThrows(
                ResponseStatusException.class,
                () -> service.claimReport(reportId, helperId)
        );
        assertEquals(HttpStatus.CONFLICT, selfEx.getStatusCode());
        assertTrue(selfEx.getReason().contains("ήδη αναλάβει"));
    }

    @Test
    void releaseReport_rejectsDifferentHelperAndAllowsClaimerOrAdmin() {
        UUID reportId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        UUID otherHelperId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();
        User owner = user(ownerId, "owner", UserRole.HELPER);
        User otherHelper = user(otherHelperId, "other", UserRole.HELPER);
        User admin = user(adminId, "admin", UserRole.ADMIN);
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
        when(reportRepository.findForUpdateById(reportId)).thenReturn(Optional.of(report));

        ResponseStatusException forbidden = assertThrows(
                ResponseStatusException.class,
                () -> service.releaseReport(reportId, otherHelperId)
        );
        assertEquals(HttpStatus.FORBIDDEN, forbidden.getStatusCode());

        // Admin override releases another helper's claim
        when(userRepository.findById(adminId)).thenReturn(Optional.of(admin));
        when(reportRepository.saveAndFlush(any(QuestionReport.class))).thenAnswer(inv -> inv.getArgument(0));
        when(reportRepository.countActiveByQuestionIds(List.of(12L)))
                .thenReturn(List.of(activeCount(12L, 1L)));
        when(questionMapper.toDto(q)).thenReturn(questionDto(q));

        QuestionReportDto released = service.releaseReport(reportId, adminId);
        assertEquals(ReportStatus.OPEN, released.status());
        assertNull(released.claimedByUsername());
        assertNull(released.claimedAt());
    }

    @Test
    void resolveReport_skipsSiblingClaimedByOtherHelperForNonAdmin() {
        UUID reportId = UUID.randomUUID();
        UUID helperAId = UUID.randomUUID();
        UUID helperBId = UUID.randomUUID();
        User helperA = user(helperAId, "helperA", UserRole.HELPER);
        User helperB = user(helperBId, "helperB", UserRole.HELPER);
        Question q = question(55L, true);

        QuestionReport openReport = new QuestionReport();
        openReport.setId(reportId);
        openReport.setQuestion(q);
        openReport.setReporter(user(UUID.randomUUID(), "rep1", UserRole.STUDENT));
        openReport.setReason(ReportReason.WRONG_ANSWER);
        openReport.setStatus(ReportStatus.OPEN);

        QuestionReport openSibling = new QuestionReport();
        openSibling.setId(UUID.randomUUID());
        openSibling.setQuestion(q);
        openSibling.setReporter(user(UUID.randomUUID(), "rep2", UserRole.STUDENT));
        openSibling.setReason(ReportReason.TYPO);
        openSibling.setStatus(ReportStatus.OPEN);

        QuestionReport claimedByBSibling = new QuestionReport();
        claimedByBSibling.setId(UUID.randomUUID());
        claimedByBSibling.setQuestion(q);
        claimedByBSibling.setReporter(user(UUID.randomUUID(), "rep3", UserRole.STUDENT));
        claimedByBSibling.setReason(ReportReason.UNCLEAR);
        claimedByBSibling.setStatus(ReportStatus.IN_PROGRESS);
        claimedByBSibling.setClaimedBy(helperB);
        claimedByBSibling.setClaimedAt(Instant.now());

        when(userRepository.findById(helperAId)).thenReturn(Optional.of(helperA));
        when(reportRepository.findForUpdateById(reportId)).thenReturn(Optional.of(openReport));
        when(reportRepository.findActiveSiblingsForUpdate(eq(55L), anySet(), eq(reportId)))
                .thenReturn(List.of(openSibling, claimedByBSibling));
        when(reportRepository.saveAllAndFlush(anyList())).thenAnswer(inv -> inv.getArgument(0));
        when(reportRepository.countActiveByQuestionIds(List.of(55L)))
                .thenReturn(List.of(activeCount(55L, 1L)));
        when(questionMapper.toDto(q)).thenReturn(questionDto(q));

        QuestionReportDto resolved = service.resolveReport(
                reportId,
                new ResolveQuestionReportDto(ReportStatus.RESOLVED, "Fixed", true),
                helperAId
        );

        assertEquals(ReportStatus.RESOLVED, resolved.status());
        assertEquals(ReportStatus.RESOLVED, openSibling.getStatus());
        // Sibling claimed by helperB must NOT be stolen or closed by helperA
        assertEquals(ReportStatus.IN_PROGRESS, claimedByBSibling.getStatus());
        assertEquals(helperB, claimedByBSibling.getClaimedBy());
        assertEquals(1L, resolved.otherOpenCount());
        verify(badgeEvaluationService).evaluateReportMilestones(helperAId);
    }

    @Test
    void resolveReport_selfReportedDoesNotEvaluateFixerBadge() {
        UUID reportId = UUID.randomUUID();
        UUID helperId = UUID.randomUUID();
        User helper = user(helperId, "helperSelf", UserRole.HELPER);
        Question q = question(88L, true);

        QuestionReport selfReport = new QuestionReport();
        selfReport.setId(reportId);
        selfReport.setQuestion(q);
        selfReport.setReporter(helper);
        selfReport.setReason(ReportReason.TYPO);
        selfReport.setStatus(ReportStatus.OPEN);

        when(userRepository.findById(helperId)).thenReturn(Optional.of(helper));
        when(reportRepository.findForUpdateById(reportId)).thenReturn(Optional.of(selfReport));
        when(reportRepository.saveAllAndFlush(anyList())).thenAnswer(inv -> inv.getArgument(0));
        when(reportRepository.countActiveByQuestionIds(List.of(88L))).thenReturn(List.of());
        when(questionMapper.toDto(q)).thenReturn(questionDto(q));

        QuestionReportDto resolved = service.resolveReport(
                reportId,
                new ResolveQuestionReportDto(ReportStatus.RESOLVED, "Self-fixed", false),
                helperId
        );

        assertEquals(ReportStatus.RESOLVED, resolved.status());
        verify(badgeEvaluationService, never()).evaluateReportMilestones(any());
    }

    @Test
    void resolveReport_rejectsInvalidTargetStatusAndAlreadyClosedReport() {
        UUID reportId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();
        User admin = user(adminId, "admin1", UserRole.ADMIN);

        ResponseStatusException badStatus = assertThrows(
                ResponseStatusException.class,
                () -> service.resolveReport(reportId, new ResolveQuestionReportDto(ReportStatus.OPEN, null, false), adminId)
        );
        assertEquals(HttpStatus.BAD_REQUEST, badStatus.getStatusCode());

        QuestionReport alreadyResolved = new QuestionReport();
        alreadyResolved.setId(reportId);
        alreadyResolved.setStatus(ReportStatus.RESOLVED);
        when(userRepository.findById(adminId)).thenReturn(Optional.of(admin));
        when(reportRepository.findForUpdateById(reportId)).thenReturn(Optional.of(alreadyResolved));

        ResponseStatusException closedEx = assertThrows(
                ResponseStatusException.class,
                () -> service.resolveReport(reportId, new ResolveQuestionReportDto(ReportStatus.RESOLVED, null, false), adminId)
        );
        assertEquals(HttpStatus.CONFLICT, closedEx.getStatusCode());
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
        when(reportRepository.findForUpdateById(reportId)).thenReturn(Optional.of(openReport));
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

    @Test
    void resolveReport_autoMarksSeenWhenHelperResolvesOwnReport() {
        UUID reportId = UUID.randomUUID();
        UUID helperId = UUID.randomUUID();
        User helper = user(helperId, "helper_self", UserRole.HELPER);
        Question q = question(88L, true);

        QuestionReport openReport = new QuestionReport();
        openReport.setId(reportId);
        openReport.setQuestion(q);
        openReport.setReporter(helper);
        openReport.setReason(ReportReason.TYPO);
        openReport.setStatus(ReportStatus.OPEN);

        when(userRepository.findById(helperId)).thenReturn(Optional.of(helper));
        when(reportRepository.findForUpdateById(reportId)).thenReturn(Optional.of(openReport));
        when(reportRepository.saveAllAndFlush(anyList())).thenAnswer(inv -> inv.getArgument(0));
        when(reportRepository.countActiveByQuestionIds(List.of(88L))).thenReturn(List.of());
        when(questionMapper.toDto(q)).thenReturn(questionDto(q));

        service.resolveReport(reportId, new ResolveQuestionReportDto(ReportStatus.RESOLVED, "Fixed", false), helperId);
        assertNotNull(openReport.getReporterSeenAt());
    }

    @Test
    void listMyReports_and_publicResolvedReports_mapUnreadAndOmitReporter() {
        UUID studentId = UUID.randomUUID();
        User student = user(studentId, "stud", UserRole.STUDENT);
        User helper = user(UUID.randomUUID(), "help", UserRole.HELPER);
        Question q = question(99L, true);

        QuestionReport closedUnseen = new QuestionReport();
        closedUnseen.setId(UUID.randomUUID());
        closedUnseen.setQuestion(q);
        closedUnseen.setReporter(student);
        closedUnseen.setReason(ReportReason.WRONG_ANSWER);
        closedUnseen.setComment("Σχόλιο");
        closedUnseen.setStatus(ReportStatus.RESOLVED);
        closedUnseen.setResolvedBy(helper);
        closedUnseen.setResolvedAt(Instant.now());
        closedUnseen.setResolutionNote("Διορθώθηκε");
        closedUnseen.setCreated(Instant.now());

        Pageable p = PageRequest.of(0, 10);
        when(reportRepository.findByReporterId(studentId, p)).thenReturn(new PageImpl<>(List.of(closedUnseen)));
        when(reportRepository.findByStatus(ReportStatus.RESOLVED, p)).thenReturn(new PageImpl<>(List.of(closedUnseen)));
        when(reportRepository.countByReporterIdAndStatusInAndReporterSeenAtIsNull(eq(studentId), anySet())).thenReturn(1L);

        Page<MyQuestionReportDto> mine = service.listMyReports(studentId, null, p);
        assertTrue(mine.getContent().getFirst().unread());
        assertEquals("Διορθώθηκε", mine.getContent().getFirst().resolutionNote());

        UnreadReportCountDto unread = service.getMyUnreadCount(studentId);
        assertEquals(1L, unread.unreadCount());

        UnreadReportCountDto afterSeen = service.markMyReportsSeen(studentId);
        assertEquals(0L, afterSeen.unreadCount());
        verify(reportRepository).markReporterSeen(eq(studentId), anySet(), any(Instant.class));

        Page<PublicResolvedReportDto> pub = service.listPublicResolvedReports(null, p);
        assertEquals(99L, pub.getContent().getFirst().questionId());
        assertEquals("help", pub.getContent().getFirst().resolvedByUsername());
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
