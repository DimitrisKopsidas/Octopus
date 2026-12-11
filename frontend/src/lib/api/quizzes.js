// Backend-managed quiz sets endpoints (/api/v2/quizzes).
import { httpV2, unwrap } from './client'

export const quizzesApi = {
  listByCourse: (courseId) => unwrap(httpV2.get(`/courses/${courseId}/quizzes`)),
  get: (quizId) => unwrap(httpV2.get(`/quizzes/${quizId}`)),
  create: (payload) => unwrap(httpV2.post('/quizzes', payload)),
  replace: (quizId, payload) => unwrap(httpV2.put(`/quizzes/${quizId}`, payload)),
  remove: (quizId) => unwrap(httpV2.delete(`/quizzes/${quizId}`)),
  generate: (courseId, examType) =>
    unwrap(httpV2.post(`/courses/${courseId}/quizzes/generate`, null, { params: { examType } })),
}
