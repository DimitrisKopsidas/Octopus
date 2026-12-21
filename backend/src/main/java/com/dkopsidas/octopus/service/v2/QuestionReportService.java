package com.dkopsidas.octopus.service.v2;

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
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

public interface QuestionReportService {

    CreatedQuestionReportDto createReport(Long questionId, CreateQuestionReportDto dto, UUID reporterId);

    Page<QuestionReportDto> listReports(
            ReportStatus status,
            Long courseId,
            ReportReason reason,
            boolean mineOnly,
            UUID actorId,
            Pageable pageable
    );

    Page<MyQuestionReportDto> listMyReports(UUID reporterId, ReportStatus status, Pageable pageable);

    UnreadReportCountDto getMyUnreadCount(UUID reporterId);

    UnreadReportCountDto markMyReportsSeen(UUID reporterId);

    Page<PublicResolvedReportDto> listPublicResolvedReports(Long courseId, Pageable pageable);

    CourseResolvedUpdatesDto getCourseResolvedUpdates(Long courseId, UUID actorId);

    CourseFixesSeenDto markCourseUpdatesSeen(Long courseId, UUID actorId);

    ReportCountsDto getCounts(UUID actorId);

    QuestionReportDto claimReport(UUID reportId, UUID helperId);

    QuestionReportDto releaseReport(UUID reportId, UUID actorId);

    QuestionReportDto resolveReport(UUID reportId, ResolveQuestionReportDto dto, UUID actorId);
}
