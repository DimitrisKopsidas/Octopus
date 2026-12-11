package com.dkopsidas.octopus.controller.v2;

import com.dkopsidas.octopus.domain.dto.v2.*;
import com.dkopsidas.octopus.domain.entity.ExamType;
import com.dkopsidas.octopus.service.v2.QuizAttemptService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.UUID;

@RequiredArgsConstructor
@RestController
@RequestMapping(path = "/api/v2")
public class QuizAttemptController {

    private final QuizAttemptService attemptService;

    @PostMapping(path = "/quizzes/{quizId}/attempts")
    public ResponseEntity<AttemptStartResponseDto> startQuizAttempt(
            @PathVariable UUID quizId,
            @Valid @RequestBody(required = false) StartQuizAttemptRequestDto dto,
            @AuthenticationPrincipal Jwt jwt
    ) {
        Integer timer = dto == null ? null : dto.timerMinutes();
        return new ResponseEntity<>(attemptService.startQuizAttempt(quizId, timer, userId(jwt)), HttpStatus.CREATED);
    }

    @PostMapping(path = "/courses/{courseId}/attempts")
    public ResponseEntity<AttemptStartResponseDto> startCustomAttempt(
            @PathVariable Long courseId,
            @Valid @RequestBody StartCustomAttemptRequestDto dto,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return new ResponseEntity<>(attemptService.startCustomAttempt(courseId, dto, userId(jwt)), HttpStatus.CREATED);
    }

    @PreAuthorize("isAuthenticated()")
    @GetMapping(path = "/courses/{courseId}/mistakes/count")
    public ResponseEntity<MistakesCountDto> getMistakesCount(
            @PathVariable Long courseId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(attemptService.getMistakesCount(courseId, userId(jwt)));
    }

    @PreAuthorize("isAuthenticated()")
    @PostMapping(path = "/courses/{courseId}/attempts/mistakes")
    public ResponseEntity<AttemptStartResponseDto> startMistakesAttempt(
            @PathVariable Long courseId,
            @Valid @RequestBody(required = false) StartMistakesAttemptRequestDto dto,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return new ResponseEntity<>(attemptService.startMistakesAttempt(courseId, dto, userId(jwt)), HttpStatus.CREATED);
    }

    @PostMapping(path = "/attempts/{attemptId}/submit")
    public ResponseEntity<AttemptDetailDto> submit(
            @PathVariable UUID attemptId,
            @Valid @RequestBody SubmitAttemptRequestDto dto,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(attemptService.submit(attemptId, dto, userId(jwt)));
    }

    @GetMapping(path = "/attempts")
    public ResponseEntity<Page<AttemptSummaryDto>> listMyAttempts(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) Long courseId,
            @RequestParam(required = false) ExamType examType,
            @RequestParam(required = false) Boolean custom,
            @RequestParam(required = false) Boolean mistakes,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @PageableDefault(size = 20, sort = "finishedAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(attemptService.listUserAttempts(
                userId(jwt), courseId, examType, custom, mistakes, from, to, pageable
        ));
    }

    @GetMapping(path = "/attempts/count")
    public ResponseEntity<Long> countAttempts() {
        return ResponseEntity.ok(attemptService.countAttempts());
    }

    @GetMapping(path = "/courses/{courseId}/attempts/count")
    public ResponseEntity<Long> countCourseAttempts(@PathVariable Long courseId) {
        return ResponseEntity.ok(attemptService.countCourseAttempts(courseId));
    }

    @GetMapping(path = "/attempts/{attemptId}")
    public ResponseEntity<AttemptDetailDto> getMyAttempt(
            @PathVariable UUID attemptId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(attemptService.getUserAttempt(attemptId, userId(jwt)));
    }

    private static UUID userId(Jwt jwt) {
        return jwt == null ? null : UUID.fromString(jwt.getSubject());
    }
}
