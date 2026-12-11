package com.dkopsidas.octopus.service.v2;

import com.dkopsidas.octopus.domain.dto.v2.AttemptDetailDto;
import com.dkopsidas.octopus.domain.dto.v2.AttemptStartResponseDto;
import com.dkopsidas.octopus.domain.dto.v2.AttemptSummaryDto;
import com.dkopsidas.octopus.domain.dto.v2.MistakesCountDto;
import com.dkopsidas.octopus.domain.dto.v2.StartCustomAttemptRequestDto;
import com.dkopsidas.octopus.domain.dto.v2.StartMistakesAttemptRequestDto;
import com.dkopsidas.octopus.domain.dto.v2.SubmitAttemptRequestDto;
import com.dkopsidas.octopus.domain.entity.Answer;
import com.dkopsidas.octopus.domain.entity.Course;
import com.dkopsidas.octopus.domain.entity.ExamType;
import com.dkopsidas.octopus.domain.entity.Question;
import com.dkopsidas.octopus.domain.entity.User;
import com.dkopsidas.octopus.domain.entity.UserRole;
import com.dkopsidas.octopus.repository.AnswerRepository;
import com.dkopsidas.octopus.repository.CourseRepository;
import com.dkopsidas.octopus.repository.QuestionRepository;
import com.dkopsidas.octopus.repository.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class QuizAttemptMistakesPostgresTest {

    @Autowired
    private QuizAttemptService attemptService;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private QuestionRepository questionRepository;

    @Autowired
    private AnswerRepository answerRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EntityManager em;

    @Test
    void fullMistakesLifecycleOnPostgres_excludesSkippedAndDeactivated_isolatesUsersAndCourses_andAutoClears() {
        User user = saveUser("mistakes_it_" + UUID.randomUUID().toString().substring(0, 8));
        User otherUser = saveUser("mistakes_other_" + UUID.randomUUID().toString().substring(0, 8));

        Course course = saveCourse("Test Course Mistakes IT");
        Course otherCourse = saveCourse("Other Course Mistakes IT");

        Question qExamWrong = saveQuestionWithAnswers(course, user, ExamType.EXAM, true, "Q Exam Wrong");
        Question qExamSkipped = saveQuestionWithAnswers(course, user, ExamType.EXAM, true, "Q Exam Skipped");
        Question qDeactivatedLater = saveQuestionWithAnswers(course, user, ExamType.EXAM, true, "Q Deactivated Later");
        Question qMidtermWrong = saveQuestionWithAnswers(course, user, ExamType.MIDTERM, true, "Q Midterm Wrong");
        Question qOtherCourseWrong = saveQuestionWithAnswers(otherCourse, user, ExamType.EXAM, true, "Q Other Course");

        em.flush();

        // 1. EXAM attempt: qExamWrong & qDeactivatedLater answered wrongly, qExamSkipped skipped
        AttemptStartResponseDto examStart = attemptService.startCustomAttempt(
                course.getId(), new StartCustomAttemptRequestDto(ExamType.EXAM, 3, null), user.getId());
        Map<Long, Set<Long>> examSubmit = new java.util.HashMap<>();
        examSubmit.put(qExamWrong.getId(), Set.of(wrongAnswerId(qExamWrong)));
        examSubmit.put(qDeactivatedLater.getId(), Set.of(wrongAnswerId(qDeactivatedLater)));
        attemptService.submit(examStart.attemptId(), new SubmitAttemptRequestDto(examSubmit), user.getId());

        // Deactivate qDeactivatedLater AFTER it was answered wrongly -> must be excluded from mistakes
        qDeactivatedLater.setIsActive(false);
        questionRepository.saveAndFlush(qDeactivatedLater);

        // 2. MIDTERM attempt: qMidtermWrong answered wrongly
        AttemptStartResponseDto midtermStart = attemptService.startCustomAttempt(
                course.getId(), new StartCustomAttemptRequestDto(ExamType.MIDTERM, 1, null), user.getId());
        attemptService.submit(
                midtermStart.attemptId(),
                new SubmitAttemptRequestDto(Map.of(qMidtermWrong.getId(), Set.of(wrongAnswerId(qMidtermWrong)))),
                user.getId()
        );

        // 3. Unfinished attempt in course + finished wrong attempt in otherCourse must NOT leak into course counts
        attemptService.startCustomAttempt(
                course.getId(), new StartCustomAttemptRequestDto(ExamType.EXAM, 1, null), user.getId());
        AttemptStartResponseDto otherCourseStart = attemptService.startCustomAttempt(
                otherCourse.getId(), new StartCustomAttemptRequestDto(ExamType.EXAM, 1, null), user.getId());
        attemptService.submit(
                otherCourseStart.attemptId(),
                new SubmitAttemptRequestDto(Map.of(qOtherCourseWrong.getId(), Set.of(wrongAnswerId(qOtherCourseWrong)))),
                user.getId()
        );

        em.flush();
        em.clear();

        // Other user has 0 mistakes in this course (cross-user isolation)
        MistakesCountDto otherUserCounts = attemptService.getMistakesCount(course.getId(), otherUser.getId());
        assertEquals(0L, otherUserCounts.totalCount());

        // User has exactly qExamWrong + qMidtermWrong (skipped, deactivated, unfinished, otherCourse excluded)
        MistakesCountDto counts = attemptService.getMistakesCount(course.getId(), user.getId());
        assertEquals(1L, counts.examCount());
        assertEquals(1L, counts.midtermCount());
        assertEquals(2L, counts.totalCount());

        // Subset limit (count = 1) serves exactly 1 question
        AttemptStartResponseDto subsetMistakes = attemptService.startMistakesAttempt(
                course.getId(), new StartMistakesAttemptRequestDto(null, 1, null), user.getId());
        assertEquals(1, subsetMistakes.questions().size());

        // Start a combined (ALL -> examType = null) mistakes attempt
        AttemptStartResponseDto mixedMistakes = attemptService.startMistakesAttempt(
                course.getId(), new StartMistakesAttemptRequestDto(null, null, 10), user.getId());
        assertNull(mixedMistakes.examType());
        assertTrue(mixedMistakes.mistakes());
        assertEquals(2, mixedMistakes.questions().size());

        // Solve qExamWrong correctly, skip qMidtermWrong (wrong-then-skipped must stay in pool!)
        AttemptDetailDto detail = attemptService.submit(
                mixedMistakes.attemptId(),
                new SubmitAttemptRequestDto(Map.of(
                        qExamWrong.getId(), Set.of(correctAnswerId(qExamWrong))
                )),
                user.getId()
        );
        assertTrue(detail.attempt().mistakes());
        assertNull(detail.attempt().examType());
        assertEquals(1, detail.attempt().correctCount());

        em.flush();
        em.clear();

        // qExamWrong auto-cleared; qMidtermWrong remains even though skipped on retry
        MistakesCountDto afterCounts = attemptService.getMistakesCount(course.getId(), user.getId());
        assertEquals(0L, afterCounts.examCount());
        assertEquals(1L, afterCounts.midtermCount());
        assertEquals(1L, afterCounts.totalCount());

        // listUserAttempts: custom=true (without mistakes param) must exclude mistakes attempts
        Page<AttemptSummaryDto> customOnly = attemptService.listUserAttempts(
                user.getId(), course.getId(), null, true, null, null, null, PageRequest.of(0, 20));
        assertEquals(2, customOnly.getTotalElements());
        assertTrue(customOnly.getContent().stream().noneMatch(AttemptSummaryDto::mistakes));

        Page<AttemptSummaryDto> mistakesOnly = attemptService.listUserAttempts(
                user.getId(), course.getId(), null, null, true, null, null, PageRequest.of(0, 20));
        assertEquals(1, mistakesOnly.getTotalElements());
        assertTrue(mistakesOnly.getContent().getFirst().mistakes());

        // Start a MIDTERM-filtered mistakes attempt and verify it serves qMidtermWrong only
        AttemptStartResponseDto midtermMistakes = attemptService.startMistakesAttempt(
                course.getId(), new StartMistakesAttemptRequestDto(ExamType.MIDTERM, null, null), user.getId());
        assertEquals(ExamType.MIDTERM, midtermMistakes.examType());
        assertTrue(midtermMistakes.mistakes());
        assertEquals(1, midtermMistakes.questions().size());
        assertEquals(qMidtermWrong.getId(), midtermMistakes.questions().getFirst().id());
    }

    @Test
    void multiSelectPartialWrongEntersPoolAndFullCorrectClears() {
        User user = saveUser("mistakes_ms_" + UUID.randomUUID().toString().substring(0, 8));
        Course course = saveCourse("Multi-Select Course");

        Question q = new Question();
        q.setCourse(course);
        q.setCreatedBy(user);
        q.setExamType(ExamType.EXAM);
        q.setIsActive(true);
        q.setTitle("Multi select Q");
        q = questionRepository.save(q);

        Answer c1 = saveAnswer(q, "Correct 1", true);
        Answer c2 = saveAnswer(q, "Correct 2", true);
        saveAnswer(q, "Wrong 1", false);
        em.flush();

        // Pick only 1 of 2 correct answers -> wrong -> enters mistakes
        AttemptStartResponseDto start = attemptService.startCustomAttempt(
                course.getId(), new StartCustomAttemptRequestDto(ExamType.EXAM, 1, null), user.getId());
        attemptService.submit(start.attemptId(), new SubmitAttemptRequestDto(Map.of(q.getId(), Set.of(c1.getId()))), user.getId());
        em.flush();
        em.clear();

        assertEquals(1L, attemptService.getMistakesCount(course.getId(), user.getId()).totalCount());

        // Solve with both correct answers -> clears
        AttemptStartResponseDto retry = attemptService.startMistakesAttempt(
                course.getId(), new StartMistakesAttemptRequestDto(ExamType.EXAM, null, null), user.getId());
        attemptService.submit(retry.attemptId(), new SubmitAttemptRequestDto(Map.of(q.getId(), Set.of(c1.getId(), c2.getId()))), user.getId());
        em.flush();
        em.clear();

        assertEquals(0L, attemptService.getMistakesCount(course.getId(), user.getId()).totalCount());
    }

    private User saveUser(String username) {
        User u = new User();
        u.setUsername(username);
        u.setDisplayName(username);
        u.setPasswordHash("secret-hash");
        u.setRole(UserRole.STUDENT);
        u.setActive(true);
        return userRepository.saveAndFlush(u);
    }

    private Course saveCourse(String name) {
        Course c = new Course();
        c.setName(name);
        c.setSemester(1);
        c.setDefaultTimerMinutes(15);
        c.setQuestionSetSize(25);
        return courseRepository.saveAndFlush(c);
    }

    private Answer saveAnswer(Question q, String title, boolean correct) {
        Answer a = new Answer();
        a.setTitle(title);
        a.setCorrect(correct);
        a.setActive(true);
        a.setQuestion(q);
        return answerRepository.save(a);
    }

    private Question saveQuestionWithAnswers(Course course, User creator, ExamType examType, boolean active, String title) {
        Question q = new Question();
        q.setCourse(course);
        q.setCreatedBy(creator);
        q.setExamType(examType);
        q.setIsActive(active);
        q.setTitle(title);
        q = questionRepository.save(q);

        Answer right = saveAnswer(q, "Right", true);
        Answer wrong = saveAnswer(q, "Wrong", false);
        q.setAnswers(new java.util.ArrayList<>(List.of(right, wrong)));
        return q;
    }

    private static Long correctAnswerId(Question q) {
        return q.getAnswers().stream().filter(Answer::getIsCorrect).findFirst().orElseThrow().getId();
    }

    private static Long wrongAnswerId(Question q) {
        return q.getAnswers().stream().filter(a -> !a.getIsCorrect()).findFirst().orElseThrow().getId();
    }
}
