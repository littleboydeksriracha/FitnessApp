'use client'
import { useState } from 'react'
import { useTrainerBookings, TrainerBooking } from '../hooks/useTrainerBookings'

const statusColor: Record<string, { bg: string; text: string; border: string }> = {
  pending:   { bg: 'bg-gray-100 dark:bg-gray-800',   text: 'text-gray-500',   border: 'border-gray-400' },
  confirmed: { bg: 'bg-green-100 dark:bg-green-900', text: 'text-green-600',  border: 'border-green-500' },
  completed: { bg: 'bg-blue-100 dark:bg-blue-900',   text: 'text-blue-600',   border: 'border-blue-500' },
  cancelled: { bg: 'bg-red-100 dark:bg-red-900',     text: 'text-red-500',    border: 'border-red-400' },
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
  return `${d.getDate()}/${d.getMonth() + 1} เวลา ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} น.`
}

export default function TrainerDashboard() {
  const { bookings, todayBookings, loading, updateStatus, completeSession } =
    useTrainerBookings()

  const [selectedBooking, setSelectedBooking] = useState<TrainerBooking | null>(null)
  const [form, setForm] = useState({
    weight_kg: '', body_fat_pct: '', muscle_mass_kg: '', note: ''
  })
  const [tab, setTab] = useState<'today' | 'all'>('today')
  const [submitting, setSubmitting] = useState(false)

  const displayBookings = tab === 'today' ? todayBookings : bookings

  const handleComplete = async () => {
    if (!selectedBooking || !form.weight_kg) return
    setSubmitting(true)
    await completeSession({
      bookingId: selectedBooking.id,
      userId: selectedBooking.user_id,
      weight_kg: parseFloat(form.weight_kg),
      body_fat_pct: form.body_fat_pct ? parseFloat(form.body_fat_pct) : undefined,
      muscle_mass_kg: form.muscle_mass_kg ? parseFloat(form.muscle_mass_kg) : undefined,
      note: form.note || undefined,
    })
    setSelectedBooking(null)
    setForm({ weight_kg: '', body_fat_pct: '', muscle_mass_kg: '', note: '' })
    setSubmitting(false)
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-gray-400">
      กำลังโหลด...
    </div>
  )

  return (
<div className="p-6 max-w-6xl mx-auto">

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-white">
          Trainer Dashboard
        </h1>
        <p className="text-sm text-gray-400 mt-1">
          ภาพรวมตารางนัดและลูกค้าของคุณ
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'นัดวันนี้',  value: todayBookings.length,                                      color: 'text-blue-500' },
          { label: 'รอยืนยัน',  value: bookings.filter(b => b.status === 'pending').length,   color: 'text-yellow-500' },
          { label: 'เสร็จแล้ว', value: bookings.filter(b => b.status === 'completed').length, color: 'text-green-500' },
        ].map(({ label, value, color }) => (
          <div key={label}
            className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm">
            <p className="text-xs text-gray-400 mb-1">{label}</p>
            <p className={`text-3xl font-semibold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Tab */}
      <div className="flex gap-2 mb-4">
        {[
          { key: 'today', label: `วันนี้ (${todayBookings.length})` },
          { key: 'all',   label: `ทั้งหมด (${bookings.length})` },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key as 'today' | 'all')}
            className={`px-4 py-1.5 rounded-full text-sm transition
              ${tab === key
                ? 'bg-blue-500 text-white'
                : 'text-gray-500 dark:text-gray-400 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Booking List */}
      <div className="flex flex-col gap-3">
        {displayBookings.length === 0 ? (
          <div className="text-center py-16 text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700">
            <p className="text-4xl mb-3">📅</p>
            <p className="text-sm">ไม่มีนัด{tab === 'today' ? 'วันนี้' : ''}</p>
          </div>
        ) : (
          displayBookings.map(booking => {
            const sc = statusColor[booking.status]
            return (
              <div key={booking.id}
                className="bg-white dark:bg-gray-800 rounded-xl px-5 py-4 border border-gray-100 dark:border-gray-700 shadow-sm flex items-center gap-4">

                {/* Avatar */}
                <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900 flex items-center justify-center text-purple-600 dark:text-purple-300 font-semibold text-base flex-shrink-0">
                  {booking.profiles?.full_name?.charAt(0)?.toUpperCase() ?? 'U'}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-800 dark:text-white text-sm truncate">
                    {booking.profiles?.full_name ?? 'ไม่ระบุชื่อ'}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {formatDateTime(booking.scheduled_at)}
                    {booking.profiles?.weight_kg
                      ? ` • ${booking.profiles.weight_kg} kg`
                      : ''}
                    {booking.member_packages
                      ? ` • เหลือ ${booking.member_packages.sessions_remaining} ครั้ง`
                      : ''}
                  </p>
                </div>

                {/* Status Badge */}
                <span className={`text-xs px-3 py-1 rounded-full border flex-shrink-0 ${sc.bg} ${sc.text} ${sc.border}`}>
                  {statusLabel[booking.status]}
                </span>

                {/* Actions */}
                <div className="flex gap-2 flex-shrink-0">
                  {booking.status === 'pending' && (
                    <button
                      onClick={() => updateStatus(booking.id, 'confirmed')}
                      className="text-xs px-3 py-1.5 rounded-lg bg-green-500 hover:bg-green-600 text-white transition active:scale-95"
                    >
                      ยืนยัน
                    </button>
                  )}
                  {booking.status === 'pending' && (
                    <button
                      onClick={() => updateStatus(booking.id, 'cancelled')}
                      className="text-xs px-3 py-1.5 rounded-lg border border-red-400 text-red-400 hover:bg-red-50 dark:hover:bg-red-900 transition active:scale-95"
                    >
                      ยกเลิก
                    </button>
                  )}
                  {booking.status === 'confirmed' && (
                    <button
                      onClick={() => setSelectedBooking(booking)}
                      className="text-xs px-3 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 text-white transition active:scale-95"
                    >
                      บันทึกผล
                    </button>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Modal บันทึกผลหลังเทรน */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-xl">

            {/* Modal Header */}
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-600 font-semibold">
                {selectedBooking.profiles?.full_name?.charAt(0)?.toUpperCase() ?? 'U'}
              </div>
              <div>
                <h3 className="font-semibold text-gray-800 dark:text-white">
                  บันทึกผลหลังเทรน
                </h3>
                <p className="text-xs text-gray-400">
                  {selectedBooking.profiles?.full_name ?? 'ลูกค้า'}
                </p>
              </div>
            </div>

            {/* Form */}
            <div className="grid grid-cols-2 gap-3 mb-3">
              {[
                { key: 'weight_kg',      label: 'น้ำหนัก (kg)',    required: true },
                { key: 'body_fat_pct',   label: 'ไขมัน (%)',        required: false },
                { key: 'muscle_mass_kg', label: 'กล้ามเนื้อ (kg)',  required: false },
              ].map(({ key, label, required }) => (
                <div key={key}>
                  <label className="text-xs text-gray-400 mb-1 block">
                    {label} {required && <span className="text-red-400">*</span>}
                  </label>
                  <input
                    type="number" step="0.1"
                    value={form[key as keyof typeof form]}
                    onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
              ))}
              <div>
                <label className="text-xs text-gray-400 mb-1 block">หมายเหตุ</label>
                <input
                  type="text"
                  value={form.note}
                  onChange={e => setForm(prev => ({ ...prev, note: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
            </div>

            {/* Buttons */}
            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setSelectedBooking(null)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleComplete}
                disabled={!form.weight_kg || submitting}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
                  ${!form.weight_kg || submitting
                    ? 'bg-gray-300 cursor-not-allowed'
                    : 'bg-green-500 hover:bg-green-600'
                  }`}
              >
                {submitting ? 'กำลังบันทึก...' : 'บันทึกผล'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}