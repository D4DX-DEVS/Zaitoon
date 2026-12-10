import React, { useState, useEffect, useMemo } from 'react'
import Sidebar from '../components/Sidebar'
import SuccessModal from '../components/SuccessModal'
import { FiPlus, FiEdit3, FiTrash2, FiX, FiCheck } from 'react-icons/fi'
import { SkeletonCards } from '../components/Skeleton'

// English title is required; each language can have its own narration and
// the app plays the reader's language, else English, else any language.
const LANGUAGES = [
  { key: 'en', label: 'English', title: 'title', audio: 'audio', required: true },
  { key: 'ml', label: 'Malayalam', title: 'mlTitle', audio: 'mlAudio' },
  { key: 'hi', label: 'Hindi', title: 'hinTitle', audio: 'hinAudio' },
  { key: 'ur', label: 'Urdu', title: 'urTitle', audio: 'urAudio', rtl: true },
]

const AUDIO_ACCEPT = '.mp3,.m4a,.aac,.wav'
const EMPTY_FORM = { title: '', mlTitle: '', hinTitle: '', urTitle: '' }
const EMPTY_FILES = { coverImage: null, audio: null, mlAudio: null, hinAudio: null, urAudio: null }

const inputClass = 'w-full bg-gray-800/60 border border-gray-700/60 text-white placeholder-gray-500 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-purple-500/60 transition-colors'
const fileClass = 'block w-full text-sm text-gray-400 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-purple-600/20 file:text-purple-300 hover:file:bg-purple-600/30'

const formatDay = (value) =>
  new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

