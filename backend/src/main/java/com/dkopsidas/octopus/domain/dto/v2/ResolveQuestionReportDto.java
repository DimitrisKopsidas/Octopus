package com.dkopsidas.octopus.domain.dto.v2;

import com.dkopsidas.octopus.domain.entity.ReportStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ResolveQuestionReportDto(
        @NotNull
        ReportStatus status,
        @Size(max = 1000)
        String resolutionNote,
        boolean resolveAllForQuestion
) {
}
