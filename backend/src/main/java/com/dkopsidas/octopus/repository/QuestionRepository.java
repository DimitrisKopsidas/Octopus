package com.dkopsidas.octopus.repository;

import com.dkopsidas.octopus.domain.dto.LeaderboardRowDto;
import com.dkopsidas.octopus.domain.entity.Question;
import com.dkopsidas.octopus.domain.entity.ExamType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;


public interface QuestionRepository extends JpaRepository<Question, Long> {

    /**
     * Answers come back with the questions. Every caller maps straight to a DTO
     * that contains them, so leaving them lazy cost one extra query per question
     * — 85 questions meant 86 round trips instead of one.
     */
    @EntityGraph(attributePaths = "answers")
    List<Question> findAllByCourseIdAndIsActiveTrue(Long courseId);

    @EntityGraph(attributePaths = {"course", "lastEditedBy"})
    List<Question> findByCourseIdAndLastEditedAtAfterOrderByLastEditedAtDesc(
            Long courseId,
            Instant since,
            Pageable pageable
    );

    Long countByCourseIdAndIsActiveTrue(Long courseId);

    Long countByCourseIdAndExamTypeAndIsActiveTrue(Long courseId, ExamType examType);

    /** v2 custom quiz, random active questions of a course and exam type */
    @Query(value = """
            select * from questions
            where course_id = :courseId and exam_type = :examType and is_active
            order by random()
            limit :count
            """, nativeQuery = true)
    List<Question> findRandomActive(Long courseId, String examType, int count);

    /** Active questions of a course and exam type that no quiz uses yet, oldest first. */
    @Query("""
            select q from Question q
            where q.course.id = :courseId and q.examType = :examType and q.isActive = true
              and not exists (select 1 from QuizQuestion qq where qq.question = q)
            order by q.id
            """)
    List<Question> findActiveNotInAnyQuiz(Long courseId, ExamType examType);

    /** Titles already in the course, used to skip duplicates on import. */
    @Query("select q.title from Question q where q.course.id = :courseId")
    List<String> findTitlesByCourseId(Long courseId);

    @Query(value = "SELECT " + QuizAttemptRepository.PUBLIC_NAME + """
             AS name, COUNT(*)::double precision AS value,
                u.username AS username, u.role AS role
            FROM questions q
                JOIN users u ON u.id = q.created_by
            WHERE q.is_active = true AND u.active = true
            GROUP BY u.id
            ORDER BY value DESC, u.username ASC
            """, nativeQuery = true)
    List<LeaderboardRowDto> findQuestionsCreatedByUser();

    interface MistakesCountProjection {
        Long getExamCount();
        Long getMidtermCount();
    }

    /**
     * Single-pass mistake candidate subquery driven by the user's finished attempts in the course:
     * answered wrongly with at least one selected option, and never answered correctly.
     */
    String MISTAKES_FROM = """
            FROM (
                SELECT aq.question_id
                FROM quiz_attempts qa
                JOIN attempt_questions aq ON aq.attempt_id = qa.id
                WHERE qa.user_id = :userId
                  AND qa.course_id = :courseId
                  AND qa.finished_at IS NOT NULL
                GROUP BY aq.question_id
                HAVING BOOL_OR(
                    aq.is_correct = false
                    AND EXISTS (
                        SELECT 1 FROM attempt_answers aa
                        WHERE aa.attempt_question_id = aq.id AND aa.is_selected = true
                    )
                )
                AND NOT BOOL_OR(aq.is_correct = true)
            ) m
            JOIN questions q ON q.id = m.question_id
            WHERE q.course_id = :courseId AND q.is_active = true
            """;

    @Query(value = "SELECT COUNT(*) FILTER (WHERE q.exam_type = 'EXAM') AS \"examCount\", "
            + "COUNT(*) FILTER (WHERE q.exam_type = 'MIDTERM') AS \"midtermCount\" "
            + MISTAKES_FROM, nativeQuery = true)
    MistakesCountProjection countMistakesByCourseAndUser(
            @Param("courseId") Long courseId,
            @Param("userId") UUID userId
    );

    @Query(value = "SELECT q.* " + MISTAKES_FROM
            + " AND (CAST(:examType AS varchar) IS NULL OR q.exam_type = CAST(:examType AS varchar)) "
            + "ORDER BY random() LIMIT :limit", nativeQuery = true)
    List<Question> findRandomMistakes(
            @Param("courseId") Long courseId,
            @Param("userId") UUID userId,
            @Param("examType") String examType,
            @Param("limit") int limit
    );
}
