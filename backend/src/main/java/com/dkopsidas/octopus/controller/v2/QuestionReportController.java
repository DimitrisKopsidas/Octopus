package com.dkopsidas.octopus.controller.v2;

import com.dkopsidas.octopus.domain.dto.v2.CourseFixesSeenDto;
import com.dkopsidas.octopus.domain.dto.v2.CourseResolvedUpdatesDto;
import com.dkopsidas.octopus.domain.dto.v2.CreateQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.CreatedQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.MyQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.PublicResolvedReportDto;
import com.dkopsidas.octopus.domain.dto.v2.QuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.ReportCountsDto;
import com.dkopsidas.octopus.domain.dto.v2.ResolveQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.UnreadReportCountDto;
import com.dkopsidas.octopus.domain.entity.ReportReason;
import com.dkopsidas.octopus.domain.entity.ReportStatus;
import com.dkopsidas.octopus.service.v2.QuestionReportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;
import java.util.UUID;

@RequiredArgsConstructor
@RestController
@RequestMapping(path = "/api/v2")
public class QuestionReportController {

    private static final Set<String> ALLOWED_SORTS = Set.of("created", "resolvedAt", "claimedAt", "status", "reason");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "created");
    private static final Sort DEFAULT_RESOLVED_SORT = Sort.by(Sort.Direction.DESC, "resolvedAt");

    private final QuestionReportService reportService;

    @PreAuthorize("isAuthenticated()")
    @PostMapping(path = "/questions/{questionId}/reports")
    public ResponseEntity<CreatedQuestionReportDto> createReport(
            @PathVariable Long questionId,
            @Valid @RequestBody CreateQuestionReportDto dto,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return new ResponseEntity<>(reportService.createReport(questionId, dto, userId(jwt)), HttpStatus.CREATED);
    }

    @PreAuthorize("isAuthenticated()")
    @GetMapping(path = "/reports/mine")
    public ResponseEntity<Page<MyQuestionReportDto>> listMyReports(
            @RequestParam(required = false) ReportStatus status,
            @AuthenticationPrincipal Jwt jwt,
            @PageableDefault(size = 15, sort = "created", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(reportService.listMyReports(
                userId(jwt), status, sanitizePageable(pageable, DEFAULT_SORT)));
    }

    @PreAuthorize("isAuthenticated()")
    @GetMapping(path = "/reports/mine/unread-count")
    public ResponseEntity<UnreadReportCountDto> getMyUnreadCount(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(reportService.getMyUnreadCount(userId(jwt)));
    }

    @PreAuthorize("isAuthenticated()")
    @PostMapping(path = "/reports/mine/seen")
    public ResponseEntity<UnreadReportCountDto> markMyReportsSeen(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(reportService.markMyReportsSeen(userId(jwt)));
    }

    @GetMapping(path = "/reports/resolved")
    public ResponseEntity<Page<PublicResolvedReportDto>> listPublicResolvedReports(
            @RequestParam(required = false) Long courseId,
            @PageableDefault(size = 6, sort = "resolvedAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(reportService.listPublicResolvedReports(
                courseId, sanitizePageable(pageable, DEFAULT_RESOLVED_SORT)));
    }

    @GetMapping(path = "/reports/courses/{courseId}/updates")
    public ResponseEntity<CourseResolvedUpdatesDto> getCourseResolvedUpdates(
            @PathVariable Long courseId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID actorId = jwt != null ? userId(jwt) : null;
        return ResponseEntity.ok(reportService.getCourseResolvedUpdates(courseId, actorId));
    }

    @PreAuthorize("isAuthenticated()")
    @PostMapping(path = "/reports/courses/{courseId}/updates/seen")
    public ResponseEntity<CourseFixesSeenDto> markCourseUpdatesSeen(
            @PathVariable Long courseId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(reportService.markCourseUpdatesSeen(courseId, userId(jwt)));
    }

    @PreAuthorize("hasAnyRole('HELPER','ADMIN')")
    @GetMapping(path = "/reports")
    public ResponseEntity<Page<QuestionReportDto>> listReports(
            @RequestParam(required = false) ReportStatus status,
            @RequestParam(required = false) Long courseId,
            @RequestParam(required = false) ReportReason reason,
            @RequestParam(defaultValue = "false") boolean mineOnly,
            @AuthenticationPrincipal Jwt jwt,
            @PageableDefault(size = 20, sort = "created", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(reportService.listReports(
                status, courseId, reason, mineOnly, userId(jwt), sanitizePageable(pageable, DEFAULT_SORT)));
    }

    @PreAuthorize("hasAnyRole('HELPER','ADMIN')")
    @GetMapping(path = "/reports/count")
    public ResponseEntity<ReportCountsDto> getCounts(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(reportService.getCounts(userId(jwt)));
    }

    @PreAuthorize("hasAnyRole('HELPER','ADMIN')")
    @PostMapping(path = "/reports/{reportId}/claim")
    public ResponseEntity<QuestionReportDto> claimReport(
            @PathVariable UUID reportId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(reportService.claimReport(reportId, userId(jwt)));
    }

    @PreAuthorize("hasAnyRole('HELPER','ADMIN')")
    @PostMapping(path = "/reports/{reportId}/release")
    public ResponseEntity<QuestionReportDto> releaseReport(
            @PathVariable UUID reportId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(reportService.releaseReport(reportId, userId(jwt)));
    }

    @PreAuthorize("hasAnyRole('HELPER','ADMIN')")
    @PatchMapping(path = "/reports/{reportId}")
    public ResponseEntity<QuestionReportDto> resolveReport(
            @PathVariable UUID reportId,
            @Valid @RequestBody ResolveQuestionReportDto dto,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(reportService.resolveReport(reportId, dto, userId(jwt)));
    }

    private static Pageable sanitizePageable(Pageable pageable, Sort fallbackSort) {
        List<Sort.Order> safeOrders = pageable.getSort().stream()
                .filter(o -> ALLOWED_SORTS.contains(o.getProperty()))
                .toList();
        Sort sort = safeOrders.isEmpty() ? fallbackSort : Sort.by(safeOrders);
        return PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), sort);
    }

    private static UUID userId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
