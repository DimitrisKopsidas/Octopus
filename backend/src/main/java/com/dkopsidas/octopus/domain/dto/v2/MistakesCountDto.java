package com.dkopsidas.octopus.domain.dto.v2;

/** Remaining never-correctly-answered mistake question counts for a course, split by pool and combined. */
public record MistakesCountDto(
        long examCount,
        long midtermCount,
        long totalCount
) {
}
