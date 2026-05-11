'use client'
import { useState } from 'react'
import { useGoals } from '../hooks/useGoals'
import { analyzeGoal } from '../lib/goalAnalysis'
import { Target, Check, TrendingDown, TrendingUp, Dumbbell, CheckCircle2 } from 'lucide-react'
import LoadingSpinner from '../components/LoadingSpinner'
import StatCard from '../components/StatCard'

// ประเภทของ goalType ที่รองรับในระบบ (หรือว่าง '' ถ้ายังไม่ได้เลือก)
type GoalType = 'lose_weight' | 'gain_weight' | 'gain_muscle' | ''

// รายการประเภทเป้าหมายทั้งหมด พร้อมสีและไอคอนที่ใช้แสดงผล
const GOAL_TYPES = [
  {
    key: 'lose_weight' as GoalType,
    label: 'ลดน้ำหนัก',
    desc: 'ลดไขมัน ลดน้ำหนักตัว',
    icon: <TrendingDown size={22} />,
    color: 'text-orange-500',
    bg: 'bg-orange-50 dark:bg-orange-900/20',
    border: 'border-orange-400',
    activeBg: 'bg-orange-500',
    unit: 'kg',
    titlePrefix: 'ลดน้ำหนัก',
  },
  {
    key: 'gain_weight' as GoalType,
    label: 'เพิ่มน้ำหนัก',
    desc: 'เพิ่มน้ำหนักตัวให้ได้ตามเป้า',
    icon: <TrendingUp size={22} />,
    color: 'text-blue-500',
    bg: 'bg-blue-50 dark:bg-blue-900/20',
    border: 'border-blue-400',
    activeBg: 'bg-blue-500',
    unit: 'kg',
    titlePrefix: 'เพิ่มน้ำหนัก',
  },
  {
    key: 'gain_muscle' as GoalType,
    label: 'เพิ่มกล้ามเนื้อ',
    desc: 'เพิ่มมวลกล้ามเนื้อ',
    icon: <Dumbbell size={22} />,
    color: 'text-purple-500',
    bg: 'bg-purple-50 dark:bg-purple-900/20',
    border: 'border-purple-400',
    activeBg: 'bg-purple-500',
    unit: 'kg',
    titlePrefix: 'เพิ่มกล้ามเนื้อ',
  },
]

// กำหนดสีและป้ายกำกับสำหรับแต่ละสถานะของเป้าหมาย
const statusConfig = {
  on_track:  { color: 'text-green-500',  bg: 'bg-green-500',  label: 'กำลังดี',     border: 'border-green-200 dark:border-green-700' },
  at_risk:   { color: 'text-yellow-500', bg: 'bg-yellow-500', label: 'ต้องเร่ง',    border: 'border-yellow-200 dark:border-yellow-700' },
  overdue:   { color: 'text-red-500',    bg: 'bg-red-500',    label: 'เลยกำหนด',   border: 'border-red-200 dark:border-red-700' },
  completed: { color: 'text-blue-500',   bg: 'bg-blue-500',   label: 'สำเร็จแล้ว', border: 'border-blue-200 dark:border-blue-700' },
}


