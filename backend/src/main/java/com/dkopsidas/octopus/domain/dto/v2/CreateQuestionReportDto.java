package com.dkopsidas.octopus.domain.dto.v2;

import com.dkopsidas.octopus.domain.entity.ReportReason;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record CreateQuestionReportDto(
        @NotNull
        ReportReason reason,
        @Size(max = 1000)
        String comment,
        UUID attemptId
) {
}
