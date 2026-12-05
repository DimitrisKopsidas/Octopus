// Course catalogue & course settings endpoints (/api/v1/courses).
import { http, unwrap } from './client'

export const coursesApi = {
  list: () => unwrap(http.get('/courses')),
  listWithContent: () => unwrap(http.get('/courses/with-content')),
  countWithContent: () => unwrap(http.get('/courses/count-with-content')),
  update: (id, payload) => unwrap(http.put(`/courses/${id}`, payload)),
}
