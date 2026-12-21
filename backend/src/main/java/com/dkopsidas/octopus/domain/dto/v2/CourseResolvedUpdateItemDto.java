package com.dkopsidas.octopus.domain.dto.v2;

import com.dkopsidas.octopus.domain.entity.ReportReason;
import com.dkopsidas.octopus.domain.entity.UserRole;

import java.time.Instant;
import java.util.UUID;

public record CourseResolvedUpdateItemDto(
        UUID id,
        String source,
        String changeType,
        ReportReason reason,
        String comment,
        Instant created,
        Long courseId,
        String courseName,
        Long questionId,
        String questionTitle,
        boolean questionActive,
        String resolvedByUsername,
        String resolvedByPublicName,
        UserRole resolvedByRole,
        Instant resolvedAt,
        String resolutionNote,
        boolean unread
) {
}
