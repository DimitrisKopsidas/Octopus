package com.dkopsidas.octopus.repository;

import com.dkopsidas.octopus.domain.entity.QuizAttempt;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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
}
