import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:5001/api',
  timeout: 12000
})

export function auth(token) {
  return { headers: { Authorization: 'Bearer ' + token } }
}

export function message(error) {
  if (error.response?.status === 401) return error.response.data.message || 'Sign in again.'
  return error.response?.data?.message || 'Could not reach the server. Check that the backend is running.'
}
