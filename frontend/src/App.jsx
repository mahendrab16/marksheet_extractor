import React, { useEffect, useState } from 'react'
import Upload from './components/Upload'
import StudentsTable from './components/StudentsTable'
import api, { API_BASE_URL } from './api'

export default function App() {
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(false)
  const [backendStatus, setBackendStatus] = useState('checking')

  const fetchStudents = async () => {
    setLoading(true)
    try {
      const res = await api.get('/students')
      setStudents(Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      console.error('Failed to fetch students:', err)
    } finally {
      setLoading(false)
    }
  }

  const checkHealth = async () => {
    try {
      const res = await api.get('/health')
      if (res.data?.status === 'healthy' || res.data?.status === 'ok') {
        setBackendStatus('connected')
      } else {
        setBackendStatus('degraded')
      }
    } catch (err) {
      console.warn('Backend healthcheck failed:', err.message)
      setBackendStatus('disconnected')
    }
  }

  useEffect(() => {
    checkHealth()
    fetchStudents()
  }, [])

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">

        {/* Header Bar */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-gray-200 gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
              Marksheet Extractor
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Automated PDF parsing with OCR fallback, database storage, and Excel export
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-full bg-white border border-gray-200 shadow-sm">
              <span
                className={`h-2.5 w-2.5 rounded-full ${backendStatus === 'connected'
                    ? 'bg-green-500 ring-4 ring-green-100'
                    : backendStatus === 'checking'
                      ? 'bg-yellow-400'
                      : 'bg-red-500 ring-4 ring-red-100'
                  }`}
              ></span>
              <span className="capitalize font-medium text-gray-600">
                API: {backendStatus}
              </span>
            </div>
          </div>
        </header>

        {/* Upload & Extraction Section */}
        <main className="space-y-6">
          <Upload onUploaded={fetchStudents} />

          {/* Students Data Table Section */}
          <StudentsTable
            students={students}
            onRefresh={fetchStudents}
            loading={loading}
          />
        </main>

        {/* Footer */}
        <footer className="text-center text-xs text-gray-400 pt-8 border-t border-gray-200">
          Student Marksheet Extractor &bull; Production Ready
        </footer>
      </div>
    </div>
  )
}
