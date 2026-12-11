// Quiz attempts, server-side grading, history & counts (/api/v2/attempts).
import { httpV2, unwrap } from './client'

export const attemptsApi = {
  startQuiz: (quizId, payload = {}) =>
    unwrap(httpV2.post(`/quizzes/${quizId}/attempts`, payload)),
  startCustom: (courseId, payload) =>
    unwrap(httpV2.post(`/courses/${courseId}/attempts`, payload)),
  getMistakesCount: (courseId) =>
    unwrap(httpV2.get(`/courses/${courseId}/mistakes/count`)),
  startMistakes: (courseId, payload = {}) =>
    unwrap(httpV2.post(`/courses/${courseId}/attempts/mistakes`, payload)),
  submit: (attemptId, answers) =>
    unwrap(httpV2.post(`/attempts/${attemptId}/submit`, { answers })),
  listMine: (params) => unwrap(httpV2.get('/attempts', { params })),
  getMine: (attemptId) => unwrap(httpV2.get(`/attempts/${attemptId}`)),
  count: () => unwrap(httpV2.get('/attempts/count')),
  countByCourse: (courseId) => unwrap(httpV2.get(`/courses/${courseId}/attempts/count`)),
}
