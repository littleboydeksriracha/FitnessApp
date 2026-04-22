'use client'
import { useState } from 'react'
import { useGoals } from '../hooks/useGoals'
import { analyzeGoal } from '../lib/goalAnalysis'

const statusConfig = {
  on_track:  { color: 'text-green-500',  bg: 'bg-green-500',  label: 'กำลังดี',     border: 'border-green-200 dark:border-green-700' },
  at_risk:   { color: 'text-yellow-500', bg: 'bg-yellow-500', label: 'ต้องเร่ง',    border: 'border-yellow-200 dark:border-yellow-700' },
  overdue:   { color: 'text-red-500',    bg: 'bg-red-500',    label: 'เลยกำหนด',   border: 'border-red-200 dark:border-red-700' },
  completed: { color: 'text-blue-500',   bg: 'bg-blue-500',   label: 'สำเร็จแล้ว', border: 'border-blue-200 dark:border-blue-700' },
}

const unitOptions = ['kg', 'cm', 'ครั้ง', '%', 'นาที', 'กม.']

export default function GoalPage() {
  const { goals, loading, addGoal, updateProgress } = useGoals()
  const [showForm, setShowForm]           = useState(false)
  const [editGoalId, setEditGoalId]       = useState<string | null>(null)
  const [editValue, setEditValue]         = useState('')
  const [submitting, setSubmitting]       = useState(false)
  const [success, setSuccess]             = useState(false)

  const [form, setForm] = useState({
    title: '',
    start_value: '',
    current_value: '',
    target_value: '',
    unit: 'kg',
    deadline: '',
  })

  const handleAddGoal = async () => {
    if (!form.title || !form.start_value || !form.target_value || !form.deadline) return
    setSubmitting(true)

    await addGoal({
      title:         form.title,
      start_value:   parseFloat(form.start_value),
      current_value: parseFloat(form.current_value || form.start_value),
      target_value:  parseFloat(form.target_value),
      unit:          form.unit,
      deadline:      form.deadline,
    })

    setForm({ title: '', start_value: '', current_value: '', target_value: '', unit: 'kg', deadline: '' })
    setShowForm(false)
    setSubmitting(false)
    setSuccess(true)
    setTimeout(() => setSuccess(false), 3000)
  }

  const handleUpdateProgress = async (goalId: string) => {
    if (!editValue) return
    await updateProgress(goalId, parseFloat(editValue))
    setEditGoalId(null)
    setEditValue('')
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-gray-400">
      กำลังโหลด...
    </div>
  )

  const activeGoals    = goals.filter(g => !g.is_completed)
  const completedGoals = goals.filter(g => g.is_completed)

  return (
   <div className="p-6 max-w-6xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-white">Goal Tracking</h1>
          <p className="text-sm text-gray-400 mt-1">ติดตามเป้าหมายและวิเคราะห์ความคืบหน้า</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-xl text-sm font-medium transition active:scale-95"
        >
          + ตั้งเป้าหมาย
        </button>
      </div>

      {/* Success */}
      {success && (
        <div className="mb-4 p-3 bg-green-50 dark:bg-green-900 border border-green-200 dark:border-green-700 rounded-xl text-green-600 dark:text-green-300 text-sm">
          ตั้งเป้าหมายใหม่เรียบร้อยแล้วครับ
        </div>
      )}

      {/* Stats */}
      {goals.length > 0 && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            { label: 'เป้าหมายทั้งหมด', value: goals.length,          color: 'text-gray-600 dark:text-gray-300' },
            { label: 'กำลังดำเนินการ',  value: activeGoals.length,    color: 'text-yellow-500' },
            { label: 'สำเร็จแล้ว',      value: completedGoals.length, color: 'text-green-500' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm">
              <p className="text-xs text-gray-400 mb-1">{label}</p>
              <p className={`text-3xl font-semibold ${color}`}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Active Goals */}
      {activeGoals.length === 0 && completedGoals.length === 0 ? (
        <div className="text-center py-20 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700">
          <p className="text-5xl mb-4">🎯</p>
          <p className="text-gray-500 dark:text-gray-400 text-sm mb-4">ยังไม่มีเป้าหมาย</p>
          <button
            onClick={() => setShowForm(true)}
            className="px-5 py-2 bg-green-500 hover:bg-green-600 text-white rounded-xl text-sm transition"
          >
            + ตั้งเป้าหมายแรก
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Active */}
          {activeGoals.map(goal => {
            const analysis = analyzeGoal(goal)
            const sc = statusConfig[analysis.status]
            const isEditing = editGoalId === goal.id

            return (
              <div key={goal.id}
                className={`bg-white dark:bg-gray-800 rounded-xl p-5 border shadow-sm ${sc.border}`}>

                {/* Title + Status */}
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <h3 className="font-semibold text-gray-800 dark:text-white">{goal.title}</h3>
                    <p className="text-xs text-gray-400 mt-0.5">
                      กำหนด {new Date(goal.deadline).toLocaleDateString('th-TH')}
                    </p>
                  </div>
                  <span className={`text-xs px-3 py-1 rounded-full font-medium flex-shrink-0
                    ${analysis.status === 'on_track'  ? 'bg-green-100 dark:bg-green-900 text-green-600'  : ''}
                    ${analysis.status === 'at_risk'   ? 'bg-yellow-100 dark:bg-yellow-900 text-yellow-600' : ''}
                    ${analysis.status === 'overdue'   ? 'bg-red-100 dark:bg-red-900 text-red-500'    : ''}
                    ${analysis.status === 'completed' ? 'bg-blue-100 dark:bg-blue-900 text-blue-500'  : ''}
                  `}>
                    {sc.label}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="mb-3">
                  <div className="flex justify-between text-xs text-gray-400 mb-1.5">
                    <span>{goal.current_value} {goal.unit}</span>
                    <span className={`font-semibold ${sc.color}`}>
                      {analysis.progress_pct}%
                    </span>
                    <span>{goal.target_value} {goal.unit}</span>
                  </div>
                  <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-3 overflow-hidden">
                    <div
                      className={`h-3 rounded-full transition-all duration-500 ${sc.bg}`}
                      style={{ width: `${Math.min(analysis.progress_pct, 100)}%` }}
                    />
                  </div>
                </div>

                {/* Analysis */}
                <div className="flex items-center justify-between">
                  <p className={`text-xs font-medium ${sc.color}`}>
                    {analysis.status_label}
                  </p>
                  <div className="flex items-center gap-2">
                    <p className="text-xs text-gray-400">
                      ควรทำได้ {analysis.expected_pct}% ณ วันนี้
                    </p>

                    {/* Update Progress */}
                    {!isEditing ? (
                      <button
                        onClick={() => {
                          setEditGoalId(goal.id)
                          setEditValue(String(goal.current_value))
                        }}
                        className="text-xs px-3 py-1 rounded-lg border border-gray-200 dark:border-gray-600 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
                      >
                        อัปเดต
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.1"
                          value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          className="w-20 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-2 py-1 focus:outline-none focus:ring-2 focus:ring-green-400"
                          autoFocus
                        />
                        <span className="text-xs text-gray-400">{goal.unit}</span>
                        <button
                          onClick={() => handleUpdateProgress(goal.id)}
                          className="text-xs px-2 py-1 bg-green-500 text-white rounded-lg hover:bg-green-600 transition"
                        >
                          บันทึก
                        </button>
                        <button
                          onClick={() => { setEditGoalId(null); setEditValue('') }}
                          className="text-xs text-gray-400 hover:text-gray-600"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Start → Current → Target visual */}
                <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700 flex justify-between text-xs text-gray-400">
                  <span>เริ่มต้น: {goal.start_value} {goal.unit}</span>
                  <span>ปัจจุบัน: <strong className="text-gray-600 dark:text-gray-300">{goal.current_value} {goal.unit}</strong></span>
                  <span>เป้าหมาย: {goal.target_value} {goal.unit}</span>
                </div>
              </div>
            )
          })}

          {/* Completed Goals */}
          {completedGoals.length > 0 && (
            <div>
              <p className="text-xs text-gray-400 mb-3 mt-2">สำเร็จแล้ว ({completedGoals.length})</p>
              {completedGoals.map(goal => (
                <div key={goal.id}
                  className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700 opacity-70 flex items-center gap-4 mb-3">
                  <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center text-green-500 flex-shrink-0">
                    ✓
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{goal.title}</p>
                    <p className="text-xs text-gray-400">{goal.target_value} {goal.unit}</p>
                  </div>
                  <span className="text-xs px-2 py-1 bg-green-100 dark:bg-green-900 text-green-600 rounded-full">
                    100%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal ตั้งเป้าหมาย */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-xl">

            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-gray-800 dark:text-white text-base">ตั้งเป้าหมายใหม่</h3>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>

            <div className="flex flex-col gap-4">

              {/* ชื่อเป้าหมาย */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">ชื่อเป้าหมาย *</label>
                <input
                  type="text"
                  placeholder="เช่น ลดน้ำหนัก 5 กิโล"
                  value={form.title}
                  onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
                />
              </div>

              {/* ค่าและหน่วย */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">ค่าเริ่มต้น *</label>
                  <input
                    type="number" step="0.1"
                    placeholder="75"
                    value={form.start_value}
                    onChange={e => setForm(prev => ({ ...prev, start_value: e.target.value, current_value: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">เป้าหมาย *</label>
                  <input
                    type="number" step="0.1"
                    placeholder="70"
                    value={form.target_value}
                    onChange={e => setForm(prev => ({ ...prev, target_value: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">หน่วย</label>
                  <select
                    value={form.unit}
                    onChange={e => setForm(prev => ({ ...prev, unit: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
                  >
                    {unitOptions.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              </div>

              {/* กำหนดเวลา */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">กำหนดเวลา *</label>
                <input
                  type="date"
                  min={new Date().toISOString().split('T')[0]}
                  value={form.deadline}
                  onChange={e => setForm(prev => ({ ...prev, deadline: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
                />
              </div>

              {/* Preview */}
              {form.start_value && form.target_value && (
                <div className="p-3 bg-green-50 dark:bg-green-900 rounded-xl border border-green-200 dark:border-green-700">
                  <p className="text-xs text-green-600 dark:text-green-300">
                    ต้องเปลี่ยนจาก <strong>{form.start_value}</strong> → <strong>{form.target_value} {form.unit}</strong>
                    {' '}(ต่างกัน {Math.abs(parseFloat(form.target_value || '0') - parseFloat(form.start_value || '0')).toFixed(1)} {form.unit})
                  </p>
                </div>
              )}
            </div>

            {/* Buttons */}
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowForm(false)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-500 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleAddGoal}
                disabled={!form.title || !form.start_value || !form.target_value || !form.deadline || submitting}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
                  ${!form.title || !form.start_value || !form.target_value || !form.deadline || submitting
                    ? 'bg-gray-300 cursor-not-allowed'
                    : 'bg-green-500 hover:bg-green-600'
                  }`}
              >
                {submitting ? 'กำลังบันทึก...' : 'ตั้งเป้าหมาย'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}