import React, { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import { SkeletonTable } from '../components/Skeleton'
import { FiThumbsUp, FiRefreshCw } from 'react-icons/fi'

const TYPE_LABELS = {
  single_story: { label: 'Single Story', className: 'bg-purple-500/15 text-purple-300' },
  episode: { label: 'Episode', className: 'bg-blue-500/15 text-blue-300' },
  bright_box_story: { label: 'Bright Box', className: 'bg-amber-500/15 text-amber-300' },
  removed: { label: 'Removed', className: 'bg-gray-500/15 text-gray-400' },
}

function StoryLikes() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const API_BASE = import.meta.env.VITE_API_BASE_URL

  const fetchLikes = async () => {
    setLoading(true)
    setError('')
    try {
      const token = localStorage.getItem('adminToken')
      const res = await fetch(`${API_BASE}/admin/story-likes`, {
        headers: { Authorization: token ? `Bearer ${token}` : '' }
      })
      const data = await res.json()
      if (data.success) {
        setItems(data.data)
      } else {
        setError('Failed to fetch story likes')
      }
    } catch {
      setError('Error fetching story likes')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchLikes() }, [])

  const totalLikes = items.reduce((sum, item) => sum + item.likes, 0)

  const formatDate = (dateStr) => new Date(dateStr).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric'
  })

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-900 overflow-x-clip">
      <Sidebar />
      <div className="flex-1 min-w-0 ml-0 md:ml-56 pb-20 md:pb-0 h-screen overflow-y-auto scrollbar-hide">
        <div className="max-w-4xl mx-auto px-4 py-8">

          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-3xl font-bold text-white" style={{ fontFamily: 'Archivo Black' }}>
                Story Likes
              </h1>
              <p className="text-gray-400 text-sm mt-1">
                How many users liked each story in the app
              </p>
            </div>
            <button
              onClick={fetchLikes}
              disabled={loading}
              className="flex items-center space-x-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white rounded-xl text-sm font-medium transition-colors"
            >
              <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {/* Totals */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-4">
              <p className="text-gray-400 text-xs">Total likes</p>
              <p className="text-white text-2xl font-semibold mt-1">{totalLikes}</p>
            </div>
            <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-4">
              <p className="text-gray-400 text-xs">Stories liked</p>
              <p className="text-white text-2xl font-semibold mt-1">{items.length}</p>
            </div>
          </div>

          {error && (
            <p className="text-red-400 text-sm mb-4">{error}</p>
          )}

          {loading && items.length === 0 ? (
            <SkeletonTable rows={8} cols={4} />
          ) : items.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <FiThumbsUp className="w-10 h-10 mx-auto mb-3" />
              <p>No story has been liked yet.</p>
            </div>
          ) : (
            <div className="bg-gray-900/80 border border-gray-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-400 border-b border-gray-800">
                    <th className="px-4 py-3 font-medium">Story</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium text-right">Likes</th>
                    <th className="px-4 py-3 font-medium whitespace-nowrap">Last liked</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const type = TYPE_LABELS[item.type] || TYPE_LABELS.removed
                    return (
                      <tr key={item.contentId} className="border-b border-gray-800/60 last:border-0">
                        <td className="px-4 py-3 text-white">{item.title}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-lg text-xs whitespace-nowrap ${type.className}`}>
                            {type.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="inline-flex items-center gap-1 text-pink-400 font-semibold">
                            <FiThumbsUp className="w-3.5 h-3.5" />
                            {item.likes}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{formatDate(item.lastLikedAt)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default StoryLikes
