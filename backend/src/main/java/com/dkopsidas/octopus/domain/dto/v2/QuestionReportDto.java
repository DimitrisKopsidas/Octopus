package com.dkopsidas.octopus.domain.dto.v2;

import com.dkopsidas.octopus.domain.dto.QuestionResponseDto;
import com.dkopsidas.octopus.domain.entity.ReportReason;
import com.dkopsidas.octopus.domain.entity.ReportStatus;
import com.dkopsidas.octopus.domain.entity.UserRole;

import java.time.Instant;
import java.util.UUID;

public record QuestionReportDto(
        UUID id,
        ReportStatus status,
        ReportReason reason,
        String comment,
        Instant created,
        Long courseId,
        String courseName,
        UUID attemptId,
        QuestionResponseDto question,
        long otherOpenCount,
        String reporterUsername,
        String reporterPublicName,
        UserRole reporterRole,
        String claimedByUsername,
        String claimedByPublicName,
        UserRole claimedByRole,
        Instant claimedAt,
        String resolvedByUsername,
        String resolvedByPublicName,
        UserRole resolvedByRole,
        Instant resolvedAt,
        String resolutionNote
) {
}
