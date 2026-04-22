'use client'
import { useState } from 'react'
import { useWeights } from "../hooks/useWeights"
import WeightChart from "../components/WeightChart"

export default function ProgressPage() {
  const { weights, loading, addWeight, latest } = useWeights()
  const [form, setForm] = useState({
    weight_kg: '',
    body_fat_pct: '',
    muscle_mass_kg: '',
    note: ''
  })
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [showForm, setShowForm] = useState(false)

  const handleSubmit = async () => {
    if (!form.weight_kg) return
    setSubmitting(true)
    await addWeight({
      weight_kg:      parseFloat(form.weight_kg),
      body_fat_pct:   form.body_fat_pct   ? parseFloat(form.body_fat_pct)   : undefined,
      muscle_mass_kg: form.muscle_mass_kg ? parseFloat(form.muscle_mass_kg) : undefined,
      note:           form.note || undefined,
    })
    setForm({ weight_kg: '', body_fat_pct: '', muscle_mass_kg: '', note: '' })
    setSubmitting(false)
    setSuccess(true)
    setShowForm(false)
    setTimeout(() => setSuccess(false), 3000)
  }

  // เปรียบเทียบกับครั้งก่อน
  const prev = weights[1]
  const diff = latest && prev
    ? parseFloat((latest.weight_kg - prev.weight_kg).toFixed(1))
    : null

  // status ไขมัน
  const getFatStatus = (fat?: number | null) => {
    if (!fat) return null
    if (fat < 10) return { label: 'ต่ำมาก', color: 'text-blue-400', bg: 'bg-blue-900' }
    if (fat < 20) return { label: '✅ ดีมาก', color: 'text-green-400', bg: 'bg-green-900' }
    if (fat < 25) return { label: '🟡 ปกติ', color: 'text-yellow-400', bg: 'bg-yellow-900' }
    return { label: '🔴 สูงเกิน', color: 'text-red-400', bg: 'bg-red-900' }
  }
  const fatStatus = getFatStatus(latest?.body_fat_pct)

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-gray-400">
      กำลังโหลด...
    </div>
  )

  return (
    <div className="p-6 max-w-2xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-white">ความคืบหน้า</h1>
          <p className="text-sm text-gray-400 mt-1">บันทึกและติดตามสุขภาพของคุณ</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-sm font-medium transition active:scale-95"
        >
          + บันทึกวันนี้
        </button>
      </div>

      {/* Success */}
      {success && (
        <div className="mb-4 p-3 bg-green-900 border border-green-700 rounded-xl text-green-300 text-sm">
          ✅ บันทึกข้อมูลเรียบร้อยแล้ว
        </div>
      )}

      {/* ยังไม่มีข้อมูล */}
      {!latest && (
        <div className="text-center py-16 bg-gray-800 rounded-2xl border border-gray-700 mb-5">
          <p className="text-4xl mb-3">⚖️</p>
          <p className="text-gray-300 font-medium">ยังไม่มีข้อมูลน้ำหนัก</p>
          <p className="text-gray-500 text-sm mt-1">กด "บันทึกวันนี้" เพื่อเริ่มต้นได้เลย</p>
          <button
            onClick={() => setShowForm(true)}
            className="mt-4 px-5 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-sm font-medium transition"
          >
            + บันทึกครั้งแรก
          </button>
        </div>
      )}

      {/* Stats Cards */}
      {latest && (
        <div className="grid grid-cols-3 gap-3 mb-5">
          {/* น้ำหนัก */}
          <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
            <p className="text-xs text-gray-400 mb-1">⚖️ น้ำหนัก</p>
            <p className="text-2xl font-bold text-white">
              {latest.weight_kg}
              <span className="text-sm font-normal text-gray-400 ml-1">kg</span>
            </p>
            {diff !== null && (
              <p className={`text-xs mt-1 font-medium ${
                diff < 0 ? 'text-green-400' :
                diff > 0 ? 'text-red-400' : 'text-gray-400'
              }`}>
                {diff > 0 ? '▲' : diff < 0 ? '▼' : '—'} {Math.abs(diff)} kg จากครั้งก่อน
              </p>
            )}
          </div>

          {/* ไขมัน */}
          <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
            <p className="text-xs text-gray-400 mb-1">🔥 ไขมัน</p>
            <p className="text-2xl font-bold text-white">
              {latest.body_fat_pct ?? '-'}
              {latest.body_fat_pct && <span className="text-sm font-normal text-gray-400 ml-1">%</span>}
            </p>
            {fatStatus && (
              <span className={`text-xs mt-1 font-medium ${fatStatus.color}`}>
                {fatStatus.label}
              </span>
            )}
          </div>

          {/* กล้ามเนื้อ */}
          <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
            <p className="text-xs text-gray-400 mb-1">💪 กล้ามเนื้อ</p>
            <p className="text-2xl font-bold text-white">
              {latest.muscle_mass_kg ?? '-'}
              {latest.muscle_mass_kg && <span className="text-sm font-normal text-gray-400 ml-1">kg</span>}
            </p>
            {latest.muscle_mass_kg && (
              <p className="text-xs text-gray-400 mt-1">
                {((latest.muscle_mass_kg / latest.weight_kg) * 100).toFixed(1)}% ของน้ำหนัก
              </p>
            )}
          </div>
        </div>
      )}

      {/* Chart */}
      {weights.length > 1 && (
        <div className="bg-gray-800 rounded-xl p-5 border border-gray-700 mb-5">
          <p className="text-sm font-medium text-gray-300 mb-4">📈 กราฟพัฒนาการ</p>
          <WeightChart weights={weights} />
        </div>
      )}

      {/* ประวัติล่าสุด */}
      {weights.length > 0 && (
        <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
          <p className="text-sm font-medium text-gray-300 mb-4">🕐 ประวัติล่าสุด</p>
          <div className="flex flex-col gap-2">
            {weights.slice(0, 5).map((w, i) => (
              <div key={w.id} className={`flex items-center justify-between p-3 rounded-xl border text-sm
                ${i === 0
                  ? 'border-blue-700 bg-blue-900/30'
                  : 'border-gray-700'
                }`}>
                <div>
                  <p className="font-medium text-white">
                    {w.weight_kg} kg
                    {i === 0 && <span className="ml-2 text-xs text-blue-400">ล่าสุด</span>}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {new Date(w.recorded_at).toLocaleDateString('th-TH', {
                      day: 'numeric', month: 'short', year: 'numeric'
                    })}
                  </p>
                </div>
                <div className="text-right">
                  {w.body_fat_pct && (
                    <p className="text-xs text-gray-400">ไขมัน {w.body_fat_pct}%</p>
                  )}
                  {w.muscle_mass_kg && (
                    <p className="text-xs text-gray-400">กล้ามเนื้อ {w.muscle_mass_kg} kg</p>
                  )}
                  {w.note && (
                    <p className="text-xs text-gray-500 italic">"{w.note}"</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal บันทึก */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-gray-800 rounded-2xl p-6 w-full max-w-sm border border-gray-700 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-white">บันทึกข้อมูลวันนี้</h3>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-white text-xl">×</button>
            </div>

            <div className="flex flex-col gap-4">
              {/* น้ำหนัก — สำคัญที่สุด */}
              <div>
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">
                  ⚖️ น้ำหนัก (kg) <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="เช่น 70.5"
                  value={form.weight_kg}
                  onChange={e => setForm(prev => ({ ...prev, weight_kg: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl border border-gray-600 bg-gray-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 placeholder:text-gray-500"
                />
              </div>

              {/* ไขมัน + กล้ามเนื้อ */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">🔥 ไขมัน (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="เช่น 20.0"
                    value={form.body_fat_pct}
                    onChange={e => setForm(prev => ({ ...prev, body_fat_pct: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-600 bg-gray-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 placeholder:text-gray-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">💪 กล้ามเนื้อ (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="เช่น 55.0"
                    value={form.muscle_mass_kg}
                    onChange={e => setForm(prev => ({ ...prev, muscle_mass_kg: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-600 bg-gray-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 placeholder:text-gray-500"
                  />
                </div>
              </div>

              {/* หมายเหตุ */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">📝 หมายเหตุ</label>
                <input
                  type="text"
                  placeholder="เช่น หลังออกกำลังกาย"
                  value={form.note}
                  onChange={e => setForm(prev => ({ ...prev, note: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-600 bg-gray-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 placeholder:text-gray-500"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setShowForm(false)}
                className="flex-1 py-2.5 rounded-xl border border-gray-600 text-gray-400 text-sm hover:bg-gray-700 transition"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleSubmit}
                disabled={!form.weight_kg || submitting}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
                  ${!form.weight_kg || submitting
                    ? 'bg-gray-600 cursor-not-allowed'
                    : 'bg-blue-500 hover:bg-blue-600'
                  }`}
              >
                {submitting ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}