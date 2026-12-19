// Question reports API (/api/v2/questions/{id}/reports & /api/v2/reports).
import { httpV2, unwrap } from './client'

export const reportsApi = {
  create: (questionId, payload) =>
    unwrap(httpV2.post(`/questions/${questionId}/reports`, payload)),
  list: (params) => unwrap(httpV2.get('/reports', { params })),
  count: () => unwrap(httpV2.get('/reports/count')),
  listMine: (params) => unwrap(httpV2.get('/reports/mine', { params })),
  myUnreadCount: () => unwrap(httpV2.get('/reports/mine/unread-count')),
  markMineSeen: () => unwrap(httpV2.post('/reports/mine/seen')),
  listPublicResolved: (params) => unwrap(httpV2.get('/reports/resolved', { params })),
  courseUpdates: (courseId) => unwrap(httpV2.get(`/reports/courses/${courseId}/updates`)),
  markCourseUpdatesSeen: (courseId) => unwrap(httpV2.post(`/reports/courses/${courseId}/updates/seen`)),
  claim: (reportId) => unwrap(httpV2.post(`/reports/${reportId}/claim`)),
  release: (reportId) => unwrap(httpV2.post(`/reports/${reportId}/release`)),
  resolve: (reportId, payload) => unwrap(httpV2.patch(`/reports/${reportId}`, payload)),
}
