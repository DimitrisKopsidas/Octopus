package com.dkopsidas.octopus.domain.dto.v2;

import com.dkopsidas.octopus.domain.entity.ReportReason;
import com.dkopsidas.octopus.domain.entity.ReportStatus;

import java.time.Instant;
import java.util.UUID;

/** Slim student-facing confirmation DTO for POST /api/v2/questions/{id}/reports (never leaks question answers/isCorrect). */
public record CreatedQuestionReportDto(
        UUID id,
        Long questionId,
        ReportStatus status,
        ReportReason reason,
        String comment,
        Instant created
) {
}
