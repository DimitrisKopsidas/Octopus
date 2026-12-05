// Per-user course progress (watching/favorite & passed) endpoints (/api/v1/course-progress).
import { http, unwrap } from './client'

export const courseProgressApi = {
  getAll: () => unwrap(http.get('/course-progress')),
  getByCourse: (courseId) => unwrap(http.get(`/course-progress/${courseId}`)),
  toggleFavorite: (courseId) => unwrap(http.patch(`/course-progress/${courseId}/favorite`)),
  togglePassed: (courseId) => unwrap(http.patch(`/course-progress/${courseId}/passed`)),
}