export default function GoalPage() {
  // ดึงข้อมูลเป้าหมายและฟังก์ชันจัดการจาก hook
  const { goals, loading, addGoal, updateProgress } = useGoals()

  // state สำหรับแสดง/ซ่อน modal เพิ่มเป้าหมาย
  const [showForm, setShowForm] = useState(false)

  // state สำหรับประเภทเป้าหมายที่เลือกใน modal
  const [goalType, setGoalType] = useState<GoalType>('')

  // state สำหรับ inline edit ความคืบหน้า — เก็บ id ของเป้าหมายที่กำลังแก้ไข
  const [editGoalId, setEditGoalId] = useState<string | null>(null)
  const [editValue, setEditValue]   = useState('')

  // state สำหรับสถานะการบันทึก modal
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess]       = useState(false)
  const [formError, setFormError]   = useState('')

  // ข้อมูลในฟอร์มเพิ่มเป้าหมายใหม่
  const [form, setForm] = useState({
    title:         '',
    start_value:   '',
    current_value: '',
    target_value:  '',
    unit:          'kg',
    deadline:      '',
  })

  // เมื่อผู้ใช้เลือกประเภทเป้าหมาย ให้อัปเดต goalType และตั้งค่า title + unit อัตโนมัติ
  const selectGoalType = (key: GoalType) => {
    const selectedType = GOAL_TYPES.find(g => g.key === key)
    if (!selectedType) return
    setGoalType(key)
    setForm(prev => ({ ...prev, title: selectedType.titlePrefix, unit: selectedType.unit }))
  }

  // รีเซ็ต modal กลับสู่สถานะเริ่มต้น
  const closeForm = () => {
    setShowForm(false)
    setGoalType('')
    setFormError('')
    setForm({ title: '', start_value: '', current_value: '', target_value: '', unit: 'kg', deadline: '' })
  }

  // บันทึกเป้าหมายใหม่ไปยังฐานข้อมูลผ่าน hook
  const handleAddGoal = async () => {
    // ตรวจสอบว่ากรอกข้อมูลครบก่อนบันทึก
    if (!goalType || !form.title || !form.start_value || !form.target_value || !form.deadline) return

    setSubmitting(true)
    setFormError('')

    const result = await addGoal({
      title:         form.title,
      start_value:   parseFloat(form.start_value),
      // ถ้าไม่ได้กรอก current_value ให้ใช้ start_value แทน
      current_value: parseFloat(form.current_value || form.start_value),
      target_value:  parseFloat(form.target_value),
      unit:          form.unit,
      deadline:      form.deadline,
    })

    setSubmitting(false)

    // แสดงข้อผิดพลาดถ้าบันทึกไม่สำเร็จ
    if (result?.error) {
      console.error('Goal insert error:', result.error)
      setFormError(`Error: ${result.error.message}`)
      return
    }

    // ปิด modal และแสดงข้อความสำเร็จ 3 วินาที
    closeForm()
    setSuccess(true)
    setTimeout(() => setSuccess(false), 3000)
  }

  // อัปเดตค่าความคืบหน้าของเป้าหมายที่เลือก แล้วออกจากโหมดแก้ไข
  const handleUpdateProgress = async (goalId: string) => {
    if (!editValue) return
    await updateProgress(goalId, parseFloat(editValue))
    setEditGoalId(null)
    setEditValue('')
  }

  // แสดง spinner ระหว่างโหลดข้อมูลเป้าหมาย
  if (loading) return <LoadingSpinner />

  // แยกเป้าหมายที่ยังดำเนินอยู่ กับที่สำเร็จแล้ว
  const activeGoals    = goals.filter(g => !g.is_completed)
  const completedGoals = goals.filter(g => g.is_completed)

  return (
   <div className="p-6 max-w-6xl mx-auto">

      {/* ส่วนหัวหน้า: ชื่อหน้าและปุ่มเพิ่มเป้าหมาย */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Goal Tracking</h1>
          <p className="text-sm text-gray-400 mt-1">ติดตามเป้าหมายและวิเคราะห์ความคืบหน้า</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl text-sm font-medium transition active:scale-95"
        >
          + ตั้งเป้าหมาย
        </button>
      </div>

      {/* แถบแจ้งเตือนเมื่อเพิ่มเป้าหมายสำเร็จ */}
      {success && (
        <div className="mb-4 flex items-center gap-3 px-4 py-3 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-700 rounded-xl text-sm">
          <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0" />
          <span className="text-emerald-700 dark:text-emerald-300">ตั้งเป้าหมายใหม่เรียบร้อยแล้วครับ</span>
        </div>
      )}

      {/* สรุปสถิติ: จำนวนเป้าหมายทั้งหมด / กำลังดำเนินการ / สำเร็จ */}
      {goals.length > 0 && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            { label: 'เป้าหมายทั้งหมด', value: goals.length,          color: 'text-gray-800 dark:text-white', icon: <Target size={18} />,       iconBg: 'bg-gray-100 dark:bg-gray-700',           iconColor: 'text-gray-500' },
            { label: 'กำลังดำเนินการ',  value: activeGoals.length,    color: 'text-yellow-500',               icon: <TrendingUp size={18} />,    iconBg: 'bg-yellow-50 dark:bg-yellow-900/30',     iconColor: 'text-yellow-500' },
            { label: 'สำเร็จแล้ว',      value: completedGoals.length, color: 'text-green-500',                icon: <CheckCircle2 size={18} />,  iconBg: 'bg-green-50 dark:bg-green-900/30',       iconColor: 'text-green-500' },
          ].map(item => (
            <StatCard key={item.label} {...item} valueColor={item.color} />
          ))}
        </div>
      )}

      {/* กรณีที่ยังไม่มีเป้าหมายเลย: แสดงหน้าว่างพร้อมปุ่มเริ่มต้น */}
      {activeGoals.length === 0 && completedGoals.length === 0 ? (
        <div className="text-center py-20 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
          <Target size={48} className="mx-auto mb-4 text-gray-300" />
          <p className="text-gray-500 dark:text-gray-400 text-sm mb-4">ยังไม่มีเป้าหมาย</p>
          <button
            onClick={() => setShowForm(true)}
            className="px-5 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl text-sm font-medium transition active:scale-95"
          >
            + ตั้งเป้าหมายแรก
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">

          {/* รายการเป้าหมายที่กำลังดำเนินการอยู่ */}
          {activeGoals.map(goal => {
            // วิเคราะห์สถานะและความคืบหน้าของเป้าหมาย
            const analysis = analyzeGoal(goal)

            // ดึงการตั้งค่าสีและป้ายกำกับตามสถานะ
            const statusStyle = statusConfig[analysis.status]

            // ตรวจสอบว่ากำลังแก้ไขเป้าหมายนี้อยู่หรือเปล่า
            const isEditing = editGoalId === goal.id

            return (
              <div key={goal.id}
                className={`bg-white dark:bg-gray-800 rounded-2xl p-5 border shadow-sm ${statusStyle.border}`}>

                {/* ชื่อเป้าหมายและป้ายสถานะ */}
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
                    {statusStyle.label}
                  </span>
                </div>

                {/* แถบความคืบหน้า แสดงเป็น % จากค่าปัจจุบัน/เป้าหมาย */}
                <div className="mb-3">
                  <div className="flex justify-between text-xs text-gray-400 mb-1.5">
                    <span>{goal.current_value} {goal.unit}</span>
                    <span className={`font-semibold ${statusStyle.color}`}>
                      {analysis.progress_pct}%
                    </span>
                    <span>{goal.target_value} {goal.unit}</span>
                  </div>
                  <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-3 overflow-hidden">
                    <div
                      className={`h-3 rounded-full transition-all duration-500 ${statusStyle.bg}`}
                      style={{ width: `${Math.min(analysis.progress_pct, 100)}%` }}
                    />
                  </div>
                </div>

                {/* ส่วนล่าง: สรุปวิเคราะห์ และปุ่มอัปเดตความคืบหน้า */}
                <div className="flex items-center justify-between">
                  <p className={`text-xs font-medium ${statusStyle.color}`}>
                    {analysis.status_label}
                  </p>
                  <div className="flex items-center gap-2">
                    <p className="text-xs text-gray-400">
                      ควรทำได้ {analysis.expected_pct}% ณ วันนี้
                    </p>

                    {/* ปุ่มและฟอร์ม inline สำหรับอัปเดตค่าปัจจุบัน */}
                    {!isEditing ? (
                      // แสดงปุ่ม "อัปเดต" เมื่อไม่ได้อยู่ในโหมดแก้ไข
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
                      // แสดง input + ปุ่มบันทึก/ยกเลิก เมื่ออยู่ในโหมดแก้ไข
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.1"
                          value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          className="w-20 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-400"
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

                {/* แสดงค่าเริ่มต้น / ปัจจุบัน / เป้าหมาย เพื่อเปรียบเทียบ */}
                <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700 flex justify-between text-xs text-gray-400">
                  <span>เริ่มต้น: {goal.start_value} {goal.unit}</span>
                  <span>ปัจจุบัน: <strong className="text-gray-600 dark:text-gray-300">{goal.current_value} {goal.unit}</strong></span>
                  <span>เป้าหมาย: {goal.target_value} {goal.unit}</span>
                </div>
              </div>
            )
          })}

          {/* รายการเป้าหมายที่สำเร็จแล้ว (แสดงโปร่งใส 70%) */}
          {completedGoals.length > 0 && (
            <div>
              <p className="text-xs text-gray-400 mb-3 mt-2">สำเร็จแล้ว ({completedGoals.length})</p>
              {completedGoals.map(goal => (
                <div key={goal.id}
                  className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700 opacity-70 flex items-center gap-4 mb-3">
                  <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center text-green-500 flex-shrink-0">
                    <Check size={16} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{goal.title}</p>
                    <p className="text-xs text-gray-400">{goal.target_value} {goal.unit}</p>
                    {goal.completed_at && (
                      <p className="text-xs text-green-500 mt-0.5">
                        สำเร็จเมื่อ {new Date(goal.completed_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    )}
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

      {/* Modal ตั้งเป้าหมายใหม่ — แสดงเมื่อ showForm = true */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-xl">

            {/* หัว modal */}
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-gray-800 dark:text-white text-base">ตั้งเป้าหมายใหม่</h3>
              <button onClick={closeForm} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>

            <div className="flex flex-col gap-4">

              {/* ขั้นตอนที่ 1: เลือกประเภทเป้าหมาย */}
              <div>
                <label className="text-xs text-gray-400 mb-2 block">ประเภทเป้าหมาย *</label>
                <div className="grid grid-cols-3 gap-2">
                  {GOAL_TYPES.map(gt => {
                    // ปุ่มที่เลือกแล้วจะแสดงสีพื้นหลัง (activeBg) ปุ่มอื่นแสดงกรอบสี
                    const isSelected = goalType === gt.key
                    return (
                      <button
                        key={gt.key}
                        type="button"
                        onClick={() => selectGoalType(gt.key)}
                        className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all
                          ${isSelected
                            ? `${gt.activeBg} border-transparent text-white`
                            : `${gt.bg} ${gt.border} ${gt.color} hover:opacity-80`
                          }`}
                      >
                        {gt.icon}
                        <span className="text-xs font-semibold">{gt.label}</span>
                        <span className={`text-[10px] leading-tight text-center ${isSelected ? 'text-white/80' : 'text-gray-400'}`}>
                          {gt.desc}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* ขั้นตอนที่ 2: กรอกชื่อเป้าหมาย */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">ชื่อเป้าหมาย *</label>
                <input
                  type="text"
                  placeholder="เช่น ลดน้ำหนัก 5 กิโล"
                  value={form.title}
                  onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>

              {/* ขั้นตอนที่ 3: กรอกค่าเริ่มต้น เป้าหมาย และหน่วย */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">ค่าเริ่มต้น *</label>
                  <input
                    type="number" step="0.1"
                    placeholder="75"
                    value={form.start_value}
                    // เมื่อเปลี่ยน start_value ให้ sync current_value ด้วย (ค่าเริ่มต้น = ปัจจุบัน)
                    onChange={e => setForm(prev => ({ ...prev, start_value: e.target.value, current_value: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">เป้าหมาย *</label>
                  <input
                    type="number" step="0.1"
                    placeholder="70"
                    value={form.target_value}
                    onChange={e => setForm(prev => ({ ...prev, target_value: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">หน่วย</label>
                  <div className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-100 dark:bg-gray-600 text-gray-500 dark:text-gray-300 px-3 py-2 text-sm text-center font-medium">
                    kg
                  </div>
                </div>
              </div>

              {/* ขั้นตอนที่ 4: เลือกวันกำหนดเส้นตาย */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">กำหนดเวลา *</label>
                <input
                  type="date"
                  min={new Date().toISOString().split('T')[0]}
                  value={form.deadline}
                  onChange={e => setForm(prev => ({ ...prev, deadline: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>

              {/* Preview: แสดงความต่างของค่าให้ผู้ใช้เห็นก่อนบันทึก */}
              {form.start_value && form.target_value && (
                <div className="p-3 bg-green-50 dark:bg-green-900 rounded-xl border border-green-200 dark:border-green-700">
                  <p className="text-xs text-green-600 dark:text-green-300">
                    ต้องเปลี่ยนจาก <strong>{form.start_value}</strong> → <strong>{form.target_value} {form.unit}</strong>
                    {' '}(ต่างกัน {Math.abs(parseFloat(form.target_value || '0') - parseFloat(form.start_value || '0')).toFixed(1)} {form.unit})
                  </p>
                </div>
              )}
            </div>

            {/* แสดงข้อผิดพลาดจาก Supabase ถ้ามี */}
            {formError && (
              <div className="mt-3 px-3 py-2 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-lg text-red-600 dark:text-red-400 text-xs">
                {formError}
              </div>
            )}

            {/* ปุ่มยกเลิก / บันทึก — ปุ่มบันทึกจะ disable ถ้าข้อมูลไม่ครบ */}
            <div className="flex gap-3 mt-4">
              <button
                onClick={closeForm}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-500 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleAddGoal}
                disabled={!goalType || !form.title || !form.start_value || !form.target_value || !form.deadline || submitting}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
                  ${!goalType || !form.title || !form.start_value || !form.target_value || !form.deadline || submitting
                    ? 'bg-gray-300 cursor-not-allowed'
                    : 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700'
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
