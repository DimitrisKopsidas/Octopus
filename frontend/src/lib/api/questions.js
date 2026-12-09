// Question study list, metadata, CRUD, bulk import & image upload (/api/v1/questions).
import { http, unwrap, UPLOAD_TIMEOUT } from './client'

export const questionsApi = {
  listByCourse: (courseId) => unwrap(http.get(`/questions/${courseId}`)),
  settingsInfo: (courseId, examType) =>
    unwrap(http.get(`/questions/${courseId}/info`, { params: examType ? { examType } : undefined })),
  create: (payload) => unwrap(http.post('/questions', payload)),
  importToCourse: (courseId, payload) =>
    unwrap(http.post(`/questions/${courseId}/import`, payload, { timeout: UPLOAD_TIMEOUT })),
  update: (id, payload) => unwrap(http.put(`/questions/${id}`, payload)),
  uploadImage: (id, file) => {
    const fd = new FormData()
    fd.append('file', file)
    return unwrap(http.post(`/questions/${id}/image`, fd, { timeout: UPLOAD_TIMEOUT }))
  },
  deleteImage: (id) => unwrap(http.delete(`/questions/${id}/image`)),
  remove: (id) => unwrap(http.patch(`/questions/${id}`)),
}
