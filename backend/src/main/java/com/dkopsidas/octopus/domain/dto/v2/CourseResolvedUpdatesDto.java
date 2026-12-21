package com.dkopsidas.octopus.domain.dto.v2;

import java.time.Instant;
import java.util.List;

public record CourseResolvedUpdatesDto(
        long unseenCount,
        Instant lastSeenAt,
        Instant windowStart,
        List<CourseResolvedUpdateItemDto> items
) {
}
