// Auth & current-user profile endpoints (/api/v1/auth, /api/v1/users/me).
import { http, unwrap, getAccessToken, setAccessToken } from './client'

export const authApi = {
  register: (payload) => unwrap(http.post('/users', payload)),
  login: (payload) => unwrap(http.post('/auth/login', payload)),
  refresh: () => unwrap(http.post('/auth/refresh')),
  me: async () => {
    if (!getAccessToken()) {
      try {
        const refreshRes = await authApi.refresh()
        setAccessToken(refreshRes.accessToken)
        return refreshRes.user
      } catch {
        return null
      }
    }
    return unwrap(http.get('/auth/me'))
  },
  logout: () => unwrap(http.post('/auth/logout')),
  updateMe: (payload) => unwrap(http.patch('/users/me', payload)),
  updatePassword: (payload) => unwrap(http.patch('/users/me/password', payload)),
}
