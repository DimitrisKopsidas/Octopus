package com.dkopsidas.octopus.service.v2;

import com.dkopsidas.octopus.domain.dto.v2.AttemptDetailDto;
import com.dkopsidas.octopus.domain.dto.v2.AttemptStartResponseDto;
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
import org.springframework.transaction.annotation.Transactional;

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
    void fullMistakesLifecycleOnPostgres_excludesSkipped_separatesPools_andAutoClearsOnSolve() {
        User user = new User();
        user.setUsername("mistakes_it_" + UUID.randomUUID().toString().substring(0, 8));
        user.setDisplayName("Mistakes Tester");
        user.setPasswordHash("secret-hash");
        user.setRole(UserRole.STUDENT);
        user.setActive(true);
        user = userRepository.saveAndFlush(user);

        Course course = new Course();
        course.setName("Test Course Mistakes IT");
        course.setSemester(1);
        course.setDefaultTimerMinutes(15);
        course.setQuestionSetSize(25);
        course = courseRepository.saveAndFlush(course);

        Question qExamWrong = saveQuestionWithAnswers(course, user, ExamType.EXAM, true, "Q Exam Wrong");
        Question qExamSkipped = saveQuestionWithAnswers(course, user, ExamType.EXAM, true, "Q Exam Skipped");
        Question qMidtermWrong = saveQuestionWithAnswers(course, user, ExamType.MIDTERM, true, "Q Midterm Wrong");
        Question qInactiveWrong = saveQuestionWithAnswers(course, user, ExamType.EXAM, false, "Q Inactive");

        // 1. User solves an EXAM custom attempt: answers qExamWrong wrongly, skips qExamSkipped, answers qInactiveWrong
        em.flush();
        AttemptStartResponseDto examStart = attemptService.startCustomAttempt(
                course.getId(), new StartCustomAttemptRequestDto(ExamType.EXAM, 2, null), user.getId());
        Map<Long, Set<Long>> examSubmit = new java.util.HashMap<>();
        for (var q : examStart.questions()) {
            if (q.id().equals(qExamWrong.getId())) {
                examSubmit.put(q.id(), Set.of(wrongAnswerId(qExamWrong)));
            }
            // qExamSkipped intentionally omitted (skipped)
        }
        attemptService.submit(examStart.attemptId(), new SubmitAttemptRequestDto(examSubmit), user.getId());

        // 2. User solves a MIDTERM custom attempt: answers qMidtermWrong wrongly
        AttemptStartResponseDto midtermStart = attemptService.startCustomAttempt(
                course.getId(), new StartCustomAttemptRequestDto(ExamType.MIDTERM, 1, null), user.getId());
        attemptService.submit(
                midtermStart.attemptId(),
                new SubmitAttemptRequestDto(Map.of(qMidtermWrong.getId(), Set.of(wrongAnswerId(qMidtermWrong)))),
                user.getId()
        );

        em.flush();
        em.clear();

        // Check counts: only qExamWrong + qMidtermWrong (skipped and inactive are excluded)
        MistakesCountDto counts = attemptService.getMistakesCount(course.getId(), user.getId());
        assertEquals(1L, counts.examCount());
        assertEquals(1L, counts.midtermCount());
        assertEquals(2L, counts.totalCount());
        assertNotNull(qInactiveWrong.getId());

        // Start a combined (ALL -> examType = null) mistakes attempt
        AttemptStartResponseDto mixedMistakes = attemptService.startMistakesAttempt(
                course.getId(), new StartMistakesAttemptRequestDto(null, null, 10), user.getId());
        assertNull(mixedMistakes.examType());
        assertTrue(mixedMistakes.mistakes());
        assertEquals(2, mixedMistakes.questions().size());

        // Fix qExamWrong, keep qMidtermWrong wrong
        AttemptDetailDto detail = attemptService.submit(
                mixedMistakes.attemptId(),
                new SubmitAttemptRequestDto(Map.of(
                        qExamWrong.getId(), Set.of(correctAnswerId(qExamWrong)),
                        qMidtermWrong.getId(), Set.of(wrongAnswerId(qMidtermWrong))
                )),
                user.getId()
        );
        assertTrue(detail.attempt().mistakes());
        assertNull(detail.attempt().examType());
        assertEquals(1, detail.attempt().correctCount());

        em.flush();
        em.clear();

        // qExamWrong auto-cleared; only qMidtermWrong remains
        MistakesCountDto afterCounts = attemptService.getMistakesCount(course.getId(), user.getId());
        assertEquals(0L, afterCounts.examCount());
        assertEquals(1L, afterCounts.midtermCount());
        assertEquals(1L, afterCounts.totalCount());

        // Start a MIDTERM-filtered mistakes attempt and verify it serves qMidtermWrong only
        AttemptStartResponseDto midtermMistakes = attemptService.startMistakesAttempt(
                course.getId(), new StartMistakesAttemptRequestDto(ExamType.MIDTERM, null, null), user.getId());
        assertEquals(ExamType.MIDTERM, midtermMistakes.examType());
        assertTrue(midtermMistakes.mistakes());
        assertEquals(1, midtermMistakes.questions().size());
        assertEquals(qMidtermWrong.getId(), midtermMistakes.questions().getFirst().id());
    }

    private Question saveQuestionWithAnswers(Course course, User creator, ExamType examType, boolean active, String title) {
        Question q = new Question();
        q.setCourse(course);
        q.setCreatedBy(creator);
        q.setExamType(examType);
        q.setIsActive(active);
        q.setTitle(title);
        q = questionRepository.save(q);

        Answer right = new Answer();
        right.setTitle("Right");
        right.setCorrect(true);
        right.setActive(true);
        right.setQuestion(q);

        Answer wrong = new Answer();
        wrong.setTitle("Wrong");
        wrong.setCorrect(false);
        wrong.setActive(true);
        wrong.setQuestion(q);

        answerRepository.saveAll(java.util.List.of(right, wrong));
        q.setAnswers(java.util.List.of(right, wrong));
        return q;
    }

    private static Long correctAnswerId(Question q) {
        return q.getAnswers().stream().filter(Answer::getIsCorrect).findFirst().orElseThrow().getId();
    }

    private static Long wrongAnswerId(Question q) {
        return q.getAnswers().stream().filter(a -> !a.getIsCorrect()).findFirst().orElseThrow().getId();
    }
}
