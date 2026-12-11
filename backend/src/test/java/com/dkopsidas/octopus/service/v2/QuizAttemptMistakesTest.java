package com.dkopsidas.octopus.service.v2;

import com.dkopsidas.octopus.domain.dto.v2.AttemptDetailDto;
import com.dkopsidas.octopus.domain.dto.v2.AttemptStartResponseDto;
import com.dkopsidas.octopus.domain.dto.v2.MistakesCountDto;
import com.dkopsidas.octopus.domain.dto.v2.StartMistakesAttemptRequestDto;
import com.dkopsidas.octopus.domain.dto.v2.SubmitAttemptRequestDto;
import com.dkopsidas.octopus.domain.entity.Answer;
import com.dkopsidas.octopus.domain.entity.AttemptQuestion;
import com.dkopsidas.octopus.domain.entity.Course;
import com.dkopsidas.octopus.domain.entity.ExamType;
import com.dkopsidas.octopus.domain.entity.Question;
import com.dkopsidas.octopus.domain.entity.QuizAttempt;
import com.dkopsidas.octopus.domain.entity.User;
import com.dkopsidas.octopus.repository.AnswerRepository;
import com.dkopsidas.octopus.repository.CourseRepository;
import com.dkopsidas.octopus.repository.QuestionRepository;
import com.dkopsidas.octopus.repository.QuizAttemptRepository;
import com.dkopsidas.octopus.repository.QuizRepository;
import com.dkopsidas.octopus.repository.UserRepository;
import com.dkopsidas.octopus.service.BadgeEvaluationService;
import com.dkopsidas.octopus.service.v2.impl.QuizAttemptServiceImpl;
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
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class QuizAttemptMistakesTest {

    @Mock
    private QuizAttemptRepository attemptRepository;

    @Mock
    private QuizRepository quizRepository;

    @Mock
    private QuestionRepository questionRepository;

    @Mock
    private AnswerRepository answerRepository;

    @Mock
    private CourseRepository courseRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private BadgeEvaluationService badgeEvaluationService;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    private QuizAttemptServiceImpl attemptService;

    private Long courseId;
    private UUID userId;
    private Course course;
    private User user;

    @BeforeEach
    void setUp() {
        attemptService = new QuizAttemptServiceImpl(
                attemptRepository,
                quizRepository,
                questionRepository,
                answerRepository,
                courseRepository,
                userRepository,
                badgeEvaluationService,
                eventPublisher
        );
        courseId = 1103L;
        userId = UUID.randomUUID();
        course = new Course();
        course.setId(courseId);
        course.setName("Εισαγωγή");
        user = new User();
        user.setId(userId);
        user.setUsername("student1");
    }

    @Test
    void getMistakesCount_throwsNotFound_whenCourseMissing() {
        when(courseRepository.existsById(courseId)).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> attemptService.getMistakesCount(courseId, userId));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
        verifyNoInteractions(questionRepository);
    }

    @Test
    void getMistakesCount_returnsSplitAndCombinedCounts() {
        when(courseRepository.existsById(courseId)).thenReturn(true);
        QuestionRepository.MistakesCountProjection projection = mock(QuestionRepository.MistakesCountProjection.class);
        when(projection.getExamCount()).thenReturn(4L);
        when(projection.getMidtermCount()).thenReturn(3L);
        when(questionRepository.countMistakesByCourseAndUser(courseId, userId)).thenReturn(projection);

        MistakesCountDto result = attemptService.getMistakesCount(courseId, userId);

        assertEquals(4L, result.examCount());
        assertEquals(3L, result.midtermCount());
        assertEquals(7L, result.totalCount());
    }

    @Test
    void startMistakesAttempt_mixedNullRequest_createsMistakesAttemptWithoutExamType() {
        when(courseRepository.existsById(courseId)).thenReturn(true);
        when(courseRepository.getReferenceById(courseId)).thenReturn(course);
        when(userRepository.getReferenceById(userId)).thenReturn(user);

        Question q1 = makeQuestion(1L, ExamType.EXAM);
        Answer a1 = makeAnswer(10L, q1, true);
        Answer a2 = makeAnswer(11L, q1, false);
        when(questionRepository.findRandomMistakes(courseId, userId, null, Integer.MAX_VALUE))
                .thenReturn(List.of(q1));
        when(answerRepository.findByQuestionIdInAndActiveTrueOrderByIdAsc(List.of(1L)))
                .thenReturn(List.of(a1, a2));

        UUID attemptId = UUID.randomUUID();
        when(attemptRepository.save(any(QuizAttempt.class))).thenAnswer(inv -> {
            QuizAttempt a = inv.getArgument(0);
            a.setId(attemptId);
            return a;
        });

        AttemptStartResponseDto dto = attemptService.startMistakesAttempt(courseId, null, userId);

        assertEquals(attemptId, dto.attemptId());
        assertNull(dto.examType());
        assertNull(dto.setNum());
        assertTrue(dto.mistakes());
        assertEquals(1, dto.questions().size());

        ArgumentCaptor<QuizAttempt> captor = ArgumentCaptor.forClass(QuizAttempt.class);
        verify(attemptRepository).save(captor.capture());
        assertTrue(captor.getValue().isMistakes());
        assertNull(captor.getValue().getExamType());
    }

    @Test
    void startMistakesAttempt_withExamFilterAndCount_passesParamsAndThrowsConflictWhenEmpty() {
        when(courseRepository.existsById(courseId)).thenReturn(true);
        when(courseRepository.getReferenceById(courseId)).thenReturn(course);
        when(questionRepository.findRandomMistakes(courseId, userId, "MIDTERM", 5))
                .thenReturn(List.of());

        StartMistakesAttemptRequestDto req = new StartMistakesAttemptRequestDto(ExamType.MIDTERM, 5, 10);
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> attemptService.startMistakesAttempt(courseId, req, userId));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        verify(attemptRepository, never()).save(any());
    }

    @Test
    void submitMixedMistakesAttempt_gradesAndAuditsCleanly() {
        UUID attemptId = UUID.randomUUID();
        QuizAttempt attempt = new QuizAttempt();
        attempt.setId(attemptId);
        attempt.setUser(user);
        attempt.setCourse(course);
        attempt.setExamType(null);
        attempt.setMistakes(true);
        attempt.setQuestionCount(1);
        attempt.setStartedAt(Instant.now().minusSeconds(30));

        Question q1 = makeQuestion(1L, ExamType.MIDTERM);
        Answer a1 = makeAnswer(10L, q1, true);
        Answer a2 = makeAnswer(11L, q1, false);
        AttemptQuestion aq = new AttemptQuestion(q1, 0);
        aq.addOption(a1);
        aq.addOption(a2);
        attempt.addQuestion(aq);

        when(attemptRepository.findWithQuestionsById(attemptId)).thenReturn(Optional.of(attempt));

        AttemptDetailDto detail = attemptService.submit(
                attemptId,
                new SubmitAttemptRequestDto(Map.of(1L, Set.of(10L))),
                userId
        );

        assertTrue(detail.attempt().mistakes());
        assertNull(detail.attempt().examType());
        assertEquals(1, detail.attempt().correctCount());
        verify(badgeEvaluationService).evaluateQuizMilestones(userId);
        verify(eventPublisher).publishEvent(any(Object.class));
    }

    private static Question makeQuestion(long id, ExamType type) {
        Question q = new Question();
        q.setId(id);
        q.setTitle("Q" + id);
        q.setExamType(type);
        q.setIsActive(true);
        return q;
    }

    private static Answer makeAnswer(long id, Question q, boolean correct) {
        Answer a = new Answer();
        a.setId(id);
        a.setTitle("A" + id);
        a.setCorrect(correct);
        a.setActive(true);
        a.setQuestion(q);
        return a;
    }
}
