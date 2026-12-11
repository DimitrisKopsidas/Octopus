package com.dkopsidas.octopus.service.v2;

import com.dkopsidas.octopus.domain.dto.PublicUserDto;
import com.dkopsidas.octopus.domain.dto.v2.CreateQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.CreatedQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.QuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.ReportCountsDto;
import com.dkopsidas.octopus.domain.dto.v2.ResolveQuestionReportDto;
import com.dkopsidas.octopus.domain.entity.Answer;
import com.dkopsidas.octopus.domain.entity.Course;
import com.dkopsidas.octopus.domain.entity.ExamType;
import com.dkopsidas.octopus.domain.entity.Question;
import com.dkopsidas.octopus.domain.entity.ReportReason;
import com.dkopsidas.octopus.domain.entity.ReportStatus;
import com.dkopsidas.octopus.domain.entity.User;
import com.dkopsidas.octopus.domain.entity.UserRole;
import com.dkopsidas.octopus.repository.AnswerRepository;
import com.dkopsidas.octopus.repository.CourseRepository;
import com.dkopsidas.octopus.repository.QuestionRepository;
import com.dkopsidas.octopus.repository.UserBadgeRepository;
import com.dkopsidas.octopus.repository.UserRepository;
import com.dkopsidas.octopus.service.CommunityService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class QuestionReportPostgresTest {

    @Autowired private QuestionReportService reportService;
    @Autowired private CommunityService communityService;
    @Autowired private CourseRepository courseRepository;
    @Autowired private QuestionRepository questionRepository;
    @Autowired private AnswerRepository answerRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private UserBadgeRepository userBadgeRepository;
    @Autowired private EntityManager em;

    @Test
    void fullPoolLifecycle_duplicateGuard_claimRelease_siblingLockProtection_andAntiFarmFixerBadgeOnPostgres() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User studentA = saveUser("rep_student_a_" + suffix, UserRole.STUDENT);
        User studentB = saveUser("rep_student_b_" + suffix, UserRole.STUDENT);
        User helperA = saveUser("rep_helper_a_" + suffix, UserRole.HELPER);
        User helperB = saveUser("rep_helper_b_" + suffix, UserRole.HELPER);

        Course course = new Course();
        course.setName("Reports IT Course " + suffix);
        course.setSemester(2);
        course.setDefaultTimerMinutes(15);
        course.setQuestionSetSize(25);
        course = courseRepository.saveAndFlush(course);

        List<Question> questions = new ArrayList<>();
        for (int i = 0; i < 17; i++) {
            questions.add(saveQuestion(course, helperA, "Report IT Q#" + i));
        }
        Question q0 = questions.getFirst();

        em.flush();
        em.clear();

        // 1. Two students report q0 -> slim DTO returned; duplicate active report -> 409 CONFLICT
        CreatedQuestionReportDto r1 = reportService.createReport(
                q0.getId(),
                new CreateQuestionReportDto(ReportReason.WRONG_ANSWER, "Λάθος επιλογή Β", null),
                studentA.getId()
        );
        CreatedQuestionReportDto r2 = reportService.createReport(
                q0.getId(),
                new CreateQuestionReportDto(ReportReason.TYPO, "Τυπογραφικό", null),
                studentB.getId()
        );
        assertEquals(q0.getId(), r1.questionId());
        assertEquals(ReportStatus.OPEN, r2.status());

        ResponseStatusException dupEx = assertThrows(
                ResponseStatusException.class,
                () -> reportService.createReport(
                        q0.getId(),
                        new CreateQuestionReportDto(ReportReason.OTHER, "Duplicate", null),
                        studentA.getId()
                )
        );
        assertEquals(HttpStatus.CONFLICT, dupEx.getStatusCode());

        // 2. Pool query + counts check before claiming
        Page<QuestionReportDto> openWrong = reportService.listReports(
                ReportStatus.OPEN, course.getId(), ReportReason.WRONG_ANSWER, false, helperA.getId(), PageRequest.of(0, 10));
        assertEquals(1, openWrong.getTotalElements());
        assertEquals(1L, openWrong.getContent().getFirst().otherOpenCount());

        ReportCountsDto countsBeforeClaim = reportService.getCounts(helperA.getId());
        assertTrue(countsBeforeClaim.openCount() >= 2L);

        // 3. helperA claims r1 -> mineOnly=true returns r1; helperB cannot claim/release/resolve r1
        QuestionReportDto claimed = reportService.claimReport(r1.id(), helperA.getId());
        assertEquals(ReportStatus.IN_PROGRESS, claimed.status());
        assertEquals(helperA.getUsername(), claimed.claimedByUsername());

        Page<QuestionReportDto> minePage = reportService.listReports(
                ReportStatus.IN_PROGRESS, course.getId(), null, true, helperA.getId(), PageRequest.of(0, 10));
        assertEquals(1, minePage.getTotalElements());
        assertEquals(r1.id(), minePage.getContent().getFirst().id());

        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> reportService.claimReport(r1.id(), helperB.getId())).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> reportService.releaseReport(r1.id(), helperB.getId())).getStatusCode());
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> reportService.resolveReport(r1.id(), new ResolveQuestionReportDto(ReportStatus.RESOLVED, "steal", false), helperB.getId()))
                .getStatusCode());

        // helperB claims r2; helperA resolves r1 with resolveAllForQuestion=true -> must NOT steal r2 from helperB
        reportService.claimReport(r2.id(), helperB.getId());
        QuestionReportDto resolvedR1 = reportService.resolveReport(
                r1.id(),
                new ResolveQuestionReportDto(ReportStatus.RESOLVED, "Διορθώθηκε", true),
                helperA.getId()
        );
        assertEquals(ReportStatus.RESOLVED, resolvedR1.status());
        assertEquals(1L, resolvedR1.otherOpenCount());

        // helperB releases r2 -> back to OPEN, then helperA resolves it
        QuestionReportDto releasedR2 = reportService.releaseReport(r2.id(), helperB.getId());
        assertEquals(ReportStatus.OPEN, releasedR2.status());
        reportService.resolveReport(
                r2.id(),
                new ResolveQuestionReportDto(ReportStatus.RESOLVED, "Κλείσιμο", false),
                helperA.getId()
        );

        // 4. Self-report + self-resolve on q15 must NOT count toward resolvedReports or FIXER badge
        CreatedQuestionReportDto selfRep = reportService.createReport(
                questions.get(15).getId(),
                new CreateQuestionReportDto(ReportReason.TYPO, "Self report", null),
                helperA.getId()
        );
        reportService.resolveReport(
                selfRep.id(),
                new ResolveQuestionReportDto(ReportStatus.RESOLVED, "Self fix", false),
                helperA.getId()
        );

        // 5. DISMISSED report on q16 must NOT count toward resolvedReports
        CreatedQuestionReportDto dismissedRep = reportService.createReport(
                questions.get(16).getId(),
                new CreateQuestionReportDto(ReportReason.OTHER, "Not an issue", null),
                studentA.getId()
        );
        reportService.resolveReport(
                dismissedRep.id(),
                new ResolveQuestionReportDto(ReportStatus.DISMISSED, "Valid question", false),
                helperA.getId()
        );

        // Still only 1 distinct external resolved question (q0) -> no FIXER badge yet
        assertFalse(userBadgeRepository.existsByUserIdAndBadgeCodeAndTier(helperA.getId(), "FIXER", 1));

        // 6. Direct resolve from OPEN across questions 1..14 -> reaches 15 unique external resolved questions & unlocks FIXER tier 1
        for (int i = 1; i < 15; i++) {
            CreatedQuestionReportDto rep = reportService.createReport(
                    questions.get(i).getId(),
                    new CreateQuestionReportDto(ReportReason.TYPO, null, null),
                    studentA.getId()
            );
            reportService.resolveReport(
                    rep.id(),
                    new ResolveQuestionReportDto(ReportStatus.RESOLVED, "Fixed #" + i, false),
                    helperA.getId()
            );
        }

        em.flush();
        em.clear();

        assertTrue(userBadgeRepository.existsByUserIdAndBadgeCodeAndTier(helperA.getId(), "FIXER", 1));
        PublicUserDto profile = communityService.getProfile(helperA.getUsername()).orElseThrow();
        assertEquals(15L, profile.stats().resolvedReports());
    }

    private User saveUser(String username, UserRole role) {
        User u = new User();
        u.setUsername(username);
        u.setDisplayName(username);
        u.setPasswordHash("secret-hash");
        u.setRole(role);
        u.setActive(true);
        return userRepository.saveAndFlush(u);
    }

    private Question saveQuestion(Course course, User creator, String title) {
        Question q = new Question();
        q.setCourse(course);
        q.setCreatedBy(creator);
        q.setExamType(ExamType.EXAM);
        q.setIsActive(true);
        q.setTitle(title);
        q = questionRepository.save(q);

        Answer a = new Answer();
        a.setTitle("Right");
        a.setCorrect(true);
        a.setActive(true);
        a.setQuestion(q);

        Answer b = new Answer();
        b.setTitle("Wrong");
        b.setCorrect(false);
        b.setActive(true);
        b.setQuestion(q);

        answerRepository.saveAll(List.of(a, b));
        q.setAnswers(new ArrayList<>(List.of(a, b)));
        return q;
    }
}
