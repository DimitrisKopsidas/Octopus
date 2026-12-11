// Public profiles, community directory, summary & activity feed (/api/v1/community).
import { http, unwrap } from './client'

export const communityApi = {
  getProfile: (username) => unwrap(http.get(`/community/users/${encodeURIComponent(username)}`)),
  search: (params) => unwrap(http.get('/community', { params })),
  summary: () => unwrap(http.get('/community/summary')),
  activity: (params) => unwrap(http.get('/community/activity', { params })),
}
