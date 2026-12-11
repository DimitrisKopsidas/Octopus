package com.dkopsidas.octopus.repository;

import com.dkopsidas.octopus.domain.dto.LeaderboardRowDto;
import com.dkopsidas.octopus.domain.entity.QuizAttempt;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface QuizAttemptRepository extends JpaRepository<QuizAttempt, UUID>, JpaSpecificationExecutor<QuizAttempt> {

    @Override
    @EntityGraph(attributePaths = {"course"})
    Page<QuizAttempt> findAll(Specification<QuizAttempt> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"course"})
    Page<QuizAttempt> findByUserIdAndFinishedAtIsNotNull(UUID userId, Pageable pageable);

    @EntityGraph(attributePaths = {"questions", "questions.question", "questions.question.createdBy"})
    Optional<QuizAttempt> findWithQuestionsById(UUID id);

    /** Quizzes taken: old bundles + finished attempts. */
    @Query(value = """
            SELECT (SELECT COUNT(*) FROM bundles)
                + (SELECT COUNT(*) FROM quiz_attempts WHERE finished_at IS NOT NULL)
            """, nativeQuery = true)
    long countTaken();

    @Query(value = """
            SELECT (SELECT COUNT(DISTINCT ba.bundle_id) FROM bundle_answers ba
                    JOIN answers a ON a.id = ba.answer_id
                    JOIN questions q ON q.id = a.question_id
                    WHERE q.course_id = :courseId)
                + (SELECT COUNT(*) FROM quiz_attempts WHERE course_id = :courseId AND finished_at IS NOT NULL)
            """, nativeQuery = true)
    long countTakenByCourse(@Param("courseId") Long courseId);


    String PUBLIC_NAME = """
            CASE WHEN u.display_preference = 'DISCORD_NAME' AND NULLIF(TRIM(u.discord_name), '') IS NOT NULL
                THEN REGEXP_REPLACE(TRIM(u.discord_name), '^@', '') ELSE u.display_name END""";

    @Query(value = "SELECT " + PUBLIC_NAME + """
             AS name, AVG(qa.correct_count * 100.0 / qa.question_count)::double precision AS value,
                u.username AS username, u.role AS role
            FROM quiz_attempts qa
                JOIN users u ON u.id = qa.user_id
            WHERE qa.finished_at IS NOT NULL AND qa.question_count > 0 AND u.active = true
            GROUP BY u.id
            HAVING COUNT(*) >= 3
            ORDER BY value DESC, COUNT(*) DESC, u.username ASC
            """, nativeQuery = true)
    List<LeaderboardRowDto> findUsersByAverageScore();

    @Query(value = "SELECT " + PUBLIC_NAME + """
             AS name, SUM(qa.correct_count)::double precision AS value,
                u.username AS username, u.role AS role
            FROM quiz_attempts qa
                JOIN users u ON u.id = qa.user_id
            WHERE qa.course_id = :courseId AND qa.finished_at IS NOT NULL AND u.active = true
            GROUP BY u.id
            ORDER BY value DESC, COUNT(*) DESC, u.username ASC
            """, nativeQuery = true)
    List<LeaderboardRowDto> findLeaderboardByCourse(@Param("courseId") Long courseId);

    @Query(value = """
            SELECT c.name AS name, COUNT(*)::double precision AS value,
                NULL::varchar AS username, NULL::varchar AS role
            FROM (
                SELECT course_id FROM (
                    SELECT DISTINCT ba.bundle_id, q.course_id
                    FROM bundle_answers ba
                        JOIN answers a ON a.id = ba.answer_id
                        JOIN questions q ON q.id = a.question_id
                ) b
                UNION ALL
                SELECT qa.course_id FROM quiz_attempts qa WHERE qa.finished_at IS NOT NULL
            ) t
                JOIN courses c ON c.id = t.course_id
            GROUP BY c.id, c.name
            ORDER BY value DESC, c.id ASC
            """, nativeQuery = true)
    List<LeaderboardRowDto> findMostPopularCourses();

    @Query(value = """
            SELECT c.name AS name, AVG(qa.correct_count * 100.0 / qa.question_count)::double precision AS value,
                NULL::varchar AS username, NULL::varchar AS role
            FROM quiz_attempts qa
                JOIN courses c ON c.id = qa.course_id
            WHERE qa.finished_at IS NOT NULL AND qa.question_count > 0
            GROUP BY c.id, c.name
            ORDER BY value DESC, COUNT(*) DESC, c.id ASC
            """, nativeQuery = true)
    List<LeaderboardRowDto> findCoursesByAverageScore();
}
