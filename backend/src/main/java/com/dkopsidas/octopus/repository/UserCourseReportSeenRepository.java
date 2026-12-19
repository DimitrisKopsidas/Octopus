package com.dkopsidas.octopus.repository;

import com.dkopsidas.octopus.domain.entity.UserCourseReportSeen;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface UserCourseReportSeenRepository extends JpaRepository<UserCourseReportSeen, UserCourseReportSeen.Key> {

    @Query("SELECT s.lastSeenAt FROM UserCourseReportSeen s WHERE s.userId = :userId AND s.courseId = :courseId")
    Optional<Instant> findLastSeenAt(@Param("userId") UUID userId, @Param("courseId") Long courseId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            INSERT INTO user_course_report_seen (user_id, course_id, last_seen_at)
            VALUES (:userId, :courseId, :now)
            ON CONFLICT (user_id, course_id)
            DO UPDATE SET last_seen_at = GREATEST(user_course_report_seen.last_seen_at, EXCLUDED.last_seen_at)
            """, nativeQuery = true)
    int upsertLastSeen(@Param("userId") UUID userId, @Param("courseId") Long courseId, @Param("now") Instant now);
}
