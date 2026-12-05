// Shared Axios instances (/api/v1 & /api/v2), in-memory access token, 401 refresh queue, and error helpers.
import axios from 'axios'

const DEFAULT_TIMEOUT = 8000 // 8s
export const UPLOAD_TIMEOUT = 60000 // 60s

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1'
const API_V2_BASE = API_BASE.replace(/\/v1\/?$/, '/v2')

export const http = axios.create({
  baseURL: API_BASE,
  timeout: DEFAULT_TIMEOUT,
  withCredentials: true,
})

export const httpV2 = axios.create({
  baseURL: API_V2_BASE,
  timeout: DEFAULT_TIMEOUT,
  withCredentials: true,
})

export const unwrap = (promise) => promise.then((res) => res.data)

let memoryAccessToken = null

export function setAccessToken(token) {
  memoryAccessToken = token
}

export function getAccessToken() {
  return memoryAccessToken
}

function setAuthorizationHeader(config, token) {
  if (!config || !config.headers) return
  if (typeof config.headers.set === 'function') {
    config.headers.set('Authorization', `Bearer ${token}`)
  } else {
    config.headers.Authorization = `Bearer ${token}`
  }
}

export function resolveImageUrl(url) {
  if (!url) return url
  if (/^(https?:)?\/\//i.test(url) || /^(data|blob):/i.test(url)) return url
  const origin = API_BASE.replace(/\/api\/v1\/?$/, '')
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`
}

export function extractErrorMessage(err, fallback = 'Σφάλμα.') {
  const data = err?.response?.data
  if (data) {
    if (typeof data === 'string' && data.length > 0) return data
    if (data.message) return data.message
    if (data.error) return data.error
  }
  return err?.message || fallback
}

// Single-flight 401 refresh queue shared across both v1 and v2 axios instances.
let isRefreshing = false
let failedQueue = []

function processQueue(error, token = null) {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error)
    else prom.resolve(token)
  })
  failedQueue = []
}

function attachInterceptors(instance) {
  instance.interceptors.request.use((config) => {
    if (
      memoryAccessToken &&
      !config.url?.includes('/auth/login') &&
      !config.url?.includes('/auth/refresh')
    ) {
      setAuthorizationHeader(config, memoryAccessToken)
    }
    return config
  })

  instance.interceptors.response.use(
    (res) => res,
    async (error) => {
      const originalRequest = error.config

      if (
        error.response?.status === 401 &&
        originalRequest &&
        !originalRequest._retry &&
        !originalRequest.url?.includes('/auth/login') &&
        !originalRequest.url?.includes('/auth/refresh')
      ) {
        if (isRefreshing) {
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject })
          })
            .then((token) => {
              setAuthorizationHeader(originalRequest, token)
              return instance(originalRequest)
            })
            .catch((err) => Promise.reject(err))
        }

        originalRequest._retry = true
        isRefreshing = true

        try {
          const refreshData = await unwrap(http.post('/auth/refresh'))
          setAccessToken(refreshData.accessToken)
          processQueue(null, refreshData.accessToken)
          setAuthorizationHeader(originalRequest, refreshData.accessToken)
          return instance(originalRequest)
        } catch (refreshErr) {
          processQueue(refreshErr, null)
          setAccessToken(null)
          return Promise.reject(refreshErr)
        } finally {
          isRefreshing = false
        }
      }

      if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message || '')) {
        error.message = 'Το αίτημα άργησε πολύ.'
      } else if (!error.response) {
        error.message = 'Πρόβλημα σύνδεσης με τον server.'
      } else if (error.response.status === 413) {
        error.response.data = { message: 'Η εικόνα είναι πολύ μεγάλη (μέγιστο 1MB).' }
      }
      return Promise.reject(error)
    }
  )
}

attachInterceptors(http)
attachInterceptors(httpV2)
