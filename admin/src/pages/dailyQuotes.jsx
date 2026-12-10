import React, { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import SuccessModal from '../components/SuccessModal'
import { FiPlus, FiEdit3, FiTrash2, FiX, FiCheck } from 'react-icons/fi'
import { HiCalendar } from 'react-icons/hi'
import { SkeletonCards } from '../components/Skeleton'

// English is required; the app falls back to it for empty languages.
const LANGUAGES = [
  { key: 'en', label: 'English', text: 'text', author: 'author', required: true },
  { key: 'ml', label: 'Malayalam', text: 'mlText', author: 'mlAuthor' },
  { key: 'hi', label: 'Hindi', text: 'hinText', author: 'hinAuthor' },
  { key: 'ur', label: 'Urdu', text: 'urText', author: 'urAuthor', rtl: true },
]

const EMPTY_FORM = {
  text: '', mlText: '', hinText: '', urText: '',
  author: '', mlAuthor: '', hinAuthor: '', urAuthor: '',
  date: '',
}

// Local calendar date as YYYY-MM-DD (matches what the app sends).
const localToday = () => {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const formatDay = (day) =>
  new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric'
  })

const inputClass = 'w-full bg-gray-800/60 border border-gray-700/60 text-white placeholder-gray-500 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-purple-500/60 transition-colors'

