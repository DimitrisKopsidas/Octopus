// Admin control panel endpoints: audit logs, crash logs, invite codes, and user management.
import { http, unwrap } from './client'

export const auditApi = {
  getLogs: (params) => unwrap(http.get('/audit-logs', { params })),
  createLog: (payload) => unwrap(http.post('/logs/audit', payload)),
}

export const crashApi = {
  getLogs: (params) => unwrap(http.get('/crash-logs', { params })),
  getStats: () => unwrap(http.get('/crash-logs/stats')),
  createLog: (payload) => unwrap(http.post('/logs/crash', payload)),
  markAsResolved: (id, resolved) => unwrap(http.patch(`/crash-logs/${id}/resolve`, { resolved })),
}

export const inviteCodesApi = {
  getCodes: (params) => unwrap(http.get('/invite-codes', { params })),
  generateCode: (payload) => unwrap(http.post('/invite-codes', payload)),
  deleteCode: (id) => unwrap(http.delete(`/invite-codes/${id}`)),
}

export const usersApi = {
  getUsers: (params) => unwrap(http.get('/users', { params })),
  countActive: () => unwrap(http.get('/users/count/active')),
  updateRole: (userId, role) => unwrap(http.patch(`/users/${userId}/role`, { role })),
  toggleStatus: (userId, active) => unwrap(http.patch(`/users/${userId}/status`, { active })),
}
