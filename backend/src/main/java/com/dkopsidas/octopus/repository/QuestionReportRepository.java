package com.dkopsidas.octopus.repository;

import com.dkopsidas.octopus.domain.entity.QuestionReport;
import com.dkopsidas.octopus.domain.entity.ReportStatus;
import com.dkopsidas.octopus.domain.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface QuestionReportRepository extends JpaRepository<QuestionReport, UUID>, JpaSpecificationExecutor<QuestionReport> {

    @Override
    @EntityGraph(attributePaths = {"question", "question.course", "question.createdBy", "reporter", "claimedBy", "resolvedBy"})
    Page<QuestionReport> findAll(Specification<QuestionReport> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"question", "question.course", "question.createdBy", "reporter", "claimedBy", "resolvedBy"})
    Optional<QuestionReport> findWithDetailsById(UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM QuestionReport r WHERE r.id = :id")
    Optional<QuestionReport> findForUpdateById(@Param("id") UUID id);

    boolean existsByReporterIdAndQuestionIdAndStatusIn(
            UUID reporterId,
            Long questionId,
            Collection<ReportStatus> statuses
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE QuestionReport r
            SET r.status = com.dkopsidas.octopus.domain.entity.ReportStatus.IN_PROGRESS,
                r.claimedBy = :helper,
                r.claimedAt = :now
            WHERE r.id = :id AND r.status = com.dkopsidas.octopus.domain.entity.ReportStatus.OPEN
            """)
    int claimIfOpen(@Param("id") UUID id, @Param("helper") User helper, @Param("now") Instant now);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT r FROM QuestionReport r
            WHERE r.question.id = :questionId
              AND r.status IN :statuses
              AND r.id <> :excludeId
            ORDER BY r.id ASC
            """)
    List<QuestionReport> findActiveSiblingsForUpdate(
            @Param("questionId") Long questionId,
            @Param("statuses") Collection<ReportStatus> statuses,
            @Param("excludeId") UUID excludeId
    );

    interface CountsProjection {
        Long getOpenCount();
        Long getInProgressCount();
        Long getMyClaimedCount();
        Long getResolvedCount();
        Long getDismissedCount();
    }

    @Query(value = """
            SELECT
                COUNT(*) FILTER (WHERE status = 'OPEN') AS "openCount",
                COUNT(*) FILTER (WHERE status = 'IN_PROGRESS') AS "inProgressCount",
                COUNT(*) FILTER (WHERE status = 'IN_PROGRESS' AND claimed_by = :userId) AS "myClaimedCount",
                COUNT(*) FILTER (WHERE status = 'RESOLVED') AS "resolvedCount",
                COUNT(*) FILTER (WHERE status = 'DISMISSED') AS "dismissedCount"
            FROM question_reports
            """, nativeQuery = true)
    CountsProjection countSummary(@Param("userId") UUID userId);

    interface ActiveQuestionCount {
        Long getQuestionId();
        Long getCnt();
    }

    @Query(value = """
            SELECT question_id AS "questionId", COUNT(*) AS "cnt"
            FROM question_reports
            WHERE question_id IN (:questionIds) AND status IN ('OPEN', 'IN_PROGRESS')
            GROUP BY question_id
            """, nativeQuery = true)
    List<ActiveQuestionCount> countActiveByQuestionIds(@Param("questionIds") Collection<Long> questionIds);

    @EntityGraph(attributePaths = {"question", "question.course", "resolvedBy"})
    Page<QuestionReport> findByReporterId(UUID reporterId, Pageable pageable);

    @EntityGraph(attributePaths = {"question", "question.course", "resolvedBy"})
    Page<QuestionReport> findByReporterIdAndStatus(UUID reporterId, ReportStatus status, Pageable pageable);

    long countByReporterIdAndStatusInAndReporterSeenAtIsNull(
            UUID reporterId,
            Collection<ReportStatus> statuses
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE QuestionReport r
            SET r.reporterSeenAt = :now
            WHERE r.reporter.id = :reporterId
              AND r.status IN :statuses
              AND r.reporterSeenAt IS NULL
            """)
    int markReporterSeen(
            @Param("reporterId") UUID reporterId,
            @Param("statuses") Collection<ReportStatus> statuses,
            @Param("now") Instant now
    );

    @EntityGraph(attributePaths = {"question", "question.course", "resolvedBy"})
    Page<QuestionReport> findByStatus(ReportStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"question", "question.course", "resolvedBy"})
    Page<QuestionReport> findByStatusAndQuestionCourseId(ReportStatus status, Long courseId, Pageable pageable);

    @EntityGraph(attributePaths = {"question", "question.course", "resolvedBy"})
    List<QuestionReport> findByStatusAndQuestionCourseIdAndResolvedAtAfterOrderByResolvedAtDesc(
            ReportStatus status,
            Long courseId,
            Instant since,
            Pageable pageable
    );
}
