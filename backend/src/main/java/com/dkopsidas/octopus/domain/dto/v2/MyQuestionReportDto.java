package com.dkopsidas.octopus.domain.dto.v2;

import com.dkopsidas.octopus.domain.entity.ReportReason;
import com.dkopsidas.octopus.domain.entity.ReportStatus;
import com.dkopsidas.octopus.domain.entity.UserRole;

import java.time.Instant;
import java.util.UUID;

public record MyQuestionReportDto(
        UUID id,
        ReportStatus status,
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
