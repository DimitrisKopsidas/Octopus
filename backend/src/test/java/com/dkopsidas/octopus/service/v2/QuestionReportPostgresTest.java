package com.dkopsidas.octopus.service.v2;

import com.dkopsidas.octopus.domain.dto.PublicUserDto;
import com.dkopsidas.octopus.domain.dto.v2.CreateQuestionReportDto;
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
    void fullPoolLifecycle_duplicateGuard_claimRelease_siblingResolve_andFixerBadgeOnPostgres() {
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
        for (int i = 0; i < 15; i++) {
            questions.add(saveQuestion(course, helperA, "Report IT Q#" + i));
        }
        Question q0 = questions.getFirst();

        em.flush();
        em.clear();

        // 1. Two students report q0 -> allowed; studentA duplicate active report -> 409 CONFLICT
        QuestionReportDto r1 = reportService.createReport(
                q0.getId(),
                new CreateQuestionReportDto(ReportReason.WRONG_ANSWER, "Λάθος επιλογή Β", null),
                studentA.getId()
        );
        QuestionReportDto r2 = reportService.createReport(
                q0.getId(),
                new CreateQuestionReportDto(ReportReason.TYPO, "Τυπογραφικό", null),
                studentB.getId()
        );

        ResponseStatusException dupEx = assertThrows(
                ResponseStatusException.class,
                () -> reportService.createReport(
                        q0.getId(),
                        new CreateQuestionReportDto(ReportReason.OTHER, "Duplicate", null),
                        studentA.getId()
                )
        );
        assertEquals(HttpStatus.CONFLICT, dupEx.getStatusCode());
        assertEquals(1L, r2.otherOpenCount());

        // 2. Pool query + counts check before claiming
        Page<QuestionReportDto> openWrong = reportService.listReports(
                ReportStatus.OPEN, course.getId(), ReportReason.WRONG_ANSWER, false, helperA.getId(), PageRequest.of(0, 10));
        assertEquals(1, openWrong.getTotalElements());
        assertEquals(1L, openWrong.getContent().getFirst().otherOpenCount());

        ReportCountsDto countsBeforeClaim = reportService.getCounts(helperA.getId());
        assertTrue(countsBeforeClaim.openCount() >= 2L);

        // 3. helperA claims r1 -> helperB cannot claim (409), release (403), or resolve (409)
        QuestionReportDto claimed = reportService.claimReport(r1.id(), helperA.getId());
        assertEquals(ReportStatus.IN_PROGRESS, claimed.status());
        assertEquals(helperA.getUsername(), claimed.claimedByUsername());

        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> reportService.claimReport(r1.id(), helperB.getId())).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> reportService.releaseReport(r1.id(), helperB.getId())).getStatusCode());
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> reportService.resolveReport(r1.id(), new ResolveQuestionReportDto(ReportStatus.RESOLVED, "steal", false), helperB.getId()))
                .getStatusCode());

        ReportCountsDto helperACounts = reportService.getCounts(helperA.getId());
        assertTrue(helperACounts.myClaimedCount() >= 1L);

        // 4. helperA releases -> back to OPEN, then re-claims & resolves r1 + sibling r2 at once
        QuestionReportDto released = reportService.releaseReport(r1.id(), helperA.getId());
        assertEquals(ReportStatus.OPEN, released.status());
        assertNull(released.claimedByUsername());

        reportService.claimReport(r1.id(), helperA.getId());
        QuestionReportDto resolvedQ0 = reportService.resolveReport(
                r1.id(),
                new ResolveQuestionReportDto(ReportStatus.RESOLVED, "Διορθώθηκε", true),
                helperA.getId()
        );
        assertEquals(ReportStatus.RESOLVED, resolvedQ0.status());
        assertNull(resolvedQ0.claimedByUsername());
        assertEquals(helperA.getUsername(), resolvedQ0.resolvedByUsername());
        assertEquals(0L, resolvedQ0.otherOpenCount());

        // 5. studentA can now re-report q0 since prior report is RESOLVED (uk_question_reports_open_user_question)
        QuestionReportDto reOpened = reportService.createReport(
                q0.getId(),
                new CreateQuestionReportDto(ReportReason.UNCLEAR, "Still unclear", null),
                studentA.getId()
        );
        assertEquals(ReportStatus.OPEN, reOpened.status());
        // Resolving another report on q0 stays 1 distinct resolved question (counts unique questions)
        reportService.resolveReport(
                reOpened.id(),
                new ResolveQuestionReportDto(ReportStatus.RESOLVED, "Clarified wording", false),
                helperA.getId()
        );

        // Still below threshold (1 unique resolved question)
        assertFalse(userBadgeRepository.existsByUserIdAndBadgeCodeAndTier(helperA.getId(), "FIXER", 1));

        // 6. Direct resolve from OPEN across questions 1..14 -> reaches 15 unique resolved questions & unlocks FIXER tier 1
        for (int i = 1; i < 15; i++) {
            QuestionReportDto rep = reportService.createReport(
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
        q.setAnswers(List.of(a, b));
        return q;
    }
}
