package com.dkopsidas.octopus.service.v2;

import com.dkopsidas.octopus.domain.dto.v2.AttemptDetailDto;
import com.dkopsidas.octopus.domain.dto.v2.AttemptStartResponseDto;
import com.dkopsidas.octopus.domain.dto.v2.AttemptSummaryDto;
import com.dkopsidas.octopus.domain.dto.v2.MistakesCountDto;
import com.dkopsidas.octopus.domain.dto.v2.StartCustomAttemptRequestDto;
import com.dkopsidas.octopus.domain.dto.v2.StartMistakesAttemptRequestDto;
import com.dkopsidas.octopus.domain.dto.v2.SubmitAttemptRequestDto;
import com.dkopsidas.octopus.domain.entity.ExamType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.Instant;
import java.util.UUID;

public interface QuizAttemptService {

    AttemptStartResponseDto startQuizAttempt(UUID quizId, Integer timerMinutes, UUID userId);

    AttemptStartResponseDto startCustomAttempt(Long courseId, StartCustomAttemptRequestDto dto, UUID userId);

    MistakesCountDto getMistakesCount(Long courseId, UUID userId);

    AttemptStartResponseDto startMistakesAttempt(Long courseId, StartMistakesAttemptRequestDto dto, UUID userId);

    AttemptDetailDto submit(UUID attemptId, SubmitAttemptRequestDto dto, UUID userId);

    Page<AttemptSummaryDto> listUserAttempts(
            UUID userId,
            Long courseId,
            ExamType examType,
            Boolean custom,
            Boolean mistakes,
            Instant from,
            Instant to,
            Pageable pageable
    );

    AttemptDetailDto getUserAttempt(UUID attemptId, UUID userId);

    /** Quizzes taken site-wide: old bundles + finished attempts. */
    long countAttempts();

    long countCourseAttempts(Long courseId);
}
