package com.dkopsidas.octopus.service;

import com.dkopsidas.octopus.domain.dto.LeaderboardRowDto;
import com.dkopsidas.octopus.repository.QuestionRepository;
import com.dkopsidas.octopus.repository.QuizAttemptRepository;
import com.dkopsidas.octopus.service.impl.LeaderboardServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LeaderboardServiceTest {

    @Mock
    private QuizAttemptRepository quizAttemptRepository;

    @Mock
    private QuestionRepository questionRepository;

    private LeaderboardServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new LeaderboardServiceImpl(quizAttemptRepository, questionRepository);
    }

    @Test
    void delegatesAllLeaderboardQueries() {
        List<LeaderboardRowDto> users = List.of(new LeaderboardRowDto("Alice", 92.5, "alice", "STUDENT"));
        List<LeaderboardRowDto> byCourse = List.of(new LeaderboardRowDto("Bob", 40.0, "bob", "HELPER"));
        List<LeaderboardRowDto> popular = List.of(new LeaderboardRowDto("Algorithms", 15.0, null, null));
        List<LeaderboardRowDto> coursesAvg = List.of(new LeaderboardRowDto("Algorithms", 80.0, null, null));
        List<LeaderboardRowDto> helpers = List.of(new LeaderboardRowDto("Carol", 55.0, "carol", "HELPER"));

        when(quizAttemptRepository.findUsersByAverageScore()).thenReturn(users);
        when(quizAttemptRepository.findLeaderboardByCourse(7L)).thenReturn(byCourse);
        when(quizAttemptRepository.findMostPopularCourses()).thenReturn(popular);
        when(quizAttemptRepository.findCoursesByAverageScore()).thenReturn(coursesAvg);
        when(questionRepository.findQuestionsCreatedByUser()).thenReturn(helpers);

        assertEquals(users, service.getUsersByAverageScore());
        assertEquals(byCourse, service.getLeaderboardByCourse(7L));
        assertEquals(popular, service.getMostPopularCourses());
        assertEquals(coursesAvg, service.getCoursesByAverageScore());
        assertEquals(helpers, service.getHelperByTotalQuestions());

        verify(quizAttemptRepository).findUsersByAverageScore();
        verify(quizAttemptRepository).findLeaderboardByCourse(7L);
        verify(quizAttemptRepository).findMostPopularCourses();
        verify(quizAttemptRepository).findCoursesByAverageScore();
        verify(questionRepository).findQuestionsCreatedByUser();
    }
}
