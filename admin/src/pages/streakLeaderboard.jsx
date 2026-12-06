import React, { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import { SkeletonTable } from '../components/Skeleton'
import { FiAward, FiRefreshCw, FiSearch } from 'react-icons/fi'

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' }

function StreakLeaderboard() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const API_BASE = import.meta.env.VITE_API_BASE_URL

  const fetchLeaderboard = async () => {
    setLoading(true)
    setError('')
    try {
      const token = localStorage.getItem('adminToken')
      const res = await fetch(`${API_BASE}/activity/streak-leaderboard`, {
        headers: { Authorization: token ? `Bearer ${token}` : '' }
      })
      const data = await res.json()
      if (data.success) {
        setItems(data.data.leaderboard)
      } else {
        setError('Failed to fetch the streak leaderboard')
      }
    } catch {
      setError('Error fetching the streak leaderboard')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchLeaderboard() }, [])

  const term = search.trim().toLowerCase()
  const shown = term
    ? items.filter((item) =>
        [item.name, item.email, item.userClass].some((v) => (v || '').toLowerCase().includes(term))
      )
    : items

  const formatDate = (dateStr) => dateStr
    ? new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'

  const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`

  const cards = [
    { label: 'Users with an active streak', value: items.length },
    { label: 'Longest current streak', value: items.length ? days(items[0].currentStreak) : '—' },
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
                Streak Leaderboard
              </h1>
              <p className="text-gray-400 text-sm mt-1">
                Users ranked by current reading streak. Each missed day takes one day off.
              </p>
            </div>
            <button
              onClick={fetchLeaderboard}
              disabled={loading}
              className="flex items-center space-x-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white rounded-xl text-sm font-medium transition-colors"
            >
              <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {/* Totals */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            {cards.map((card) => (
              <div key={card.label} className="bg-gray-900/80 border border-gray-800 rounded-2xl p-4">
                <p className="text-gray-400 text-xs">{card.label}</p>
                <p className="text-white text-2xl font-semibold mt-1">{card.value}</p>
              </div>
            ))}
          </div>

          {/* Search */}
          <div className="relative mb-4">
            <FiSearch className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email or class"
              className="w-full bg-gray-900/80 border border-gray-800 rounded-xl pl-9 pr-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
            />
          </div>

          {error && (
            <p className="text-red-400 text-sm mb-4">{error}</p>
          )}

          {loading && items.length === 0 ? (
            <SkeletonTable rows={8} cols={6} />
          ) : shown.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <FiAward className="w-10 h-10 mx-auto mb-3" />
              <p>{items.length === 0 ? 'No user has an active reading streak yet.' : 'No users match your search.'}</p>
            </div>
          ) : (
            <div className="bg-gray-900/80 border border-gray-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-400 border-b border-gray-800">
                    <th className="px-4 py-3 font-medium">Rank</th>
                    <th className="px-4 py-3 font-medium">User</th>
                    <th className="px-4 py-3 font-medium">Class</th>
                    <th className="px-4 py-3 font-medium text-right whitespace-nowrap">Current streak</th>
                    <th className="px-4 py-3 font-medium text-right whitespace-nowrap">Best streak</th>
                    <th className="px-4 py-3 font-medium whitespace-nowrap">Last read</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((item) => (
                    <tr key={item.firebaseUid || `${item.rank}`} className="border-b border-gray-800/60 last:border-0">
                      <td className="px-4 py-3 text-white font-semibold whitespace-nowrap">
                        {MEDALS[item.rank] ? `${MEDALS[item.rank]} ` : ''}#{item.rank}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-white">{item.name}</p>
                        <p className="text-gray-500 text-xs">{item.email}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-300">{item.userClass || '—'}</td>
                      <td className="px-4 py-3 text-right text-orange-400 font-semibold whitespace-nowrap">🔥 {days(item.currentStreak)}</td>
                      <td className="px-4 py-3 text-right text-gray-300 whitespace-nowrap">{days(item.longestStreak)}</td>
                      <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{formatDate(item.lastActiveDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default StreakLeaderboard
