package com.dkopsidas.octopus.controller.v2;

import com.dkopsidas.octopus.domain.dto.v2.CourseFixesSeenDto;
import com.dkopsidas.octopus.domain.dto.v2.CourseResolvedUpdateItemDto;
import com.dkopsidas.octopus.domain.dto.v2.CourseResolvedUpdatesDto;
import com.dkopsidas.octopus.domain.dto.v2.CreatedQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.MyQuestionReportDto;
import com.dkopsidas.octopus.domain.dto.v2.PublicResolvedReportDto;
import com.dkopsidas.octopus.domain.dto.v2.UnreadReportCountDto;
import com.dkopsidas.octopus.domain.entity.ReportReason;
import com.dkopsidas.octopus.domain.entity.ReportStatus;
import com.dkopsidas.octopus.domain.entity.User;
import com.dkopsidas.octopus.domain.entity.UserRole;
import com.dkopsidas.octopus.security.AccessTokenService;
import com.dkopsidas.octopus.service.v2.QuestionReportService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class QuestionReportControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AccessTokenService accessTokenService;

    @MockitoBean
    private QuestionReportService reportService;

    @Test
    void anonymousUserIsRejectedWith401() throws Exception {
        mockMvc.perform(post("/api/v2/questions/1/reports")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"TYPO\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v2/reports"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v2/reports/mine"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v2/reports/mine/unread-count"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v2/reports/mine/seen"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v2/reports/courses/10/updates/seen"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void courseResolvedUpdatesArePermitAllAndSeenRequiresAuth() throws Exception {
        UUID reportId = UUID.randomUUID();
        Instant now = Instant.now();
        CourseResolvedUpdateItemDto item = new CourseResolvedUpdateItemDto(
                reportId,
                "REPORT",
                null,
                ReportReason.WRONG_ANSWER,
                "Η Β είναι σωστή",
                now.minusSeconds(600),
                10L,
                "Δίκτυα",
                42L,
                "Ερώτηση τεστ;",
                true,
                "helper1",
                "Helper One",
                UserRole.HELPER,
                now,
                "Διορθώθηκε",
                true
        );
        CourseResolvedUpdatesDto dto = new CourseResolvedUpdatesDto(1L, null, now.minusSeconds(86400), java.util.List.of(item));
        when(reportService.getCourseResolvedUpdates(10L, null)).thenReturn(dto);

        mockMvc.perform(get("/api/v2/reports/courses/10/updates"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unseenCount").value(1))
                .andExpect(jsonPath("$.items[0].id").value(reportId.toString()))
                .andExpect(jsonPath("$.items[0].unread").value(true));

        UUID studentId = UUID.randomUUID();
        String studentBearer = bearer(studentId, "student_course", UserRole.STUDENT);
        when(reportService.getCourseResolvedUpdates(10L, studentId)).thenReturn(dto);
        when(reportService.markCourseUpdatesSeen(10L, studentId)).thenReturn(new CourseFixesSeenDto(now));

        mockMvc.perform(get("/api/v2/reports/courses/10/updates")
                        .header(HttpHeaders.AUTHORIZATION, studentBearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unseenCount").value(1));

        mockMvc.perform(post("/api/v2/reports/courses/10/updates/seen")
                        .header(HttpHeaders.AUTHORIZATION, studentBearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lastSeenAt").exists());
    }

    @Test
    void publicResolvedReportsArePermitAllAndNeverLeakReporter() throws Exception {
        UUID reportId = UUID.randomUUID();
        PublicResolvedReportDto row = new PublicResolvedReportDto(
                reportId,
                ReportReason.WRONG_ANSWER,
                "Η σωστή είναι η Β",
                Instant.now(),
                10L,
                "Δίκτυα",
                42L,
                "Ποιο πρωτόκολλο;",
                true,
                "helper1",
                "Helper One",
                UserRole.HELPER,
                Instant.now(),
                "Διορθώθηκε η σωστή επιλογή"
        );
        when(reportService.listPublicResolvedReports(eq(10L), any(Pageable.class)))
                .thenReturn(new PageImpl<>(java.util.List.of(row)));

        mockMvc.perform(get("/api/v2/reports/resolved?courseId=10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(reportId.toString()))
                .andExpect(jsonPath("$.content[0].resolutionNote").value("Διορθώθηκε η σωστή επιλογή"))
                .andExpect(jsonPath("$.content[0].reporterUsername").doesNotExist())
                .andExpect(jsonPath("$.content[0].answers").doesNotExist());
    }

    @Test
    void studentCanReadOwnReportsUnreadCountAndMarkSeen() throws Exception {
        UUID studentId = UUID.randomUUID();
        UUID reportId = UUID.randomUUID();
        String studentBearer = bearer(studentId, "student_mine", UserRole.STUDENT);

        MyQuestionReportDto row = new MyQuestionReportDto(
                reportId,
                ReportStatus.RESOLVED,
                ReportReason.TYPO,
                "Τυπογραφικό",
                Instant.now(),
                5L,
                "Βάσεις",
                12L,
                "Τι είναι το ACID;",
                true,
                "helper1",
                "Helper One",
                UserRole.HELPER,
                Instant.now(),
                "Διορθώθηκε",
                true
        );
        when(reportService.listMyReports(eq(studentId), eq(ReportStatus.RESOLVED), any(Pageable.class)))
                .thenReturn(new PageImpl<>(java.util.List.of(row)));
        when(reportService.getMyUnreadCount(studentId)).thenReturn(new UnreadReportCountDto(3L));
        when(reportService.markMyReportsSeen(studentId)).thenReturn(new UnreadReportCountDto(0L));

        mockMvc.perform(get("/api/v2/reports/mine?status=RESOLVED")
                        .header(HttpHeaders.AUTHORIZATION, studentBearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].unread").value(true))
                .andExpect(jsonPath("$.content[0].resolutionNote").value("Διορθώθηκε"));

        mockMvc.perform(get("/api/v2/reports/mine/unread-count")
                        .header(HttpHeaders.AUTHORIZATION, studentBearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(3));

        mockMvc.perform(post("/api/v2/reports/mine/seen")
                        .header(HttpHeaders.AUTHORIZATION, studentBearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));
    }

    @Test
    void studentCannotListReportsButCanCreateSlimReportWithoutAnswerLeak() throws Exception {
        UUID studentId = UUID.randomUUID();
        UUID reportId = UUID.randomUUID();
        String studentBearer = bearer(studentId, "student_mvc", UserRole.STUDENT);

        mockMvc.perform(get("/api/v2/reports")
                        .header(HttpHeaders.AUTHORIZATION, studentBearer))
                .andExpect(status().isForbidden());

        when(reportService.createReport(eq(42L), any(), eq(studentId)))
                .thenReturn(new CreatedQuestionReportDto(
                        reportId, 42L, ReportStatus.OPEN, ReportReason.WRONG_ANSWER, "bad option", Instant.now()));

        mockMvc.perform(post("/api/v2/questions/42/reports")
                        .header(HttpHeaders.AUTHORIZATION, studentBearer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"WRONG_ANSWER\",\"comment\":\"bad option\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(reportId.toString()))
                .andExpect(jsonPath("$.questionId").value(42))
                .andExpect(jsonPath("$.question").doesNotExist())
                .andExpect(jsonPath("$.otherOpenCount").doesNotExist());
    }

    @Test
    void createReportRejectsInvalidPayloadWith400() throws Exception {
        UUID studentId = UUID.randomUUID();
        String studentBearer = bearer(studentId, "student_val", UserRole.STUDENT);
        String tooLong = "x".repeat(1001);

        mockMvc.perform(post("/api/v2/questions/42/reports")
                        .header(HttpHeaders.AUTHORIZATION, studentBearer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"comment\":\"missing reason\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v2/questions/42/reports")
                        .header(HttpHeaders.AUTHORIZATION, studentBearer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"TYPO\",\"comment\":\"" + tooLong + "\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void listReportsSanitizesUnknownSortProperty() throws Exception {
        UUID helperId = UUID.randomUUID();
        String helperBearer = bearer(helperId, "helper_mvc", UserRole.HELPER);
        when(reportService.listReports(any(), any(), any(), eq(false), eq(helperId), any(Pageable.class)))
                .thenReturn(Page.empty());

        mockMvc.perform(get("/api/v2/reports?sort=nonExistentField,asc")
                        .header(HttpHeaders.AUTHORIZATION, helperBearer))
                .andExpect(status().isOk());

        verify(reportService).listReports(
                any(), any(), any(), eq(false), eq(helperId),
                argThat(p -> p.getSort().getOrderFor("created") != null
                        && p.getSort().getOrderFor("nonExistentField") == null)
        );
    }

    private String bearer(UUID id, String username, UserRole role) {
        User u = new User();
        u.setId(id);
        u.setUsername(username);
        u.setRole(role);
        u.setActive(true);
        return "Bearer " + accessTokenService.issueFor(u).value();
    }
}
