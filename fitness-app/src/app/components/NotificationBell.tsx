'use client'
import { useState, useRef, useEffect } from 'react'
import { useNotifications } from "../hooks/useNotifications"
import type { Notification } from "../hooks/useNotifications"

const typeColor: Record<Notification['type'], string> = {
  booking_confirmed: '#1D9E75',
  booking_cancelled: '#A32D2D',
  booking_reminder:  '#378ADD',
  package_expiring:  '#BA7517',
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
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div ref={ref} style={{ position: 'relative' }}>

      {/* ปุ่มกระดิ่ง */}
      <button
        onClick={() => setOpen(prev => !prev)}
        style={{
          position: 'relative', background: 'none',
          border: 'none', cursor: 'pointer',
          padding: '6px 8px', borderRadius: 8,
          color: 'var(--color-text-secondary)'
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>

        {unreadCount > 0 && (
          <span style={{
            position: 'absolute', top: 2, right: 2,
            background: '#A32D2D', color: '#fff',
            borderRadius: 99, fontSize: 10, fontWeight: 500,
            minWidth: 16, height: 16,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '0 4px'
          }}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div style={{
          position: 'absolute', right: 0, top: '100%',
          marginTop: 8, width: 320, zIndex: 100,
          background: 'var(--color-background-primary)',
          border: '0.5px solid var(--color-border-secondary)',
          borderRadius: 12, overflow: 'hidden',
          boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
        }}>

          {/* Header */}
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', padding: '12px 16px',
            borderBottom: '0.5px solid var(--color-border-tertiary)'
          }}>
            <span style={{ fontSize: 14, fontWeight: 500 }}>
              การแจ้งเตือน {unreadCount > 0 && `(${unreadCount})`}
            </span>

            {/* ✅ ปุ่ม action */}
            {notifications.length > 0 && (
              <div style={{ display: 'flex', gap: 8 }}>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    style={{
                      fontSize: 12, color: 'var(--color-text-info)',
                      background: 'none', border: 'none',
                      cursor: 'pointer', padding: 0
                    }}
                  >
                    อ่านทั้งหมด
                  </button>
                )}
                <button
                  onClick={deleteAll}
                  style={{
                    fontSize: 12, color: '#A32D2D',
                    background: 'none', border: 'none',
                    cursor: 'pointer', padding: 0
                  }}
                >
                  ลบทั้งหมด
                </button>
              </div>
            )}
          </div>

          {/* รายการ */}
          <div style={{ maxHeight: 360, overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <p style={{
                textAlign: 'center', padding: 32,
                fontSize: 13, color: 'var(--color-text-tertiary)'
              }}>
                ไม่มีการแจ้งเตือน
              </p>
            ) : (
              notifications.map(n => (
                <div
                  key={n.id}
                  onClick={() => markAsRead(n.id)}
                  style={{
                    padding: '12px 16px', cursor: 'pointer',
                    borderBottom: '0.5px solid var(--color-border-tertiary)',
                    background: n.is_read
                      ? 'transparent'
                      : 'var(--color-background-secondary)',
                    display: 'flex', gap: 10, alignItems: 'flex-start'
                  }}
                >
                  <div style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: typeColor[n.type],
                    flexShrink: 0, marginTop: 5
                  }} />
                  <div style={{ flex: 1 }}>
                    <p style={{
                      fontSize: 13, fontWeight: n.is_read ? 400 : 500,
                      color: 'var(--color-text-primary)', margin: '0 0 2px'
                    }}>
                      {n.title}
                    </p>
                    <p style={{
                      fontSize: 12, color: 'var(--color-text-secondary)', margin: '0 0 4px'
                    }}>
                      {n.message}
                    </p>
                    <p style={{ fontSize: 11, color: 'var(--color-text-tertiary)', margin: 0 }}>
                      {timeAgo(n.created_at)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}