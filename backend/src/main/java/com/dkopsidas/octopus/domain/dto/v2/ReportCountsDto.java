package com.dkopsidas.octopus.domain.dto.v2;

public record ReportCountsDto(
        long openCount,
        long inProgressCount,
        long pendingCount,
        long myClaimedCount,
        long resolvedCount,
        long dismissedCount
) {
}
