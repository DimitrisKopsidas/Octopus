package com.dkopsidas.octopus.domain.dto.v2;

import com.dkopsidas.octopus.domain.entity.ExamType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/** Start a mistakes-review quiz (examType = null mixes both EXAM and MIDTERM; count = null serves all). */
public record StartMistakesAttemptRequestDto(
        ExamType examType,
        @Min(1) @Max(500)
        Integer count,
        @Min(1) @Max(600)
        Integer timerMinutes
) {
}
