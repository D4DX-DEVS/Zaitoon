import React, { useState, useEffect, useMemo } from 'react'
import Sidebar from '../components/Sidebar'
import SuccessModal from '../components/SuccessModal'
import { FiPlus, FiEdit3, FiTrash2, FiX, FiCheck } from 'react-icons/fi'
import { SkeletonCards } from '../components/Skeleton'

// English title is required; each language can have its own video (an
// uploaded file or a YouTube link) and the app plays the reader's language,
// else English, else any language.
const LANGUAGES = [
  { key: 'en', label: 'English', title: 'title', video: 'video', required: true },
  { key: 'ml', label: 'Malayalam', title: 'mlTitle', video: 'mlVideo' },
  { key: 'hi', label: 'Hindi', title: 'hinTitle', video: 'hinVideo' },
  { key: 'ur', label: 'Urdu', title: 'urTitle', video: 'urVideo', rtl: true },
]
const VIDEO_FIELDS = LANGUAGES.map(l => l.video)

const VIDEO_ACCEPT = '.mp4,.mov,.m4v'
// Same check as the API: watch, Shorts, live, embed and youtu.be links
const YOUTUBE_URL = /^https?:\/\/(?:(?:www|m)\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)[\w-]{11}(?:[?&#/].*)?$/i
const isYouTubeUrl = (url) => YOUTUBE_URL.test(url || '')

const EMPTY_FORM = { title: '', mlTitle: '', hinTitle: '', urTitle: '' }
const EMPTY_FILES = { coverImage: null, video: null, mlVideo: null, hinVideo: null, urVideo: null }
const EMPTY_LINKS = { video: '', mlVideo: '', hinVideo: '', urVideo: '' }
const FILE_MODES = { video: 'file', mlVideo: 'file', hinVideo: 'file', urVideo: 'file' }

const inputClass = 'w-full bg-gray-800/60 border border-gray-700/60 text-white placeholder-gray-500 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-purple-500/60 transition-colors'
const fileClass = 'block w-full text-sm text-gray-400 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-purple-600/20 file:text-purple-300 hover:file:bg-purple-600/30'

const formatDay = (value) =>
  new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

function BrightBoxVideos() {
  const [videos, setVideos] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingVideo, setEditingVideo] = useState(null)
  const [activeLang, setActiveLang] = useState('en')
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [formData, setFormData] = useState(EMPTY_FORM)
  const [files, setFiles] = useState(EMPTY_FILES)
  // Per language: 'file' (upload) or 'link' (YouTube)
  const [modes, setModes] = useState(FILE_MODES)
  const [links, setLinks] = useState(EMPTY_LINKS)
  // Uploaded video files of the video being edited that the admin removed
  const [removedFiles, setRemovedFiles] = useState([])
  // Bumped to reset the video file input after "Clear"
  const [videoInputVersion, setVideoInputVersion] = useState(0)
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

  const fetchVideos = async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/admin/bright-box-videos`, { headers: getAuthHeaders() })
      const data = await res.json()
      if (data.success) setVideos(data.data)
      else showModal('error', 'Failed to fetch bright box videos')
    } catch {
      showModal('error', 'Error fetching bright box videos')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchVideos() }, [])

  const coverPreview = useMemo(
    () => (files.coverImage ? URL.createObjectURL(files.coverImage) : editingVideo?.coverImage || ''),
    [files.coverImage, editingVideo]
  )
  useEffect(() => () => {
    if (coverPreview.startsWith('blob:')) URL.revokeObjectURL(coverPreview)
  }, [coverPreview])

  const resetForm = (video) => {
    setEditingVideo(video)
    const data = { ...EMPTY_FORM }
    const nextModes = { ...FILE_MODES }
    const nextLinks = { ...EMPTY_LINKS }
    if (video) {
      for (const field of Object.keys(EMPTY_FORM)) data[field] = video[field] || ''
      for (const field of VIDEO_FIELDS) {
        if (isYouTubeUrl(video[field])) {
          nextModes[field] = 'link'
          nextLinks[field] = video[field]
        }
      }
    }
    setFormData(data)
    setFiles(EMPTY_FILES)
    setModes(nextModes)
    setLinks(nextLinks)
    setRemovedFiles([])
    setActiveLang('en')
  }

  const openCreateForm = () => { resetForm(null); setShowForm(true) }
  const openEditForm = (video) => { resetForm(video); setShowForm(true) }
  const closeForm = () => { setShowForm(false); resetForm(null) }

  const setField = (field, value) => setFormData(prev => ({ ...prev, [field]: value }))
  const setLink = (field, value) => setLinks(prev => ({ ...prev, [field]: value }))
  const setMode = (field, mode) => setModes(prev => ({ ...prev, [field]: mode }))
  const setFile = (field, file) => {
    setFiles(prev => ({ ...prev, [field]: file || null }))
    if (file) setRemovedFiles(prev => prev.filter(f => f !== field))
  }

  // The uploaded file a language keeps after saving when no new file is
  // picked: the video's current file, unless removed or it is a link.
  const savedFileUrl = (field) => {
    const url = editingVideo && !removedFiles.includes(field) ? editingVideo[field] || '' : ''
    return isYouTubeUrl(url) ? '' : url
  }
  const hasVideo = (field) =>
    modes[field] === 'link'
      ? Boolean(links[field].trim())
      : Boolean(files[field] || savedFileUrl(field))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.title.trim()) {
      setActiveLang('en')
      return showModal('error', 'English title is required')
    }
    if (!files.coverImage && !editingVideo) {
      return showModal('error', 'Cover image is required')
    }
    const badLink = LANGUAGES.find(l =>
      modes[l.video] === 'link' && links[l.video].trim() && !isYouTubeUrl(links[l.video].trim()))
    if (badLink) {
      setActiveLang(badLink.key)
      return showModal('error', `${badLink.label} video link must be a YouTube link`)
    }
    if (!VIDEO_FIELDS.some(hasVideo)) {
      return showModal('error', 'Add the video in at least one language')
    }

    const body = new FormData()
    for (const [field, value] of Object.entries(formData)) body.append(field, value)
    if (files.coverImage) body.append('coverImage', files.coverImage)
    for (const field of VIDEO_FIELDS) {
      if (modes[field] === 'link') {
        // The API keeps an unchanged link; an empty one removes the video
        body.append(field, links[field].trim())
      } else if (files[field]) {
        body.append(field, files[field])
      } else if (editingVideo?.[field] && !savedFileUrl(field)) {
        // Removed file, or a link switched to upload with no file picked
        body.append(field, '')
      }
    }

    setSaving(true)
    try {
      const res = await fetch(
        `${API_BASE}/admin/bright-box-videos${editingVideo ? `/${editingVideo._id}` : ''}`,
        { method: editingVideo ? 'PUT' : 'POST', headers: getAuthHeaders(), body }
      )
      const data = await res.json()
      if (data.success) {
        showModal('success', editingVideo ? 'Bright box video updated' : 'Bright box video added')
        closeForm()
        fetchVideos()
      } else {
        showModal('error', data.message || 'Operation failed')
      }
    } catch {
      showModal('error', 'Server error')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (video) => {
    try {
      const res = await fetch(`${API_BASE}/admin/bright-box-videos/${video._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ active: !video.active }),
      })
      const data = await res.json()
      if (data.success) fetchVideos()
      else showModal('error', data.message || 'Failed to update bright box video')
    } catch {
      showModal('error', 'Server error')
    }
  }

  const handleDelete = async (video) => {
    try {
      const res = await fetch(`${API_BASE}/admin/bright-box-videos/${video._id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })
      const data = await res.json()
      if (data.success) {
        setConfirmDeleteId(null)
        fetchVideos()
      } else {
        showModal('error', 'Failed to delete bright box video')
      }
    } catch {
      showModal('error', 'Server error')
    }
  }

  const currentLang = LANGUAGES.find(l => l.key === activeLang)
  const currentField = currentLang.video
  const currentMode = modes[currentField]
  const currentFileUrl = savedFileUrl(currentField)
  const currentFile = files[currentField]
  const currentLink = links[currentField].trim()

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-900 overflow-x-clip">
      <Sidebar />
      <div className="flex-1 min-w-0 ml-0 md:ml-56 pb-20 md:pb-0 h-screen overflow-y-auto scrollbar-hide">
        <div className="max-w-4xl mx-auto px-4 py-8">

          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-3xl font-bold text-white" style={{ fontFamily: 'Archivo Black' }}>
                Bright Box Videos
              </h1>
              <p className="text-gray-400 text-sm mt-1">
                Portrait videos, shown in the Bright Box Videos section of the app's home screen
              </p>
            </div>
            <button
              onClick={openCreateForm}
              className="flex items-center space-x-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-medium transition-colors"
            >
              <FiPlus className="w-4 h-4" />
              <span>New Video</span>
            </button>
          </div>

          <p className="text-gray-500 text-xs mb-6">
            Upload a portrait (vertical) video or paste a YouTube Shorts link, in one or more
            languages. The app plays the reader's language, or English when there is none, or any
            language the video has.
          </p>

          {/* Create / Edit Form */}
          {showForm && (
            <div className="bg-gray-900/80 border border-purple-500/30 rounded-2xl p-4 sm:p-6 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-white font-semibold text-lg">
                  {editingVideo ? 'Edit Video' : 'New Video'}
                </h2>
                <button onClick={closeForm} className="text-gray-400 hover:text-white transition-colors">
                  <FiX className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Cover */}
                <div>
                  <label className="block text-gray-300 text-sm font-medium mb-2">
                    Cover image{!editingVideo && ' *'}{' '}
                    <span className="text-gray-500 font-normal">(portrait, 9:16 works best)</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-4">
                    {coverPreview && (
                      <img src={coverPreview} alt="" className="w-20 h-32 rounded-xl object-cover border border-gray-700/60" />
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
                      {hasVideo(lang.video) && <span className="w-1.5 h-1.5 rounded-full bg-green-400" />}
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
                    placeholder={`Video title in ${currentLang.label}...`}
                    className={inputClass}
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <label className="block text-gray-300 text-sm font-medium">
                      Video ({currentLang.label})
                    </label>
                    <div className="flex gap-1 bg-gray-800/60 rounded-lg p-1">
                      {[['file', 'Upload file'], ['link', 'YouTube link']].map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setMode(currentField, mode)}
                          className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                            currentMode === mode ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-gray-200'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {currentMode === 'link' ? (
                    <div>
                      <input
                        key={`${currentLang.key}-link`}
                        type="url"
                        value={links[currentField]}
                        onChange={e => setLink(currentField, e.target.value)}
                        placeholder="https://youtube.com/shorts/..."
                        className={inputClass}
                      />
                      {currentLink && (
                        isYouTubeUrl(currentLink) ? (
                          <a
                            href={currentLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block mt-2 text-xs text-purple-300 hover:text-purple-200 underline"
                          >
                            Open link
                          </a>
                        ) : (
                          <p className="mt-2 text-xs text-red-400">Not a YouTube link</p>
                        )
                      )}
                    </div>
                  ) : (
                    <div>
                      <p className="text-gray-500 text-xs mb-2">MP4, MOV or M4V, recorded in portrait</p>
                      {currentFileUrl && !currentFile && (
                        <div className="flex flex-wrap items-end gap-2 mb-2">
                          <video controls preload="none" src={currentFileUrl} className="h-48 rounded-lg bg-black" />
                          <button
                            type="button"
                            onClick={() => setRemovedFiles(prev => [...prev, currentField])}
                            className="px-3 py-2 rounded-lg text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                      <input
                        key={`${currentLang.key}-video-${videoInputVersion}`}
                        type="file"
                        accept={VIDEO_ACCEPT}
                        onChange={e => setFile(currentField, e.target.files[0])}
                        className={fileClass}
                      />
                      {currentFile && (
                        <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-gray-400">
                          <span>Selected: {currentFile.name}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setFile(currentField, null)
                              setVideoInputVersion(v => v + 1)
                            }}
                            className="text-gray-500 hover:text-gray-300 underline"
                          >
                            Clear
                          </button>
                        </div>
                      )}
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
                    <span>{saving ? 'Uploading…' : editingVideo ? 'Update' : 'Create'}</span>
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

          {/* Videos List */}
          {loading ? (
            <SkeletonCards count={4} className="space-y-4" />
          ) : videos.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <p className="text-lg">No bright box videos yet.</p>
              <p className="text-sm mt-1">Click "New Video" to add one.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {videos.map(video => (
                <div
                  key={video._id}
                  className={`bg-gray-900/80 border rounded-2xl p-4 sm:p-5 transition-colors ${
                    video.active ? 'border-purple-500/20' : 'border-gray-700/30 opacity-60'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <img src={video.coverImage} alt="" className="w-12 h-20 rounded-xl object-cover flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-white text-sm font-medium truncate">{video.title}</p>
                        {video.mlTitle && <p className="text-gray-400 text-xs truncate">{video.mlTitle}</p>}
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            video.active ? 'bg-green-500/15 text-green-400' : 'bg-gray-700/50 text-gray-500'
                          }`}>
                            {video.active ? 'Active' : 'Inactive'}
                          </span>
                          {LANGUAGES.filter(l => video[l.video]).map(l => (
                            <span key={l.key} className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 uppercase">
                              {l.key}{isYouTubeUrl(video[l.video]) ? ' · YouTube' : ''}
                            </span>
                          ))}
                          <span className="text-gray-500 text-xs">{formatDay(video.createdAt)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => handleToggleActive(video)}
                        className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          video.active
                            ? 'bg-green-500/10 text-green-400 hover:bg-red-500/10 hover:text-red-400'
                            : 'bg-gray-800 text-gray-400 hover:bg-green-500/10 hover:text-green-400'
                        }`}
                      >
                        <FiCheck className="w-3.5 h-3.5" />
                        <span>{video.active ? 'Deactivate' : 'Activate'}</span>
                      </button>
                      <button
                        onClick={() => openEditForm(video)}
                        className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors"
                      >
                        <FiEdit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      {confirmDeleteId === video._id ? (
                        <div className="flex items-center space-x-1.5">
                          <span className="text-red-400 text-xs font-medium">Sure?</span>
                          <button
                            onClick={() => handleDelete(video)}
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
                          onClick={() => setConfirmDeleteId(video._id)}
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

export default BrightBoxVideos
