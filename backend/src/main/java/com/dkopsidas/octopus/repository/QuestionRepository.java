package com.dkopsidas.octopus.repository;

import com.dkopsidas.octopus.domain.dto.LeaderboardRowDto;
import com.dkopsidas.octopus.domain.entity.Question;
import com.dkopsidas.octopus.domain.entity.ExamType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;


public interface QuestionRepository extends JpaRepository<Question, Long> {

    /**
     * Answers come back with the questions. Every caller maps straight to a DTO
     * that contains them, so leaving them lazy cost one extra query per question
     * — 85 questions meant 86 round trips instead of one.
     */
    @EntityGraph(attributePaths = "answers")
    List<Question> findAllByCourseIdAndIsActiveTrue(Long courseId);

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
}
