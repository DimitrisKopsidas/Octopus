package com.dkopsidas.octopus.domain.dto;

public record LeaderboardRowDto(
        String name,
        double value,
        String username,
        String role
) {
}