function AudioStories() {
  const [stories, setStories] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingStory, setEditingStory] = useState(null)
  const [activeLang, setActiveLang] = useState('en')
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [formData, setFormData] = useState(EMPTY_FORM)
  const [files, setFiles] = useState(EMPTY_FILES)
  // Audio fields of the story being edited that the admin removed
  const [removedAudio, setRemovedAudio] = useState([])
  // Bumped to reset the audio file input after "Clear"
  const [audioInputVersion, setAudioInputVersion] = useState(0)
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

  const fetchStories = async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/admin/audio-stories`, { headers: getAuthHeaders() })
      const data = await res.json()
      if (data.success) setStories(data.data)
      else showModal('error', 'Failed to fetch audio stories')
    } catch {
      showModal('error', 'Error fetching audio stories')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchStories() }, [])

  const coverPreview = useMemo(
    () => (files.coverImage ? URL.createObjectURL(files.coverImage) : editingStory?.coverImage || ''),
    [files.coverImage, editingStory]
  )
  useEffect(() => () => {
    if (coverPreview.startsWith('blob:')) URL.revokeObjectURL(coverPreview)
  }, [coverPreview])

  const resetForm = (story) => {
    setEditingStory(story)
    const data = { ...EMPTY_FORM }
    if (story) for (const field of Object.keys(EMPTY_FORM)) data[field] = story[field] || ''
    setFormData(data)
    setFiles(EMPTY_FILES)
    setRemovedAudio([])
    setActiveLang('en')
  }

  const openCreateForm = () => { resetForm(null); setShowForm(true) }
  const openEditForm = (story) => { resetForm(story); setShowForm(true) }
  const closeForm = () => { setShowForm(false); resetForm(null) }

  const setField = (field, value) => setFormData(prev => ({ ...prev, [field]: value }))
  const setFile = (field, file) => {
    setFiles(prev => ({ ...prev, [field]: file || null }))
    if (file) setRemovedAudio(prev => prev.filter(f => f !== field))
  }

  // The narration a language will have after saving: a new file, the
  // story's current file, or none.
  const savedAudioUrl = (field) =>
    editingStory && !removedAudio.includes(field) ? editingStory[field] || '' : ''
  const hasAudio = (field) => Boolean(files[field] || savedAudioUrl(field))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.title.trim()) {
      setActiveLang('en')
      return showModal('error', 'English title is required')
    }
    if (!files.coverImage && !editingStory) {
      return showModal('error', 'Cover image is required')
    }
    if (!LANGUAGES.some(l => hasAudio(l.audio))) {
      return showModal('error', 'Add the story audio in at least one language')
    }

    const body = new FormData()
    for (const [field, value] of Object.entries(formData)) body.append(field, value)
    for (const [field, file] of Object.entries(files)) if (file) body.append(field, file)
    // An empty audio field tells the API to remove that narration
    for (const field of removedAudio) if (!files[field]) body.append(field, '')

    setSaving(true)
    try {
      const res = await fetch(
        `${API_BASE}/admin/audio-stories${editingStory ? `/${editingStory._id}` : ''}`,
        { method: editingStory ? 'PUT' : 'POST', headers: getAuthHeaders(), body }
      )
      const data = await res.json()
      if (data.success) {
        showModal('success', editingStory ? 'Audio story updated' : 'Audio story added')
        closeForm()
        fetchStories()
      } else {
        showModal('error', data.message || 'Operation failed')
      }
    } catch {
      showModal('error', 'Server error')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (story) => {
    try {
      const res = await fetch(`${API_BASE}/admin/audio-stories/${story._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ active: !story.active }),
      })
      const data = await res.json()
      if (data.success) fetchStories()
      else showModal('error', data.message || 'Failed to update audio story')
    } catch {
      showModal('error', 'Server error')
    }
  }

  const handleDelete = async (story) => {
    try {
      const res = await fetch(`${API_BASE}/admin/audio-stories/${story._id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })
      const data = await res.json()
      if (data.success) {
        setConfirmDeleteId(null)
        fetchStories()
      } else {
        showModal('error', 'Failed to delete audio story')
      }
    } catch {
      showModal('error', 'Server error')
    }
  }

  const currentLang = LANGUAGES.find(l => l.key === activeLang)
  const currentAudioUrl = savedAudioUrl(currentLang.audio)
  const currentFile = files[currentLang.audio]

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-900 overflow-x-clip">
      <Sidebar />
      <div className="flex-1 min-w-0 ml-0 md:ml-56 pb-20 md:pb-0 h-screen overflow-y-auto scrollbar-hide">
        <div className="max-w-4xl mx-auto px-4 py-8">

          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-3xl font-bold text-white" style={{ fontFamily: 'Archivo Black' }}>
                Audio Stories
              </h1>
              <p className="text-gray-400 text-sm mt-1">
                Stories kids listen to, shown in the Audio Stories section of the app's home screen
              </p>
            </div>
            <button
              onClick={openCreateForm}
              className="flex items-center space-x-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-medium transition-colors"
            >
              <FiPlus className="w-4 h-4" />
              <span>New Audio Story</span>
            </button>
          </div>

          <p className="text-gray-500 text-xs mb-6">
            Add the narration in one or more languages. The app plays the reader's language, or
            English when there is none, or any language the story has.
          </p>

          {/* Create / Edit Form */}
          {showForm && (
            <div className="bg-gray-900/80 border border-purple-500/30 rounded-2xl p-4 sm:p-6 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-white font-semibold text-lg">
                  {editingStory ? 'Edit Audio Story' : 'New Audio Story'}
                </h2>
                <button onClick={closeForm} className="text-gray-400 hover:text-white transition-colors">
                  <FiX className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Cover */}
                <div>
                  <label className="block text-gray-300 text-sm font-medium mb-2">
                    Cover image{!editingStory && ' *'}
                  </label>
                  <div className="flex flex-wrap items-center gap-4">
                    {coverPreview && (
                      <img src={coverPreview} alt="" className="w-24 h-24 rounded-xl object-cover border border-gray-700/60" />
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={e => setFile('coverImage', e.target.files[0])}
                      className={`${fileClass} flex-1 min-w-[200px]`}
                    />
                  </div>
                </div>

                {/* Language tabs */}
                <div className="flex flex-wrap gap-2">
                  {LANGUAGES.map(lang => (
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
                      {hasAudio(lang.audio) && <span className="w-1.5 h-1.5 rounded-full bg-green-400" />}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-gray-300 text-sm font-medium mb-2">
                    Title ({currentLang.label})
                    {!currentLang.required && (
                      <span className="text-gray-500 font-normal"> (optional, English is shown if empty)</span>
                    )}
                  </label>
                  <input
                    key={`${currentLang.key}-title`}
                    type="text"
                    dir={currentLang.rtl ? 'rtl' : 'ltr'}
                    value={formData[currentLang.title]}
                    onChange={e => setField(currentLang.title, e.target.value)}
                    placeholder={`Story title in ${currentLang.label}...`}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-gray-300 text-sm font-medium mb-2">
                    Narration ({currentLang.label}) <span className="text-gray-500 font-normal">(MP3, M4A, AAC or WAV)</span>
                  </label>
                  {currentAudioUrl && !currentFile && (
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <audio controls preload="none" src={currentAudioUrl} className="h-10 max-w-full" />
                      <button
                        type="button"
                        onClick={() => setRemovedAudio(prev => [...prev, currentLang.audio])}
                        className="px-3 py-2 rounded-lg text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                  <input
                    key={`${currentLang.key}-audio-${audioInputVersion}`}
                    type="file"
                    accept={AUDIO_ACCEPT}
                    onChange={e => setFile(currentLang.audio, e.target.files[0])}
                    className={fileClass}
                  />
                  {currentFile && (
                    <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-gray-400">
                      <span>Selected: {currentFile.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setFile(currentLang.audio, null)
                          setAudioInputVersion(v => v + 1)
                        }}
                        className="text-gray-500 hover:text-gray-300 underline"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center space-x-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 disabled:cursor-wait text-white rounded-xl text-sm font-medium transition-colors"
                  >
                    <FiCheck className="w-4 h-4" />
                    <span>{saving ? 'Uploading…' : editingStory ? 'Update' : 'Create'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={closeForm}
                    disabled={saving}
                    className="px-5 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl text-sm font-medium transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Stories List */}
          {loading ? (
            <SkeletonCards count={4} className="space-y-4" />
          ) : stories.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <p className="text-lg">No audio stories yet.</p>
              <p className="text-sm mt-1">Click "New Audio Story" to add one.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {stories.map(story => (
                <div
                  key={story._id}
                  className={`bg-gray-900/80 border rounded-2xl p-4 sm:p-5 transition-colors ${
                    story.active ? 'border-purple-500/20' : 'border-gray-700/30 opacity-60'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <img src={story.coverImage} alt="" className="w-16 h-16 rounded-xl object-cover flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-white text-sm font-medium truncate">{story.title}</p>
                        {story.mlTitle && <p className="text-gray-400 text-xs truncate">{story.mlTitle}</p>}
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            story.active ? 'bg-green-500/15 text-green-400' : 'bg-gray-700/50 text-gray-500'
                          }`}>
                            {story.active ? 'Active' : 'Inactive'}
                          </span>
                          {LANGUAGES.filter(l => story[l.audio]).map(l => (
                            <span key={l.key} className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 uppercase">
                              {l.key}
                            </span>
                          ))}
                          <span className="text-gray-500 text-xs">{formatDay(story.createdAt)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => handleToggleActive(story)}
                        className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          story.active
                            ? 'bg-green-500/10 text-green-400 hover:bg-red-500/10 hover:text-red-400'
                            : 'bg-gray-800 text-gray-400 hover:bg-green-500/10 hover:text-green-400'
                        }`}
                      >
                        <FiCheck className="w-3.5 h-3.5" />
                        <span>{story.active ? 'Deactivate' : 'Activate'}</span>
                      </button>
                      <button
                        onClick={() => openEditForm(story)}
                        className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors"
                      >
                        <FiEdit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      {confirmDeleteId === story._id ? (
                        <div className="flex items-center space-x-1.5">
                          <span className="text-red-400 text-xs font-medium">Sure?</span>
                          <button
                            onClick={() => handleDelete(story)}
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
                          onClick={() => setConfirmDeleteId(story._id)}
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

export default AudioStories