function DailyQuotes() {
  const [quotes, setQuotes] = useState([])
  const [todayQuoteId, setTodayQuoteId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingQuote, setEditingQuote] = useState(null)
  const [activeLang, setActiveLang] = useState('en')
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [formData, setFormData] = useState(EMPTY_FORM)
  const [modal, setModal] = useState({ isOpen: false, type: 'success', message: '', onConfirm: null })

  const API_BASE = import.meta.env.VITE_API_BASE_URL

  const getAuthHeaders = () => {
    const token = localStorage.getItem('adminToken')
    return { Authorization: token ? `Bearer ${token}` : '' }
  }

  const showModal = (type, message, onConfirm = null) => {
    setModal({ isOpen: true, type, message, onConfirm })
  }

  const closeModal = () => {
    setModal({ isOpen: false, type: 'success', message: '', onConfirm: null })
  }

  const fetchQuotes = async () => {
    setLoading(true)
    try {
      const [listRes, todayRes] = await Promise.all([
        fetch(`${API_BASE}/admin/daily-quotes`, { headers: getAuthHeaders() }),
        fetch(`${API_BASE}/daily-quote?date=${localToday()}`),
      ])
      const listData = await listRes.json()
      if (listData.success) {
        setQuotes(listData.data)
      } else {
        showModal('error', 'Failed to fetch quotes')
      }
      const todayData = await todayRes.json().catch(() => null)
      setTodayQuoteId(todayData?.data?._id || null)
    } catch {
      showModal('error', 'Error fetching quotes')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchQuotes() }, [])

  const openCreateForm = () => {
    setEditingQuote(null)
    setFormData(EMPTY_FORM)
    setActiveLang('en')
    setShowForm(true)
  }

  const openEditForm = (quote) => {
    setEditingQuote(quote)
    const data = { ...EMPTY_FORM }
    for (const field of Object.keys(EMPTY_FORM)) data[field] = quote[field] || ''
    setFormData(data)
    setActiveLang('en')
    setShowForm(true)
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingQuote(null)
    setFormData(EMPTY_FORM)
  }

  const setField = (field, value) => setFormData(prev => ({ ...prev, [field]: value }))

  const request = async (method, path, body) => {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: body ? JSON.stringify(body) : undefined,
    })
    return res.json()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.text.trim()) {
      setActiveLang('en')
      showModal('error', 'English quote text is required')
      return
    }
    try {
      const data = editingQuote
        ? await request('PUT', `/admin/daily-quotes/${editingQuote._id}`, formData)
        : await request('POST', '/admin/daily-quotes', formData)
      if (data.success) {
        showModal('success', editingQuote ? 'Quote updated successfully' : 'Quote created successfully')
        closeForm()
        fetchQuotes()
      } else {
        showModal('error', data.message || 'Operation failed')
      }
    } catch {
      showModal('error', 'Server error')
    }
  }

  const handleToggleActive = async (quote) => {
    try {
      const data = await request('PUT', `/admin/daily-quotes/${quote._id}`, { active: !quote.active })
      if (data.success) fetchQuotes()
      else showModal('error', 'Failed to update quote')
    } catch {
      showModal('error', 'Server error')
    }
  }

  const handleDelete = async (quote) => {
    try {
      const data = await request('DELETE', `/admin/daily-quotes/${quote._id}`)
      if (data.success) {
        setConfirmDeleteId(null)
        fetchQuotes()
      } else {
        showModal('error', 'Failed to delete quote')
      }
    } catch {
      showModal('error', 'Server error')
    }
  }

  const currentLang = LANGUAGES.find(l => l.key === activeLang)

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-900 overflow-x-clip">
      <Sidebar />
      <div className="flex-1 min-w-0 ml-0 md:ml-56 pb-20 md:pb-0 h-screen overflow-y-auto scrollbar-hide">
        <div className="max-w-4xl mx-auto px-4 py-8">

          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-3xl font-bold text-white" style={{ fontFamily: 'Archivo Black' }}>
                Daily Quotes
              </h1>
              <p className="text-gray-400 text-sm mt-1">
                Quote of the day shown at the top of the app's home screen
              </p>
            </div>
            <button
              onClick={openCreateForm}
              className="flex items-center space-x-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-medium transition-colors"
            >
              <FiPlus className="w-4 h-4" />
              <span>New Quote</span>
            </button>
          </div>

          <p className="text-gray-500 text-xs mb-6">
            A quote with a date is shown on that day. On days without one, the app shows a quote
            from the rotation (quotes with no date), changing every day.
          </p>

          {/* Create / Edit Form */}
          {showForm && (
            <div className="bg-gray-900/80 border border-purple-500/30 rounded-2xl p-4 sm:p-6 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-white font-semibold text-lg">
                  {editingQuote ? 'Edit Quote' : 'New Quote'}
                </h2>
                <button onClick={closeForm} className="text-gray-400 hover:text-white transition-colors">
                  <FiX className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Language tabs */}
                <div className="flex flex-wrap gap-2">
                  {LANGUAGES.map(lang => {
                    const filled = formData[lang.text].trim() !== ''
                    return (
                      <button
                        key={lang.key}
                        type="button"
                        onClick={() => setActiveLang(lang.key)}
                        className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          activeLang === lang.key
                            ? 'bg-purple-600 text-white'
                            : 'bg-gray-800/60 text-gray-400 hover:text-gray-200'
                        }`}
                      >
                        <span>{lang.label}{lang.required ? ' *' : ''}</span>
                        {filled && <span className="w-1.5 h-1.5 rounded-full bg-green-400" />}
                      </button>
                    )
                  })}
                </div>

                <div>
                  <label className="block text-gray-300 text-sm font-medium mb-2">
                    Quote ({currentLang.label})
                    {!currentLang.required && (
                      <span className="text-gray-500 font-normal"> (optional, English is shown if empty)</span>
                    )}
                  </label>
                  <textarea
                    key={`${currentLang.key}-text`}
                    dir={currentLang.rtl ? 'rtl' : 'ltr'}
                    value={formData[currentLang.text]}
                    onChange={e => setField(currentLang.text, e.target.value)}
                    placeholder={`Quote in ${currentLang.label}...`}
                    rows={4}
                    className={`${inputClass} resize-none`}
                  />
                </div>

                <div>
                  <label className="block text-gray-300 text-sm font-medium mb-2">
                    Author / Source ({currentLang.label}) <span className="text-gray-500 font-normal">(optional)</span>
                  </label>
                  <input
                    key={`${currentLang.key}-author`}
                    type="text"
                    dir={currentLang.rtl ? 'rtl' : 'ltr'}
                    value={formData[currentLang.author]}
                    onChange={e => setField(currentLang.author, e.target.value)}
                    placeholder="e.g. Prophet Muhammad ﷺ, Quran 2:286"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-gray-300 text-sm font-medium mb-2">
                    Show on date <span className="text-gray-500 font-normal">(leave empty to add to the daily rotation)</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={formData.date}
                      onChange={e => setField('date', e.target.value)}
                      className={`${inputClass} sm:w-auto [color-scheme:dark]`}
                    />
                    {formData.date && (
                      <button
                        type="button"
                        onClick={() => setField('date', '')}
                        className="px-3 py-2 rounded-lg text-xs font-medium bg-gray-800 text-gray-400 hover:bg-gray-700 transition-colors"
                      >
                        Clear date
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="submit"
                    className="flex items-center space-x-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-medium transition-colors"
                  >
                    <FiCheck className="w-4 h-4" />
                    <span>{editingQuote ? 'Update' : 'Create'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={closeForm}
                    className="px-5 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl text-sm font-medium transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Quotes List */}
          {loading ? (
            <SkeletonCards count={4} className="space-y-4" />
          ) : quotes.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <p className="text-lg">No quotes yet.</p>
              <p className="text-sm mt-1">Click "New Quote" to add one.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {quotes.map(quote => (
                <div
                  key={quote._id}
                  className={`bg-gray-900/80 border rounded-2xl p-4 sm:p-5 transition-colors ${
                    quote.active ? 'border-purple-500/20' : 'border-gray-700/30 opacity-60'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        {quote.date ? (
                          <span className="flex items-center space-x-1 text-xs px-2 py-0.5 rounded-full font-medium bg-blue-500/15 text-blue-300">
                            <HiCalendar className="w-3 h-3" />
                            <span>{formatDay(quote.date)}</span>
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-purple-500/15 text-purple-300">
                            Rotation
                          </span>
                        )}
                        {todayQuoteId === quote._id && (
                          <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-yellow-500/15 text-yellow-300">
                            Showing today
                          </span>
                        )}
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          quote.active ? 'bg-green-500/15 text-green-400' : 'bg-gray-700/50 text-gray-500'
                        }`}>
                          {quote.active ? 'Active' : 'Inactive'}
                        </span>
                        {LANGUAGES.filter(l => !l.required && quote[l.text]).map(l => (
                          <span key={l.key} className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 uppercase">
                            {l.key}
                          </span>
                        ))}
                      </div>
                      <p className="text-white text-sm leading-relaxed whitespace-pre-line">
                        “{quote.text}”
                      </p>
                      {quote.author && (
                        <p className="text-purple-400/80 text-xs mt-1">— {quote.author}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => handleToggleActive(quote)}
                        className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          quote.active
                            ? 'bg-green-500/10 text-green-400 hover:bg-red-500/10 hover:text-red-400'
                            : 'bg-gray-800 text-gray-400 hover:bg-green-500/10 hover:text-green-400'
                        }`}
                      >
                        <FiCheck className="w-3.5 h-3.5" />
                        <span>{quote.active ? 'Deactivate' : 'Activate'}</span>
                      </button>
                      <button
                        onClick={() => openEditForm(quote)}
                        className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors"
                      >
                        <FiEdit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      {confirmDeleteId === quote._id ? (
                        <div className="flex items-center space-x-1.5">
                          <span className="text-red-400 text-xs font-medium">Sure?</span>
                          <button
                            onClick={() => handleDelete(quote)}
                            className="flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700 transition-colors"
                          >
                            <FiTrash2 className="w-3.5 h-3.5" />
                            <span>Yes, delete</span>
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-800 text-gray-400 hover:bg-gray-700 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(quote._id)}
                          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <SuccessModal
        isOpen={modal.isOpen}
        type={modal.type}
        message={modal.message}
        onConfirm={modal.onConfirm}
        onClose={closeModal}
      />
    </div>
  )
}

export default DailyQuotes
