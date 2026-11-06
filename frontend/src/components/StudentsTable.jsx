import React, { useState, useMemo } from 'react'
import api from '../api'

export default function StudentsTable({ students = [], onRefresh, loading = false }) {
  const [exporting, setExporting] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [errorMsg, setErrorMsg] = useState(null)

  const exportExcel = async () => {
    setExporting(true)
    setErrorMsg(null)
    try {
      const res = await api.get('/students/export', { responseType: 'blob' })
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `students_export_${new Date().toISOString().slice(0, 10)}.xlsx`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Export failed:', err)
      let detail = 'Failed to export student records to Excel.'
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text()
          const json = JSON.parse(text)
          if (json.error) detail = json.error
        } catch (_) {}
      } else if (err.response?.data?.error) {
        detail = err.response.data.error
      }
      setErrorMsg(detail)
    } finally {
      setExporting(false)
    }
  }

  // Filter students by search term (safely cast fields to string to avoid type errors)
  const filteredStudents = useMemo(() => {
    if (!searchTerm.trim()) return students
    const term = searchTerm.toLowerCase()
    return students.filter(s => {
      const name = String(s.name || '').toLowerCase()
      const roll = String(s.roll || '').toLowerCase()
      return name.includes(term) || roll.includes(term)
    })
  }, [students, searchTerm])

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-800">Confirmed Students</h2>
            <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
              {students.length} Students
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Persisted marksheet records. You can search, review, and export to Excel.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={loading}
              className="px-3 py-1.5 border border-gray-300 hover:bg-gray-50 text-gray-700 text-sm font-medium rounded-md transition flex items-center gap-1.5"
              title="Refresh student records"
            >
              <svg className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
              </svg>
              <span>Refresh</span>
            </button>
          )}

          <button
            onClick={exportExcel}
            disabled={exporting || students.length === 0}
            className="px-4 py-1.5 bg-green-600 hover:bg-green-700 disabled:bg-green-300 text-white text-sm font-medium rounded-md shadow-sm transition flex items-center gap-1.5"
          >
            {exporting ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                </svg>
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                </svg>
                <span>Export to Excel</span>
              </>
            )}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-3 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-md">
          {errorMsg}
        </div>
      )}

      {students.length > 0 && (
        <div className="mt-4">
          <input
            type="text"
            placeholder="Search by student name or roll number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full sm:w-80 px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      )}

      <div className="mt-4 overflow-x-auto border border-gray-200 rounded-md">
        <table className="min-w-full text-sm divide-y divide-gray-200">
          <thead className="bg-gray-50 text-gray-700 font-medium">
            <tr>
              <th className="py-2.5 px-3 text-left">Roll No.</th>
              <th className="py-2.5 px-3 text-left">Student Name</th>
              <th className="py-2.5 px-3 text-left">Subject</th>
              <th className="py-2.5 px-3 text-left">Marks</th>
              <th className="py-2.5 px-3 text-left">Grade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {filteredStudents.length > 0 ? (
              filteredStudents.map((s) => {
                if (s.marks && s.marks.length > 0) {
                  return s.marks.map((m, mIdx) => (
                    <tr key={`${s.id}-${m.id || mIdx}`} className="hover:bg-gray-50">
                      <td className="py-2 px-3 font-mono text-xs">{s.roll}</td>
                      <td className="py-2 px-3 font-medium text-gray-900">{s.name}</td>
                      <td className="py-2 px-3 text-gray-600">{m.subject || 'General'}</td>
                      <td className="py-2 px-3 text-gray-600">{m.marks !== null && m.marks !== undefined ? m.marks : '-'}</td>
                      <td className="py-2 px-3 text-gray-500 text-xs">{m.grade || '-'}</td>
                    </tr>
                  ))
                }
                return (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td className="py-2 px-3 font-mono text-xs">{s.roll}</td>
                    <td className="py-2 px-3 font-medium text-gray-900">{s.name}</td>
                    <td className="py-2 px-3 text-gray-400 italic">No subjects</td>
                    <td className="py-2 px-3 text-gray-400">-</td>
                    <td className="py-2 px-3 text-gray-400">-</td>
                  </tr>
                )
              })
            ) : (
              <tr>
                <td colSpan="5" className="py-8 text-center text-gray-500">
                  {students.length === 0 ? (
                    <div>
                      <p className="font-medium text-gray-600">No student records yet</p>
                      <p className="text-xs text-gray-400 mt-1">Upload a marksheet PDF above to extract and save student marks.</p>
                    </div>
                  ) : (
                    <p>No students match your search filter "{searchTerm}".</p>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
