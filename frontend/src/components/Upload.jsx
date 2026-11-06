import React, { useState } from 'react'
import api from '../api'

export default function Upload({ onUploaded }) {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [uploadId, setUploadId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [statusMessage, setStatusMessage] = useState(null)
  const [errorMessage, setErrorMessage] = useState(null)

  const handleFileChange = (e) => {
    const selected = e.target.files[0]
    if (selected && selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf')) {
      setErrorMessage('Please select a valid PDF file.')
      setFile(null)
      return
    }
    setFile(selected || null)
    setErrorMessage(null)
    setStatusMessage(null)
  }

  const submit = async () => {
    if (!file) {
      setErrorMessage('Please select a PDF file first.')
      return
    }

    const form = new FormData()
    form.append('file', file)

    setLoading(true)
    setErrorMessage(null)
    setStatusMessage('Uploading and parsing marksheet...')
    setPreview(null)

    try {
      const res = await api.post('/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })

      const id = res.data.upload_id
      setUploadId(id)

      // Fetch detailed preview
      const p = await api.get(`/uploads/${id}`)
      setPreview(p.data.parsed_preview)
      setStatusMessage(`Parsed successfully: ${res.data.parsed_count || 0} student record(s) extracted. Please review and confirm below.`)
    } catch (err) {
      console.error(err)
      const detail = err.response?.data?.error || err.message || 'Failed to upload and parse PDF.'
      setErrorMessage(detail)
      setStatusMessage(null)
    } finally {
      setLoading(false)
    }
  }

  const confirm = async () => {
    if (!uploadId) return

    setConfirming(true)
    setErrorMessage(null)

    try {
      const res = await api.post(`/uploads/${uploadId}/confirm`)
      setStatusMessage(res.data.message || 'Records successfully saved to the database!')
      setPreview(null)
      setFile(null)
      setUploadId(null)
      if (onUploaded) onUploaded()
    } catch (err) {
      console.error(err)
      const detail = err.response?.data?.error || err.message || 'Failed to save records to database.'
      setErrorMessage(detail)
    } finally {
      setConfirming(false)
    }
  }

  const cancelPreview = () => {
    setPreview(null)
    setUploadId(null)
    setStatusMessage(null)
    setErrorMessage(null)
  }

  const formatSubjects = (subs) => {
    if (Array.isArray(subs)) return subs.filter(Boolean).join(', ') || 'General'
    if (typeof subs === 'string' && subs.trim()) return subs
    return 'General'
  }

  const formatMarks = (mrks) => {
    if (Array.isArray(mrks)) return mrks.filter(m => m !== null && m !== undefined).join(', ') || '-'
    if (mrks !== null && mrks !== undefined) return String(mrks)
    return '-'
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <h2 className="text-xl font-semibold text-gray-800 mb-3">Upload Marksheet PDF</h2>
      <p className="text-sm text-gray-600 mb-4">
        Upload scanned or digital marksheet PDFs. The system extracts tables automatically with OCR fallback.
      </p>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <label className="flex-1 cursor-pointer">
          <input
            type="file"
            accept=".pdf,application/pdf"
            onClick={(e) => { e.target.value = null }}
            onChange={handleFileChange}
            disabled={loading || confirming}
            className="block w-full text-sm text-gray-500
              file:mr-4 file:py-2 file:px-4
              file:rounded-md file:border-0
              file:text-sm file:font-semibold
              file:bg-blue-50 file:text-blue-700
              hover:file:bg-blue-100 cursor-pointer border border-gray-300 rounded-md p-1"
          />
        </label>

        <button
          onClick={submit}
          disabled={!file || loading || confirming}
          className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-medium rounded-md shadow-sm transition flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
              </svg>
              <span>Parsing PDF...</span>
            </>
          ) : (
            'Extract Marks'
          )}
        </button>
      </div>

      {statusMessage && (
        <div className="mt-4 p-3 bg-blue-50 border border-blue-200 text-blue-800 text-sm rounded-md flex items-start gap-2">
          <span className="font-semibold">Info:</span>
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-md flex items-start gap-2">
          <span className="font-semibold">Error:</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {preview && (
        <div className="mt-6 border-t border-gray-100 pt-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-lg font-bold text-gray-800">Preview Extracted Data</h3>
              <p className="text-xs text-gray-500">
                Found {preview.rows ? preview.rows.length : 0} record(s). Please verify before confirming.
              </p>
            </div>
            <button
              onClick={cancelPreview}
              className="text-xs text-gray-500 hover:text-gray-700 underline"
            >
              Discard Preview
            </button>
          </div>

          {preview.errors && preview.errors.length > 0 && (
            <div className="mb-3 p-3 bg-yellow-50 border border-yellow-200 text-yellow-800 text-xs rounded-md">
              <span className="font-semibold">Extraction Warnings:</span>
              <ul className="list-disc list-inside mt-1">
                {preview.errors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="overflow-x-auto max-h-72 border border-gray-200 rounded-md">
            <table className="min-w-full text-sm divide-y divide-gray-200">
              <thead className="bg-gray-50 text-gray-700 font-medium sticky top-0">
                <tr>
                  <th className="py-2 px-3 text-left">Roll No.</th>
                  <th className="py-2 px-3 text-left">Student Name</th>
                  <th className="py-2 px-3 text-left">Subject(s)</th>
                  <th className="py-2 px-3 text-left">Marks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {preview.rows && preview.rows.length > 0 ? (
                  preview.rows.map((r, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="py-2 px-3 font-mono text-xs">{r.roll || '-'}</td>
                      <td className="py-2 px-3 font-medium text-gray-900">{r.name || 'Unknown'}</td>
                      <td className="py-2 px-3 text-gray-600">{formatSubjects(r.subjects)}</td>
                      <td className="py-2 px-3 text-gray-600">{formatMarks(r.marks)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" className="py-4 text-center text-gray-500">
                      No records detected in this document.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-end gap-3">
            <button
              onClick={cancelPreview}
              disabled={confirming}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition"
            >
              Cancel
            </button>
            <button
              onClick={confirm}
              disabled={confirming || !preview.rows || preview.rows.length === 0}
              className="px-5 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:bg-green-300 rounded-md shadow-sm transition flex items-center gap-2"
            >
              {confirming ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                  </svg>
                  <span>Saving to DB...</span>
                </>
              ) : (
                'Confirm & Save to Database'
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
