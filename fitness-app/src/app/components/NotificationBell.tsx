'use client'
import { useState, useRef, useEffect } from 'react'
import { useNotifications } from "../hooks/useNotifications"
import type { Notification } from "../hooks/useNotifications"

const typeConfig: Record<Notification['type'], { dot: string; badge: string }> = {
  booking_confirmed: { dot: 'bg-emerald-500', badge: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300' },
  booking_cancelled: { dot: 'bg-red-500',     badge: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300' },
  booking_reminder:  { dot: 'bg-blue-500',    badge: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300' },
  package_expiring:  { dot: 'bg-amber-500',   badge: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300' },
  low_sessions:      { dot: 'bg-purple-500',  badge: 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300' },
}

const timeAgo = (dateStr: string) => {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1)  return 'เมื่อกี้'
  if (mins < 60) return `${mins} นาทีที่แล้ว`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return `${hrs} ชั่วโมงที่แล้ว`
  return `${Math.floor(hrs / 24)} วันที่แล้ว`
}

export default function NotificationBell() {
  const { notifications, unreadCount, markAsRead, markAllAsRead, deleteAll } = useNotifications()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div ref={ref} className="relative">

      {/* Bell button */}
      <button
        onClick={() => setOpen(prev => !prev)}
        className="relative p-2 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold flex items-center justify-center leading-none">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 z-50 rounded-2xl shadow-xl overflow-hidden border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800">

          {/* Header */}
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-gray-900 dark:text-white">การแจ้งเตือน</span>
                {unreadCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-blue-600 text-white text-[10px] font-bold leading-none">
                    {unreadCount}
                  </span>
                )}
              </div>
              {notifications.length > 0 && (
                <div className="flex items-center gap-3">
                  {unreadCount > 0 && (
                    <button onClick={markAllAsRead}
                      className="text-xs font-medium text-blue-500 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-200 transition">
                      อ่านทั้งหมด
                    </button>
                  )}
                  <button onClick={deleteAll}
                    className="text-xs font-medium text-red-400 dark:text-red-400 hover:text-red-600 dark:hover:text-red-300 transition">
                    ลบทั้งหมด
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* List */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700">
            {notifications.length === 0 ? (
              <p className="text-center py-10 text-sm text-gray-400 dark:text-gray-500">
                ไม่มีการแจ้งเตือน
              </p>
            ) : (
              notifications.map(n => {
                const cfg = typeConfig[n.type] ?? { dot: 'bg-gray-400', badge: '' }
                return (
                  <div key={n.id} onClick={() => markAsRead(n.id)}
                    className={`flex gap-3 px-4 py-3 cursor-pointer transition-colors
                      ${n.is_read
                        ? 'bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700/60'
                        : 'bg-blue-50 dark:bg-gray-700 hover:bg-blue-100 dark:hover:bg-gray-600'
                      }`}
                  >
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 mt-1.5 ${cfg.dot}`} />
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm leading-snug mb-0.5
                        ${n.is_read
                          ? 'font-normal text-gray-700 dark:text-gray-300'
                          : 'font-semibold text-gray-900 dark:text-white'
                        }`}>
                        {n.title}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mb-1 leading-snug">
                        {n.message}
                      </p>
                      <p className="text-[11px] text-gray-400 dark:text-gray-500">
                        {timeAgo(n.created_at)}
                      </p>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
