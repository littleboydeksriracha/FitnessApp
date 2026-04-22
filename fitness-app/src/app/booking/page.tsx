'use client'
import { useState } from 'react'
import { useBookings } from '../hooks/useBookings'
import { useTrainers } from '../hooks/useTrainers'
import { useMemberPackages } from '../hooks/usePackages'

const statusColor: Record<string, { bg: string; text: string }> = {
  pending:   { bg: 'bg-gray-100 dark:bg-gray-700',   text: 'text-gray-500 dark:text-gray-300' },
  confirmed: { bg: 'bg-green-100 dark:bg-green-900', text: 'text-green-600' },
  completed: { bg: 'bg-blue-100 dark:bg-blue-900',   text: 'text-blue-600' },
  cancelled: { bg: 'bg-red-100 dark:bg-red-900',     text: 'text-red-500' },
}

const statusLabel: Record<string, string> = {
  pending:   'รอยืนยัน',
  confirmed: 'ยืนยันแล้ว',
  completed: 'เสร็จแล้ว',
  cancelled: 'ยกเลิก',
}

const formatDateTime = (dateStr: string | null) => {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} เวลา ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} น.`
}

const formatExpiry = (dateStr: string) => {
  const d = new Date(dateStr)
  const diff = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  if (diff < 0)  return 'หมดอายุแล้ว'
  if (diff === 0) return 'หมดอายุวันนี้'
  return `เหลือ ${diff} วัน`
}

export default function BookingPage() {
  const { upcomingBookings, pastBookings, loading: bookingLoading, createBooking, cancelBooking } = useBookings()
  const { trainers, loading: trainerLoading } = useTrainers()
  const { memberPackages, loading: packageLoading } = useMemberPackages()

  const [tab, setTab]               = useState<'upcoming' | 'past'>('upcoming')
  const [showForm, setShowForm]     = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess]       = useState(false)
  const [form, setForm] = useState({
    trainer_id: '', date: '', time: '', member_package_id: '', note: ''
  })
  const [cancelId, setCancelId]     = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)

  const handleSubmit = async () => {
    if (!form.trainer_id || !form.date || !form.time) return
    setSubmitting(true)
    const scheduled_at = new Date(`${form.date}T${form.time}`).toISOString()
    const { error } = await createBooking({
      trainer_id:        form.trainer_id,
      member_package_id: form.member_package_id || undefined,
      scheduled_at,
      note:              form.note || undefined,
    })
    if (!error) {
      setSuccess(true)
      setShowForm(false)
      setForm({ trainer_id: '', date: '', time: '', member_package_id: '', note: '' })
      setTimeout(() => setSuccess(false), 3000)
    }
    setSubmitting(false)
  }

  const handleConfirmCancel = async () => {
    if (!cancelId) return
    setCancelling(true)
    await cancelBooking(cancelId)
    setCancelling(false)
    setCancelId(null)
  }

  const activePackages = memberPackages.filter(mp =>
    new Date(mp.expires_at) >= new Date() && mp.sessions_remaining > 0
  )

  // ✅ Group แพ็กเกจที่ซ้ำกันเข้าด้วยกัน
  const groupedPackages = activePackages.reduce((acc, mp) => {
    const key = mp.packages?.name ?? 'แพ็กเกจ'
    if (!acc[key]) {
      acc[key] = {
        name:              key,
        count:             0,
        sessionsRemaining: 0,
        expires_at:        mp.expires_at,
        id:                mp.id,
      }
    }
    acc[key].count++
    acc[key].sessionsRemaining += mp.sessions_remaining
    if (new Date(mp.expires_at) < new Date(acc[key].expires_at)) {
      acc[key].expires_at = mp.expires_at
    }
    return acc
  }, {} as Record<string, { name: string; count: number; sessionsRemaining: number; expires_at: string; id: string }>)

  const packageGroups = Object.values(groupedPackages)

  if (bookingLoading || trainerLoading || packageLoading) return (
    <div className="flex items-center justify-center h-64 text-gray-400">กำลังโหลด...</div>
  )

  return (
    <div className="p-6 max-w-6xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-white">การจอง</h1>
          <p className="text-sm text-gray-400 mt-1">จองคลาสและดูตารางนัดของคุณ</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-sm font-medium transition active:scale-95"
        >
          + จองคลาส
        </button>
      </div>

      {success && (
        <div className="mb-4 p-3 bg-green-50 dark:bg-green-900 border border-green-200 dark:border-green-700 rounded-xl text-green-600 dark:text-green-300 text-sm">
          จองคลาสเรียบร้อยแล้ว รอเทรนเนอร์ยืนยันนัดครับ
        </div>
      )}

      {/* ✅ แพ็กเกจที่มีอยู่ — แสดงแบบ grouped */}
      {packageGroups.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium text-gray-500 dark:text-gray-400">
              แพ็กเกจที่ใช้งานได้ ({packageGroups.length} ประเภท)
            </h2>
            <a href="/packages" className="text-xs text-blue-500 hover:underline">ดูทั้งหมด</a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {packageGroups.slice(0, 3).map(group => (
              <div key={group.name}
                className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-green-200 dark:border-green-700 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center text-base flex-shrink-0">
                  🎟️
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm text-gray-800 dark:text-white truncate">
                    {group.name}
                  </p>
                  <p className="text-xs text-blue-400 mt-0.5">
                    {group.count > 1 ? `${group.count} แพ็ก • ` : ''}รวม {group.sessionsRemaining} ครั้ง
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {formatExpiry(group.expires_at)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab */}
      <div className="flex gap-2 mb-4">
        {[
          { key: 'upcoming', label: `นัดที่จะมา (${upcomingBookings.length})` },
          { key: 'past',     label: `ประวัติ (${pastBookings.length})` },
        ].map(({ key, label }) => (
          <button key={key}
            onClick={() => setTab(key as 'upcoming' | 'past')}
            className={`px-4 py-1.5 rounded-full text-sm transition
              ${tab === key
                ? 'bg-blue-500 text-white'
                : 'text-gray-500 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* รายการนัด */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {(tab === 'upcoming' ? upcomingBookings : pastBookings).length === 0 ? (
          <div className="col-span-2 text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 text-gray-400">
            <p className="text-4xl mb-3">{tab === 'upcoming' ? '📆' : '📋'}</p>
            <p className="text-sm">
              {tab === 'upcoming' ? 'ยังไม่มีนัด กด "+ จองคลาส" ได้เลยครับ' : 'ยังไม่มีประวัติการจอง'}
            </p>
          </div>
        ) : (
          (tab === 'upcoming' ? upcomingBookings : pastBookings).map(booking => {
            const sc = statusColor[booking.status]
            return (
              <div key={booking.id}
                className="bg-white dark:bg-gray-800 rounded-xl px-5 py-4 border border-gray-100 dark:border-gray-700 shadow-sm">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-600 font-semibold text-base flex-shrink-0">
                    {booking.trainers?.full_name?.charAt(0)?.toUpperCase() ?? 'T'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-gray-800 dark:text-white text-sm">
                        {booking.trainers?.full_name ?? 'เทรนเนอร์'}
                      </p>
                      {booking.trainers?.specialty && (
                        <span className="text-xs text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full">
                          {booking.trainers.specialty}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 mt-1">{formatDateTime(booking.scheduled_at)}</p>
                    {booking.note && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 italic">"{booking.note}"</p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <span className={`text-xs px-3 py-1 rounded-full ${sc.bg} ${sc.text}`}>
                      {statusLabel[booking.status]}
                    </span>
                    {booking.status === 'pending' && (
                      <button
                        onClick={() => setCancelId(booking.id)}
                        className="text-xs text-red-400 hover:text-red-500 transition"
                      >
                        ยกเลิกนัด
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Modal Confirm ยกเลิกนัด */}
      {cancelId && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-xl">
            <div className="text-center mb-5">
              <p className="text-3xl mb-3">⚠️</p>
              <h3 className="font-semibold text-gray-800 dark:text-white text-base">ยืนยันการยกเลิกนัด</h3>
              <p className="text-sm text-gray-400 mt-2">คุณแน่ใจหรือไม่ว่าต้องการยกเลิกนัดนี้?</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setCancelId(null)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-500 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                ไม่ยกเลิก
              </button>
              <button
                onClick={handleConfirmCancel}
                disabled={cancelling}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
                  ${cancelling ? 'bg-gray-300 cursor-not-allowed' : 'bg-red-500 hover:bg-red-600'}`}
              >
                {cancelling ? 'กำลังยกเลิก...' : 'ยืนยันยกเลิก'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal จองคลาส */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-gray-800 dark:text-white text-base">จองคลาส</h3>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">เลือกเทรนเนอร์ *</label>
                <div className="grid grid-cols-1 gap-2">
                  {trainers.map(trainer => (
                    <button key={trainer.id}
                      onClick={() => setForm(prev => ({ ...prev, trainer_id: trainer.id }))}
                      className={`flex items-center gap-3 p-3 rounded-xl border text-left transition
                        ${form.trainer_id === trainer.id
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900'
                          : 'border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                    >
                      <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-900 flex items-center justify-center text-purple-600 font-semibold text-sm flex-shrink-0">
                        {trainer.full_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-800 dark:text-white">{trainer.full_name}</p>
                        <p className="text-xs text-gray-400">{trainer.specialty ?? 'General Training'} • {trainer.experience_years} ปี</p>
                      </div>
                      {form.trainer_id === trainer.id && <span className="ml-auto text-blue-500">✓</span>}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">วันที่ *</label>
                  <input type="date" min={new Date().toISOString().split('T')[0]} value={form.date}
                    onChange={e => setForm(prev => ({ ...prev, date: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">เวลา *</label>
                  <input type="time" value={form.time}
                    onChange={e => setForm(prev => ({ ...prev, time: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
                </div>
              </div>
              {activePackages.length > 0 && (
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">แพ็กเกจที่ใช้</label>
                  <select value={form.member_package_id}
                    onChange={e => setForm(prev => ({ ...prev, member_package_id: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400">
                    <option value="">ไม่ใช้แพ็กเกจ</option>
                    {activePackages.map(mp => (
                      <option key={mp.id} value={mp.id}>
                        {mp.packages?.name} — เหลือ {mp.sessions_remaining} ครั้ง
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">หมายเหตุ (ไม่บังคับ)</label>
                <input type="text" placeholder="เช่น ต้องการเน้น cardio" value={form.note}
                  onChange={e => setForm(prev => ({ ...prev, note: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowForm(false)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-500 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                ยกเลิก
              </button>
              <button onClick={handleSubmit}
                disabled={!form.trainer_id || !form.date || !form.time || submitting}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
                  ${!form.trainer_id || !form.date || !form.time || submitting
                    ? 'bg-gray-300 cursor-not-allowed' : 'bg-blue-500 hover:bg-blue-600'}`}>
                {submitting ? 'กำลังจอง...' : 'ยืนยันการจอง'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}