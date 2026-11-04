import axios from 'axios'

// In production, VITE_API_BASE_URL can point to a remote backend (e.g. https://api.example.com)
// If not specified, default to relative '/api' which works with Nginx reverse proxy and Vite dev proxy.
const envBase = import.meta.env.VITE_API_BASE_URL

const getBaseUrl = () => {
  if (envBase !== undefined && envBase !== '') {
    // Strip trailing slash if present
    return envBase.replace(/\/+$/, '')
  }
  return '/api'
}

export const API_BASE_URL = getBaseUrl()

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // 60s timeout for large PDF parsing
})

export default api

