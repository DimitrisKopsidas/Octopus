package com.dkopsidas.octopus.domain.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@Entity
@IdClass(UserCourseReportSeen.Key.class)
@Table(name = "user_course_report_seen")
public class UserCourseReportSeen {

    @Id
    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Id
    @Column(name = "course_id", nullable = false, updatable = false)
    private Long courseId;

    @Column(name = "last_seen_at", nullable = false)
    private Instant lastSeenAt;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @EqualsAndHashCode
    public static class Key implements Serializable {
        private UUID userId;
        private Long courseId;
    }
}
