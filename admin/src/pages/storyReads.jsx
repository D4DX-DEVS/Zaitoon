import React, { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import { SkeletonTable } from '../components/Skeleton'
import { FiBookOpen, FiRefreshCw } from 'react-icons/fi'

const TYPE_LABELS = {
  single_story: { label: 'Single Story', className: 'bg-purple-500/15 text-purple-300' },
  episode: { label: 'Episode', className: 'bg-blue-500/15 text-blue-300' },
  bright_box_story: { label: 'Bright Box', className: 'bg-amber-500/15 text-amber-300' },
  removed: { label: 'Removed', className: 'bg-gray-500/15 text-gray-400' },
}

const EMPTY_TOTALS = { readers: 0, readAgain: 0, opens: 0, stories: 0 }

function StoryReads() {
  const [items, setItems] = useState([])
  const [totals, setTotals] = useState(EMPTY_TOTALS)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const API_BASE = import.meta.env.VITE_API_BASE_URL

  const fetchReads = async () => {
    setLoading(true)
    setError('')
    try {
      const token = localStorage.getItem('adminToken')
      const res = await fetch(`${API_BASE}/admin/story-reads`, {
        headers: { Authorization: token ? `Bearer ${token}` : '' }
      })
      const data = await res.json()
      if (data.success) {
        setItems(data.data.stories)
        setTotals(data.data.totals)
      } else {
        setError('Failed to fetch story reads')
      }
    } catch {
      setError('Error fetching story reads')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchReads() }, [])

  const formatDate = (dateStr) => new Date(dateStr).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric'
  })

  const cards = [
    { label: 'Users who read stories', value: totals.readers },
    { label: 'Users who read a story again', value: totals.readAgain },
    { label: 'Total opens', value: totals.opens },
    { label: 'Stories read', value: totals.stories },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-900 overflow-x-clip">
      <Sidebar />
      <div className="flex-1 min-w-0 ml-0 md:ml-56 pb-20 md:pb-0 h-screen overflow-y-auto scrollbar-hide">
        <div className="max-w-5xl mx-auto px-4 py-8">

          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-3xl font-bold text-white" style={{ fontFamily: 'Archivo Black' }}>
                Story Reads
              </h1>
              <p className="text-gray-400 text-sm mt-1">
                Each user counts once per story. Opening it again shows under Read again and Total opens.
              </p>
            </div>
            <button
              onClick={fetchReads}
              disabled={loading}
              className="flex items-center space-x-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white rounded-xl text-sm font-medium transition-colors"
            >
              <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {/* Totals */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {cards.map((card) => (
              <div key={card.label} className="bg-gray-900/80 border border-gray-800 rounded-2xl p-4">
                <p className="text-gray-400 text-xs">{card.label}</p>
                <p className="text-white text-2xl font-semibold mt-1">{card.value}</p>
              </div>
            ))}
          </div>

          {error && (
            <p className="text-red-400 text-sm mb-4">{error}</p>
          )}

          {loading && items.length === 0 ? (
            <SkeletonTable rows={8} cols={6} />
          ) : items.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <FiBookOpen className="w-10 h-10 mx-auto mb-3" />
              <p>No story has been read yet.</p>
            </div>
          ) : (
            <div className="bg-gray-900/80 border border-gray-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-400 border-b border-gray-800">
                    <th className="px-4 py-3 font-medium">Story</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium text-right" title="Unique users who opened the story">Readers</th>
                    <th className="px-4 py-3 font-medium text-right whitespace-nowrap" title="Users who opened the story more than once">Read again</th>
                    <th className="px-4 py-3 font-medium text-right whitespace-nowrap" title="Every open, repeats included">Total opens</th>
                    <th className="px-4 py-3 font-medium whitespace-nowrap">Last read</th>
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
                        <td className="px-4 py-3 text-right text-pink-400 font-semibold">{item.readers}</td>
                        <td className="px-4 py-3 text-right text-gray-300">{item.readAgain}</td>
                        <td className="px-4 py-3 text-right text-gray-300">{item.opens}</td>
                        <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{formatDate(item.lastReadAt)}</td>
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

export default StoryReads
