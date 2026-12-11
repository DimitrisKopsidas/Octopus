package com.dkopsidas.octopus.service;

import com.dkopsidas.octopus.domain.dto.LeaderboardRowDto;
import com.dkopsidas.octopus.domain.entity.Course;
import com.dkopsidas.octopus.domain.entity.DisplayPreference;
import com.dkopsidas.octopus.domain.entity.ExamType;
import com.dkopsidas.octopus.domain.entity.Question;
import com.dkopsidas.octopus.domain.entity.QuizAttempt;
import com.dkopsidas.octopus.domain.entity.User;
import com.dkopsidas.octopus.domain.entity.UserRole;
import com.dkopsidas.octopus.repository.CourseRepository;
import com.dkopsidas.octopus.repository.QuestionRepository;
import com.dkopsidas.octopus.repository.QuizAttemptRepository;
import com.dkopsidas.octopus.repository.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@Transactional
class LeaderboardPostgresTest {

    @Autowired
    private LeaderboardService leaderboardService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private QuestionRepository questionRepository;

    @Autowired
    private QuizAttemptRepository quizAttemptRepository;

    @Autowired
    private EntityManager em;

    @Test
    void nativeLeaderboardQueriesMapDtoRespectThresholdAndBreakTiesDeterministically() {
        String tag = UUID.randomUUID().toString().substring(0, 8);

        Course course = new Course();
        course.setName("LB Course " + tag);
        course.setSemester(1);
        course.setQuestionSetSize(10);
        course.setDefaultTimerMinutes(15);
        course = courseRepository.save(course);

        User uAlpha = saveUser("lb_a_" + tag, "Alpha Display", "@alpha_dc", DisplayPreference.DISCORD_NAME, UserRole.STUDENT, true);
        User uBeta = saveUser("lb_b_" + tag, "Beta Display", null, DisplayPreference.DISPLAY_NAME, UserRole.HELPER, true);
        User uFew = saveUser("lb_few_" + tag, "Few Attempts", null, DisplayPreference.DISPLAY_NAME, UserRole.STUDENT, true);
        User uInactive = saveUser("lb_off_" + tag, "Inactive User", null, DisplayPreference.DISPLAY_NAME, UserRole.STUDENT, false);

        // uAlpha: 3 attempts at 100% (meets >= 3 threshold), plus 1 zero-question row that must be ignored
        saveAttempt(uAlpha, course, 10, 10, true);
        saveAttempt(uAlpha, course, 10, 10, true);
        saveAttempt(uAlpha, course, 10, 10, true);
        saveAttempt(uAlpha, course, 0, 0, true);

        // uBeta: 4 attempts at 100% -> ties on value with uAlpha, must rank ahead by COUNT(*) DESC
        saveAttempt(uBeta, course, 10, 10, true);
        saveAttempt(uBeta, course, 10, 10, true);
        saveAttempt(uBeta, course, 10, 10, true);
        saveAttempt(uBeta, course, 10, 10, true);

        // uFew: only 2 attempts at 100% -> excluded by HAVING COUNT(*) >= 3
        saveAttempt(uFew, course, 10, 10, true);
        saveAttempt(uFew, course, 10, 10, true);

        // uInactive: 3 attempts at 100% -> excluded by u.active = true
        saveAttempt(uInactive, course, 10, 10, true);
        saveAttempt(uInactive, course, 10, 10, true);
        saveAttempt(uInactive, course, 10, 10, true);

        // Active questions for helpers tab
        saveQuestion(course, uBeta, "Q1 " + tag, true);
        saveQuestion(course, uBeta, "Q2 " + tag, true);
        saveQuestion(course, uBeta, "Q3 inactive " + tag, false);
        saveQuestion(course, uInactive, "Q4 inactive author " + tag, true);

        em.flush();
        em.clear();

        List<LeaderboardRowDto> usersAvg = leaderboardService.getUsersByAverageScore();
        List<LeaderboardRowDto> ourUsers = usersAvg.stream()
                .filter(r -> r.username() != null && r.username().startsWith("lb_") && r.username().endsWith(tag))
                .toList();

        assertEquals(2, ourUsers.size());
        assertEquals(uBeta.getUsername(), ourUsers.get(0).username());
        assertEquals("Beta Display", ourUsers.get(0).name());
        assertEquals("HELPER", ourUsers.get(0).role());
        assertEquals(100.0, ourUsers.get(0).value(), 0.01);

        assertEquals(uAlpha.getUsername(), ourUsers.get(1).username());
        assertEquals("alpha_dc", ourUsers.get(1).name());
        assertEquals("STUDENT", ourUsers.get(1).role());

        List<LeaderboardRowDto> popular = leaderboardService.getMostPopularCourses();
        LeaderboardRowDto ourPopular = popular.stream()
                .filter(r -> r.name().equals("LB Course " + tag))
                .findFirst()
                .orElse(null);
        assertNotNull(ourPopular);
        assertNull(ourPopular.username());
        assertNull(ourPopular.role());
        assertTrue(ourPopular.value() >= 13.0);

        List<LeaderboardRowDto> coursesAvg = leaderboardService.getCoursesByAverageScore();
        LeaderboardRowDto ourAvg = coursesAvg.stream()
                .filter(r -> r.name().equals("LB Course " + tag))
                .findFirst()
                .orElse(null);
        assertNotNull(ourAvg);
        assertNull(ourAvg.username());
        assertEquals(100.0, ourAvg.value(), 0.01);

        List<LeaderboardRowDto> helpers = leaderboardService.getHelperByTotalQuestions();
        List<LeaderboardRowDto> ourHelpers = helpers.stream()
                .filter(r -> r.username() != null && r.username().endsWith(tag))
                .toList();
        assertEquals(1, ourHelpers.size());
        assertEquals(uBeta.getUsername(), ourHelpers.get(0).username());
        assertEquals(2.0, ourHelpers.get(0).value(), 0.01);
    }

    private User saveUser(String username, String displayName, String discord, DisplayPreference pref, UserRole role, boolean active) {
        User u = new User();
        u.setUsername(username);
        u.setDisplayName(displayName);
        u.setDiscordName(discord);
        u.setDisplayPreference(pref);
        u.setPasswordHash("hashed");
        u.setRole(role);
        u.setActive(active);
        return userRepository.save(u);
    }

    private void saveAttempt(User user, Course course, int questionCount, int correctCount, boolean finished) {
        QuizAttempt a = new QuizAttempt();
        a.setUser(user);
        a.setCourse(course);
        a.setExamType(ExamType.EXAM);
        a.setQuestionCount(questionCount);
        a.setCorrectCount(finished ? correctCount : null);
        a.setStartedAt(Instant.now().minusSeconds(60));
        a.setFinishedAt(finished ? Instant.now() : null);
        quizAttemptRepository.save(a);
    }

    private void saveQuestion(Course course, User author, String title, boolean active) {
        Question q = new Question();
        q.setCourse(course);
        q.setCreatedBy(author);
        q.setTitle(title);
        q.setExamType(ExamType.EXAM);
        q.setIsActive(active);
        questionRepository.save(q);
    }
}
