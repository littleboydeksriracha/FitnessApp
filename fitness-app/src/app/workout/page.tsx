'use client'
import { useState } from 'react'
import { useWorkoutLogs } from '../hooks/useWorkoutLogs'
import { Dumbbell, ChevronUp, ChevronDown, Plus, Pencil, Flame, TrendingUp, X, Minus, UserCheck, Play, Trash2 } from 'lucide-react'
import LoadingSpinner from '../components/LoadingSpinner'

// ─────────────────────────────────────────────────────────────
// ExerciseForm: โครงสร้างข้อมูลของท่าออกกำลังกายแต่ละท่า
// ใช้เป็น string ทั้งหมดเพื่อง่ายต่อการผูกกับ input
// ─────────────────────────────────────────────────────────────
type ExerciseForm = {
  exercise_name: string
  sets: string
  reps: string
  weight_kg: string
}

// blankExercise: สร้าง object ท่าออกกำลังกายเปล่า ใช้เป็นค่าเริ่มต้น
const blankExercise = (): ExerciseForm => ({ exercise_name: '', sets: '3', reps: '10', weight_kg: '' })

// SESSION_TYPES: ชื่อประเภท session สำเร็จรูป ให้กดเลือกได้เลย
const SESSION_TYPES = ['วันดันหน้าอก', 'วันดึงหลัง', 'วันขา', 'แกนกลางลำตัว', 'คาร์ดิโอ', 'ยืดเหยียด']

// ─────────────────────────────────────────────────────────────
// ExerciseCard: การ์ดแสดงและแก้ไขท่าออกกำลังกาย 1 ท่า
// - ช่องชื่อท่า
// - ปุ่ม +/- สำหรับเซตและครั้ง (ผ่าน step function)
// - ช่องน้ำหนัก
// - แสดง volume preview (เซต × ครั้ง × kg) ถ้ากรอกครบ
// ─────────────────────────────────────────────────────────────
function ExerciseCard({
  ex, idx, total,
  onChange, onRemove,
}: {
  ex: ExerciseForm
  idx: number
  total: number
  onChange: (field: keyof ExerciseForm, val: string) => void
  onRemove: () => void
}) {
  // ─────────────────────────────────────────────────────────
  // vol: คำนวณ volume ของท่านี้ = sets × reps × weight_kg
  // ถ้ายังกรอกไม่ครบ (มีค่าว่าง) ให้ vol เป็น null (ไม่แสดง)
  // ─────────────────────────────────────────────────────────
  const vol = ex.sets && ex.reps && ex.weight_kg
    ? Number(ex.sets) * Number(ex.reps) * Number(ex.weight_kg)
    : null

  // ─────────────────────────────────────────────────────────
  // step: เพิ่ม (delta=+1) หรือลด (delta=-1) ค่าของ sets หรือ reps
  // ป้องกันไม่ให้ต่ำกว่า 1
  // ─────────────────────────────────────────────────────────
  const step = (field: 'sets' | 'reps', delta: number) => {
    const currentValue = parseInt(ex[field] || '0') + delta
    if (currentValue >= 1) onChange(field, String(currentValue))
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
      {/* Header ของการ์ด: หมายเลขท่า + ปุ่มลบ (แสดงเฉพาะถ้ามีมากกว่า 1 ท่า) */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-orange-500 flex items-center justify-center text-white text-xs font-bold">
            {idx + 1}
          </span>
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">ท่าที่ {idx + 1}</span>
        </div>
        {total > 1 && (
          <button onClick={onRemove}
            className="flex items-center gap-1 text-[11px] text-red-400 hover:text-red-500 transition px-2 py-0.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30">
            <X size={11} /> ลบ
          </button>
        )}
      </div>

      <div className="p-4 flex flex-col gap-3">
        {/* ช่องชื่อท่าออกกำลังกาย */}
        <div>
          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5 block">
            ชื่อท่าออกกำลังกาย <span className="text-red-400">*</span>
          </label>
          <input type="text"
            value={ex.exercise_name}
            onChange={e => onChange('exercise_name', e.target.value)}
            placeholder="เช่น Squat, Bench Press, Deadlift..."
            className="w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent transition placeholder:text-gray-300 dark:placeholder:text-gray-500" />
        </div>

        {/* เซต / ครั้ง / น้ำหนัก: แบ่งเป็น 3 คอลัมน์ */}
        <div className="grid grid-cols-3 gap-3">

          {/* จำนวนเซต: มีปุ่ม +/- ทั้งสองฝั่ง */}
          <div>
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5 block">
              เซต <span className="font-normal text-gray-400">(ชุด)</span>
            </label>
            <div className="flex items-center gap-1">
              <button onClick={() => step('sets', -1)}
                className="w-7 h-8 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-600 flex items-center justify-center transition flex-shrink-0">
                <Minus size={12} />
              </button>
              <input type="number" min={1}
                value={ex.sets}
                onChange={e => onChange('sets', e.target.value)}
                className="flex-1 min-w-0 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-1 py-1.5 text-sm text-center font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
              <button onClick={() => step('sets', 1)}
                className="w-7 h-8 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-600 flex items-center justify-center transition flex-shrink-0">
                <Plus size={12} />
              </button>
            </div>
          </div>

          {/* จำนวนครั้งต่อเซต */}
          <div>
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5 block">
              ครั้ง <span className="font-normal text-gray-400">(ต่อเซต)</span>
            </label>
            <div className="flex items-center gap-1">
              <button onClick={() => step('reps', -1)}
                className="w-7 h-8 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-600 flex items-center justify-center transition flex-shrink-0">
                <Minus size={12} />
              </button>
              <input type="number" min={1}
                value={ex.reps}
                onChange={e => onChange('reps', e.target.value)}
                className="flex-1 min-w-0 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-1 py-1.5 text-sm text-center font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
              <button onClick={() => step('reps', 1)}
                className="w-7 h-8 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-600 flex items-center justify-center transition flex-shrink-0">
                <Plus size={12} />
              </button>
            </div>
          </div>

          {/* น้ำหนัก (กก.) */}
          <div>
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5 block">
              น้ำหนัก <span className="font-normal text-gray-400">(กก.)</span>
            </label>
            <div className="relative">
              <input type="number" step="0.5" min={0}
                value={ex.weight_kg}
                onChange={e => onChange('weight_kg', e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-1.5 pr-8 text-sm font-semibold text-center focus:outline-none focus:ring-2 focus:ring-orange-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 pointer-events-none">kg</span>
            </div>
          </div>
        </div>

        {/* Volume preview: แสดงเมื่อกรอกครบทั้ง sets, reps, weight_kg */}
        {vol !== null && (
          <div className="flex items-center gap-1.5 text-[11px] text-orange-500 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20 rounded-lg px-3 py-1.5">
            <Flame size={11} />
            <span>{ex.sets} เซต × {ex.reps} ครั้ง × {ex.weight_kg} kg</span>
            <span className="ml-auto font-bold">= {vol.toLocaleString()} kg volume</span>
          </div>
        )}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// WorkoutModal: popup ฟอร์มบันทึก/แก้ไข workout session
// ใช้ร่วมกันสำหรับทั้ง "สร้างใหม่" และ "แก้ไข" โดยส่ง title ต่างกัน
// - เลือก/พิมพ์ชื่อ session
// - พิมพ์หมายเหตุ
// - เพิ่ม/ลบ/แก้ไข ExerciseCard
// - แสดง totalVol รวมทุกท่า
// ─────────────────────────────────────────────────────────────
function WorkoutModal({
  title: modalTitle,
  sessionTitle, setSessionTitle,
  notes, setNotes,
  exercises, setExercises,
  updateExercise,
  onSubmit, onClose,
  submitting,
}: {
  title: string
  sessionTitle: string; setSessionTitle: (v: string) => void
  notes: string; setNotes: (v: string) => void
  exercises: ExerciseForm[]; setExercises: (fn: (prev: ExerciseForm[]) => ExerciseForm[]) => void
  updateExercise: (idx: number, field: keyof ExerciseForm, val: string) => void
  onSubmit: () => void; onClose: () => void
  submitting: boolean
  error?: string
}) {
  // ─────────────────────────────────────────────────────────
  // totalVol: รวม volume ของทุกท่าใน session นี้
  // สูตร: Σ (sets × reps × weight_kg) สำหรับท่าที่กรอกครบ
  // ─────────────────────────────────────────────────────────
  const totalVol = exercises.reduce((sum, ex) => {
    if (ex.sets && ex.reps && ex.weight_kg) {
      return sum + Number(ex.sets) * Number(ex.reps) * Number(ex.weight_kg)
    }
    return sum
  }, 0)

  // ─────────────────────────────────────────────────────────
  // hasExercise: เช็คว่ามีท่าออกกำลังกายที่กรอกชื่อแล้วอย่างน้อย 1 ท่า
  // ใช้เป็นเงื่อนไข enable/disable ปุ่มบันทึก
  // ─────────────────────────────────────────────────────────
  const hasExercise = exercises.some(e => e.exercise_name.trim())

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-gray-50 dark:bg-gray-900 rounded-3xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">

        {/* Header สีส้ม: ชื่อ modal และปุ่มปิด */}
        <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-6 py-5 rounded-t-3xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                <Dumbbell size={18} className="text-white" />
              </div>
              <div>
                <h3 className="font-bold text-white">{modalTitle}</h3>
                <p className="text-orange-100 text-xs mt-0.5">กรอกข้อมูลให้ครบถ้วน</p>
              </div>
            </div>
            <button onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="p-5 flex flex-col gap-4">

          {/* ─── ส่วนชื่อ Session: เลือกสำเร็จรูปหรือพิมพ์เอง ─── */}
          <div>
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2 block">
              ชื่อ Session
            </label>
            {/* ปุ่มเลือกชื่อสำเร็จรูป */}
            <div className="flex flex-wrap gap-1.5 mb-2">
              {SESSION_TYPES.map((label) => (
                <button key={label}
                  onClick={() => setSessionTitle(label)}
                  className={`text-sm px-4 py-2 rounded-xl border-2 transition font-semibold
                    ${sessionTitle === label
                      ? 'bg-orange-500 border-orange-500 text-white shadow-md'
                      : 'border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:border-orange-400 hover:text-orange-500'}`}>
                  {label}
                </button>
              ))}
            </div>
            {/* หรือพิมพ์ชื่อเองในช่อง input */}
            <input type="text" value={sessionTitle}
              onChange={e => setSessionTitle(e.target.value)}
              placeholder="หรือพิมพ์ชื่อเอง เช่น Push Day..."
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent transition" />
          </div>

          {/* ─── หมายเหตุ / ความรู้สึก (ไม่บังคับ) ─── */}
          <div>
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2 block">
              หมายเหตุ / ความรู้สึก <span className="font-normal normal-case text-gray-400">(ไม่บังคับ)</span>
            </label>
            <input type="text" value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="เช่น รู้สึกดีมาก, เหนื่อยกว่าปกติ, เพิ่มน้ำหนักได้..."
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent transition" />
          </div>

          {/* ─── รายการท่าออกกำลังกาย: วนแสดง ExerciseCard แต่ละท่า ─── */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                ท่าออกกำลังกาย <span className="text-red-400">*</span>
                <span className="font-normal normal-case text-gray-400 ml-1">({exercises.length} ท่า)</span>
              </label>
            </div>
            <div className="flex flex-col gap-3">
              {exercises.map((ex, idx) => (
                <ExerciseCard key={idx} ex={ex} idx={idx} total={exercises.length}
                  onChange={(field, val) => updateExercise(idx, field, val)}
                  onRemove={() => setExercises(prev => prev.filter((_, i) => i !== idx))} />
              ))}
            </div>

            {/* ปุ่มเพิ่มท่าออกกำลังกายใหม่ */}
            <button
              onClick={() => setExercises(prev => [...prev, blankExercise()])}
              className="mt-3 w-full py-2.5 rounded-xl border-2 border-dashed border-orange-300 dark:border-orange-700 text-orange-500 dark:text-orange-400 text-sm font-medium hover:bg-orange-50 dark:hover:bg-orange-900/20 transition flex items-center justify-center gap-2">
              <Plus size={15} /> เพิ่มท่าออกกำลังกาย
            </button>
          </div>

          {/* ─── แสดง total volume รวมทุกท่า (ถ้ามี) ─── */}
          {totalVol > 0 && (
            <div className="flex items-center justify-between bg-orange-50 dark:bg-orange-900/20 rounded-xl px-4 py-3 border border-orange-100 dark:border-orange-800">
              <div className="flex items-start gap-2 text-orange-700 dark:text-orange-300">
                <Flame size={15} className="mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium">ปริมาณรวม (Volume)</p>
                  <p className="text-xs opacity-60">เซ็ต × ครั้ง × น้ำหนัก (kg)</p>
                  <p className="text-xs opacity-50 mt-0.5">ยิ่งค่าสูง = ออกแรงรวมมากขึ้นใน session นี้</p>
                </div>
              </div>
              <span className="text-lg font-bold text-orange-600 dark:text-orange-400">
                {totalVol.toLocaleString()} kg
              </span>
            </div>
          )}

          {/* ─── ปุ่ม ยกเลิก / บันทึก Session ─── */}
          <div className="flex gap-3 pt-1">
            <button onClick={onClose}
              className="flex-1 py-3 rounded-2xl border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition">
              ยกเลิก
            </button>
            {/* disabled ถ้ายังไม่มีท่าที่กรอกชื่อ หรืออยู่ระหว่างส่งข้อมูล */}
            <button onClick={onSubmit}
              disabled={!hasExercise || submitting}
              className={`flex-1 py-3 rounded-2xl text-white text-sm font-bold transition active:scale-95
                ${!hasExercise || submitting
                  ? 'bg-gray-200 dark:bg-gray-700 cursor-not-allowed text-gray-400'
                  : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 shadow-sm'}`}>
              {submitting ? 'กำลังบันทึก...' : 'บันทึก Session'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// formatDate: แปลง ISO string เป็นวันที่สั้น ๆ ภาษาไทย
// ถ้าเป็นวันนี้ให้แสดง "วันนี้" แทน
// ─────────────────────────────────────────────────────────────
const formatDate = (str: string) => {
  const d = new Date(str)
  if (d.toDateString() === new Date().toDateString()) return 'วันนี้'
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })
}

// ประเภท filter ของรายการ log
type LogFilter = 'all' | 'trainer' | 'self'

// ─────────────────────────────────────────────────────────────
// WorkoutPage: หน้าหลักของ Workout Log
// ประกอบด้วย:
// - Stats cards (sessions, ท่ารวม, volume) เปลี่ยนตาม filter
// - Filter tabs (ทั้งหมด / จากเทรนเนอร์ / บันทึกเอง)
// - รายการ log: trainer = จัดกลุ่มตามเทรนเนอร์, self/all = flat list
// - modals: บันทึกใหม่, แก้ไข, ยืนยันลบ, เทรนตามโปรแกรม
// ─────────────────────────────────────────────────────────────
export default function WorkoutPage() {
  const { logs, loading, createLog, updateLog, deleteLog } = useWorkoutLogs()

  // ─── state: filter และ expand/collapse card ───
  const [logFilter, setLogFilter]     = useState<LogFilter>('all')
  const [expandedLog, setExpandedLog] = useState<string | null>(null)

  // ─── state: ฟอร์มสร้าง session ใหม่ ───
  const [showForm, setShowForm]       = useState(false)
  const [title, setTitle]             = useState('')
  const [notes, setNotes]             = useState('')
  const [exercises, setExercises]     = useState<ExerciseForm[]>([blankExercise()])
  const [submitting, setSubmitting]   = useState(false)

  // ─── state: ฟอร์มแก้ไข session เดิม ───
  const [editLogId, setEditLogId]         = useState<string | null>(null)
  const [editTitle, setEditTitle]         = useState('')
  const [editNotes, setEditNotes]         = useState('')
  const [editExercises, setEditExercises] = useState<ExerciseForm[]>([blankExercise()])
  const [editSubmitting, setEditSubmitting] = useState(false)
  const [editError, setEditError]         = useState('')

  // ─── state: ยืนยันการลบ ───
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [deleting, setDeleting]               = useState(false)

  // ลบ workout log ตาม id
  const handleDelete = async (logId: string) => {
    setDeleting(true)
    await deleteLog(logId)
    setDeleteConfirmId(null)
    setDeleting(false)
  }

  // ─── state: เทรนตามโปรแกรมเทรนเนอร์ ───
  const [trainFromLog, setTrainFromLog] = useState<typeof logs[0] | null>(null)
  const [trainTitle, setTrainTitle] = useState('')
  const [trainNotes, setTrainNotes] = useState('')
  const [trainExercises, setTrainExercises] = useState<ExerciseForm[]>([blankExercise()])
  const [trainSubmitting, setTrainSubmitting] = useState(false)

  // ─────────────────────────────────────────────────────────────
  // openTrainFromProgram: คัดลอกท่าออกกำลังกายจากโปรแกรมของเทรนเนอร์
  // มาใส่ในฟอร์ม "เทรนตามโปรแกรม" เพื่อให้สมาชิกปรับค่าและบันทึกผลจริง
  // ─────────────────────────────────────────────────────────────
  const openTrainFromProgram = (log: typeof logs[0]) => {
    setTrainFromLog(log)
    setTrainTitle(log.title ?? '')
    setTrainNotes('')
    // คัดลอกท่าทั้งหมดจากโปรแกรม แปลง number → string เพื่อผูกกับ input
    setTrainExercises((log.workout_exercises ?? []).map(ex => ({
      exercise_name: ex.exercise_name,
      sets:      ex.sets      != null ? String(ex.sets)      : '3',
      reps:      ex.reps      != null ? String(ex.reps)      : '10',
      weight_kg: ex.weight_kg != null ? String(ex.weight_kg) : '',
    })))
  }

  // บันทึกผลการเทรนตามโปรแกรม (กรองเฉพาะท่าที่กรอกชื่อ)
  const handleTrainSubmit = async () => {
    const validExercises = trainExercises.filter(e => e.exercise_name.trim())
    if (!validExercises.length) return
    setTrainSubmitting(true)
    await createLog({
      title: trainTitle || undefined,
      notes: trainNotes || undefined,
      exercises: validExercises.map(e => ({
        exercise_name: e.exercise_name.trim(),
        sets:      e.sets      ? parseInt(e.sets)        : undefined,
        reps:      e.reps      ? parseInt(e.reps)        : undefined,
        weight_kg: e.weight_kg ? parseFloat(e.weight_kg) : undefined,
      })),
    })
    setTrainFromLog(null)
    setTrainSubmitting(false)
  }

  // ─── helper: update ค่าใน exercise array ตาม index ───
  const updateTrainExercise = (idx: number, field: keyof ExerciseForm, val: string) =>
    setTrainExercises(prev => prev.map((e, i) => i === idx ? { ...e, [field]: val } : e))

  const updateExercise = (idx: number, field: keyof ExerciseForm, val: string) =>
    setExercises(prev => prev.map((e, i) => i === idx ? { ...e, [field]: val } : e))

  const updateEditExercise = (idx: number, field: keyof ExerciseForm, val: string) =>
    setEditExercises(prev => prev.map((e, i) => i === idx ? { ...e, [field]: val } : e))

  // เปิดฟอร์มแก้ไข: โหลดข้อมูลเดิมของ log เข้า state แก้ไข
  const openEdit = (log: typeof logs[0]) => {
    setEditLogId(log.id)
    setEditTitle(log.title ?? '')
    setEditNotes(log.notes ?? '')
    setEditExercises((log.workout_exercises ?? []).map(ex => ({
      exercise_name: ex.exercise_name,
      sets:      ex.sets      != null ? String(ex.sets)      : '3',
      reps:      ex.reps      != null ? String(ex.reps)      : '10',
      weight_kg: ex.weight_kg != null ? String(ex.weight_kg) : '',
    })))
    setEditError('')
  }

  // สร้าง workout log ใหม่ (กรองเฉพาะท่าที่กรอกชื่อ)
  const handleSubmit = async () => {
    const validExercises = exercises.filter(e => e.exercise_name.trim())
    if (!validExercises.length) return
    setSubmitting(true)
    await createLog({
      title: title || undefined,
      notes: notes || undefined,
      exercises: validExercises.map(e => ({
        exercise_name: e.exercise_name.trim(),
        sets:      e.sets      ? parseInt(e.sets)        : undefined,
        reps:      e.reps      ? parseInt(e.reps)        : undefined,
        weight_kg: e.weight_kg ? parseFloat(e.weight_kg) : undefined,
      })),
    })
    // reset ฟอร์มหลังบันทึกสำเร็จ
    setShowForm(false); setTitle(''); setNotes(''); setExercises([blankExercise()])
    setSubmitting(false)
  }

  // บันทึกการแก้ไข workout log เดิม
  const handleEditSubmit = async () => {
    if (!editLogId) return
    const validExercises = editExercises.filter(e => e.exercise_name.trim())
    if (!validExercises.length) return
    setEditSubmitting(true); setEditError('')
    const result = await updateLog(editLogId, {
      title: editTitle || undefined,
      notes: editNotes || undefined,
      exercises: validExercises.map(e => ({
        exercise_name: e.exercise_name.trim(),
        sets:      e.sets      ? parseInt(e.sets)        : undefined,
        reps:      e.reps      ? parseInt(e.reps)        : undefined,
        weight_kg: e.weight_kg ? parseFloat(e.weight_kg) : undefined,
      })),
    })
    setEditSubmitting(false)
    if (result?.error) {
      setEditError(`ไม่สามารถบันทึกได้: ${(result.error as {message?:string}).message ?? ''}`)
      return
    }
    setEditLogId(null)
  }

  // แสดง loading ขณะดึงข้อมูล
  if (loading) return <LoadingSpinner />

  // ─────────────────────────────────────────────────────────────
  // trainerLogs: log ที่มาจากเทรนเนอร์ (trainer_id ไม่ว่าง)
  // selfLogs: log ที่บันทึกเอง (ไม่มี trainer_id)
  // displayLogs: list ที่จะแสดงตาม filter ที่เลือก
  // ─────────────────────────────────────────────────────────────
  const trainerLogs = logs.filter(l => !!l.trainer_id)
  const selfLogs    = logs.filter(l => !l.trainer_id)
  const displayLogs = logFilter === 'trainer' ? trainerLogs
                    : logFilter === 'self'    ? selfLogs
                    : logs

  // ─────────────────────────────────────────────────────────────
  // BADGE_ACTIVE_CLASS: class สีของ badge จำนวน session ในแต่ละ tab
  // เมื่อ tab นั้นถูกเลือก (active) badge จะใช้สีพิเศษตาม filter
  // ─────────────────────────────────────────────────────────────
  const BADGE_ACTIVE_CLASS: Record<LogFilter, string> = {
    trainer: 'bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-300',
    self:    'bg-orange-100 dark:bg-orange-900 text-orange-600 dark:text-orange-300',
    all:     'bg-orange-100 dark:bg-orange-900 text-orange-600 dark:text-orange-300',
  }

  // ─────────────────────────────────────────────────────────────
  // คำนวณ stats สำหรับ stats cards (เปลี่ยนตาม filter)
  // - totalVolume: volume รวมทุก log
  // - trainerTotalVolume: volume รวมเฉพาะ log จากเทรนเนอร์
  // - selfTotalVolume: volume รวมเฉพาะ log บันทึกเอง
  // ─────────────────────────────────────────────────────────────
  const totalVolume = logs.reduce((s, l) =>
    s + (l.workout_exercises ?? []).reduce((ss, ex) =>
      ex.sets && ex.reps && ex.weight_kg ? ss + ex.sets * ex.reps * ex.weight_kg : ss, 0), 0)

  const totalExercises = logs.reduce((s, l) => s + (l.workout_exercises?.length ?? 0), 0)

  const trainerTotalVolume = trainerLogs.reduce((s, l) =>
    s + (l.workout_exercises ?? []).reduce((ss, ex) =>
      ex.sets && ex.reps && ex.weight_kg ? ss + ex.sets * ex.reps * ex.weight_kg : ss, 0), 0)

  const trainerTotalExercises = trainerLogs.reduce((s, l) => s + (l.workout_exercises?.length ?? 0), 0)

  const selfTotalVolume = selfLogs.reduce((s, l) =>
    s + (l.workout_exercises ?? []).reduce((ss, ex) =>
      ex.sets && ex.reps && ex.weight_kg ? ss + ex.sets * ex.reps * ex.weight_kg : ss, 0), 0)

  const selfTotalExercises = selfLogs.reduce((s, l) => s + (l.workout_exercises?.length ?? 0), 0)

  // volume รวมของท่าในฟอร์ม "เทรนตามโปรแกรม" (ใช้แสดง preview)
  const trainTotalVolume = trainExercises.reduce((s, e) =>
    e.sets && e.reps && e.weight_kg
      ? s + Number(e.sets) * Number(e.reps) * Number(e.weight_kg)
      : s, 0)

  return (
    <div className="p-6 max-w-4xl mx-auto">

      {/* ─── Header: ชื่อหน้าและปุ่มบันทึก Session ─── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Workout Log</h1>
          <p className="text-sm text-gray-400 mt-1">บันทึกท่าออกกำลังกายแต่ละ session</p>
        </div>
        <button onClick={() => setShowForm(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white rounded-xl text-sm font-semibold transition active:scale-95 shadow-sm">
          <Plus size={16} /> บันทึก Session
        </button>
      </div>

      {/* ─── Stats Cards: แสดงสถิติตาม filter ที่เลือก ─── */}
      {(() => {
        // เลือกค่าสถิติตาม tab ที่ active อยู่
        const isTrainerTab = logFilter === 'trainer'
        const isSelfTab    = logFilter === 'self'
        const statSessions  = isTrainerTab ? trainerLogs.length        : isSelfTab ? selfLogs.length        : logs.length
        const statExercises = isTrainerTab ? trainerTotalExercises      : isSelfTab ? selfTotalExercises      : totalExercises
        const statVolume    = isTrainerTab ? trainerTotalVolume         : isSelfTab ? selfTotalVolume         : totalVolume

        // สีไอคอน volume เปลี่ยนตาม tab (ม่วง = เทรนเนอร์, ส้ม = ตัวเอง)
        const accentColor  = isTrainerTab ? 'text-purple-600 dark:text-purple-400' : 'text-orange-500'
        const volIconBg    = isTrainerTab ? 'bg-purple-50 dark:bg-purple-900/30'   : 'bg-orange-50 dark:bg-orange-900/30'
        const volIconColor = isTrainerTab ? 'text-purple-500'                      : 'text-orange-500'

        // label ของ card แรกเปลี่ยนตาม tab
        const sessionLabel = isTrainerTab ? 'Sessions เทรนเนอร์'
                           : isSelfTab    ? 'Sessions บันทึกเอง'
                           : 'Sessions ทั้งหมด'

        return (
          <div className="grid grid-cols-3 gap-3 mb-5">
            {[
              { label: sessionLabel,  value: statSessions,                                                          icon: <Dumbbell size={18} />,   iconBg: 'bg-blue-50 dark:bg-blue-900/30',   color: 'text-blue-500', iconColor: 'text-blue-500' },
              { label: 'ท่ารวมทั้งหมด', value: statExercises,                                                       icon: <TrendingUp size={18} />, iconBg: 'bg-gray-100 dark:bg-gray-700',    color: 'text-gray-800 dark:text-white', iconColor: 'text-gray-500' },
              { label: 'ปริมาณรวม',    value: statVolume > 0 ? `${statVolume.toLocaleString()} kg` : '—',          icon: <Flame size={18} />,      iconBg: volIconBg,                          color: accentColor, iconColor: volIconColor },
            ].map(({ label, value, icon, iconBg, color, iconColor }) => (
              <div key={label} className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm text-center">
                <div className={`w-9 h-9 rounded-xl ${iconBg} flex items-center justify-center mx-auto mb-2`}>
                  <span className={iconColor}>{icon}</span>
                </div>
                <p className={`text-2xl font-bold ${color}`}>{value}</p>
                <p className="text-xs text-gray-400 mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        )
      })()}

      {/* ─── Filter Tabs: ทั้งหมด / โปรแกรมจากเทรนเนอร์ / บันทึกเอง ─── */}
      <div className="flex gap-1.5 mb-5 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl w-fit">
        {([
          { key: 'all',     label: 'ทั้งหมด',           count: logs.length },
          { key: 'trainer', label: 'โปรแกรมจากเทรนเนอร์', count: trainerLogs.length },
          { key: 'self',    label: 'บันทึกเอง',           count: selfLogs.length },
        ] as { key: LogFilter; label: string; count: number }[]).map(({ key, label, count }) => (
          <button key={key} onClick={() => setLogFilter(key)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium transition
              ${logFilter === key
                ? 'bg-white dark:bg-gray-700 text-gray-800 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'}`}>
            {label}
            {/* badge จำนวน: ใช้สีพิเศษเมื่อ tab นี้ active */}
            <span className={`text-[11px] px-1.5 py-0.5 rounded-full font-semibold
              ${logFilter === key ? BADGE_ACTIVE_CLASS[key] : 'bg-gray-200 dark:bg-gray-700 text-gray-500'}`}>
              {count}
            </span>
          </button>
        ))}
      </div>

      {/* ─── Log List ─── */}
      {displayLogs.length === 0 ? (
        // กรณีไม่มีข้อมูลใน filter ที่เลือก
        <div className="text-center py-20 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700 text-gray-400">
          <Dumbbell size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium">ยังไม่มี{logFilter === 'trainer' ? 'โปรแกรมจากเทรนเนอร์' : logFilter === 'self' ? 'การบันทึกเอง' : ' Workout Log'}</p>
          {logFilter !== 'trainer' && <p className="text-xs mt-1">กด &ldquo;บันทึก Session&rdquo; เพื่อเริ่มต้น</p>}
        </div>

      ) : logFilter === 'trainer' ? (
        // ─── แสดงแบบจัดกลุ่มตามเทรนเนอร์ (filter = trainer) ───
        (() => {
          // type G: กลุ่มเทรนเนอร์ 1 คน มีหลาย log ย่อย
          type G = { name: string; specialty: string | null; items: typeof logs }

          // จัดกลุ่ม trainerLogs ตามชื่อเทรนเนอร์
          const groups = trainerLogs.reduce<G[]>((acc, log) => {
            const trainerInfo = log.trainers as { full_name: string | null; specialty?: string | null } | null
            const trainerName = trainerInfo?.full_name ?? 'เทรนเนอร์'
            const existingGroup = acc.find(x => x.name === trainerName)
            if (existingGroup) {
              existingGroup.items.push(log)
              return acc
            }
            acc.push({ name: trainerName, specialty: trainerInfo?.specialty ?? null, items: [log] })
            return acc
          }, [])

          return (
            <div className="flex flex-col gap-6">
              {groups.map(({ name, specialty, items }) => (
                <div key={name}>
                  {/* Header กลุ่มเทรนเนอร์ */}
                  <div className="flex items-center gap-3 mb-3 bg-white dark:bg-gray-800 rounded-2xl border border-purple-200 dark:border-purple-800/60 px-4 py-3.5 shadow-sm">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center text-white font-bold text-lg flex-shrink-0 shadow-sm">
                      {name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-gray-800 dark:text-white">{name}</p>
                      {specialty && <p className="text-xs text-purple-400 mt-0.5">{specialty}</p>}
                    </div>
                    <span className="text-xs bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-300 px-2.5 py-1.5 rounded-full font-semibold flex-shrink-0">
                      {items.length} โปรแกรม
                    </span>
                  </div>

                  {/* Log cards ย่อยใต้เทรนเนอร์ (indent + เส้นแนวตั้ง) */}
                  <div className="flex flex-col gap-3 ml-[22px] pl-4 border-l-2 border-purple-100 dark:border-purple-900/40">
                    {items.map(log => {
                      const exs = log.workout_exercises ?? []
                      // volume รวมของ log นี้
                      const vol = exs.reduce((s, ex) =>
                        ex.sets && ex.reps && ex.weight_kg ? s + ex.sets * ex.reps * ex.weight_kg : s, 0)
                      const isExpanded = expandedLog === log.id
                      return (
                        <div key={log.id} className="bg-white dark:bg-gray-800 rounded-2xl border border-purple-100 dark:border-purple-900/50 shadow-sm overflow-hidden">
                          {/* กดที่แถวนี้เพื่อ expand/collapse รายละเอียด */}
                          <button onClick={() => setExpandedLog(isExpanded ? null : log.id)}
                            className="w-full px-5 py-4 flex items-center gap-4 text-left hover:bg-purple-50/30 dark:hover:bg-purple-900/10 transition">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-violet-600 flex items-center justify-center flex-shrink-0">
                              <UserCheck size={18} className="text-white" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-sm text-gray-800 dark:text-white">{log.title ?? 'Workout Session'}</p>
                              <p className="text-xs text-gray-400 mt-0.5">
                                {formatDate(log.logged_at)} · {exs.length} ท่า
                                {vol > 0 && <> · <span className="font-medium text-purple-500">{vol.toLocaleString()} kg</span></>}
                              </p>
                            </div>
                            {isExpanded ? <ChevronUp size={16} className="text-gray-400 flex-shrink-0" /> : <ChevronDown size={16} className="text-gray-400 flex-shrink-0" />}
                          </button>

                          {/* รายละเอียดท่าออกกำลังกาย (แสดงเมื่อ expanded) */}
                          {isExpanded && (
                            <div className="px-5 pb-5 border-t border-gray-100 dark:border-gray-700">
                              {log.notes && (
                                <div className="mt-3 mb-3 px-3 py-2.5 rounded-xl text-sm border flex items-start gap-2 bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300">
                                  <UserCheck size={14} className="mt-0.5 flex-shrink-0" />
                                  <span>{log.notes}</span>
                                </div>
                              )}
                              {exs.length === 0 ? (
                                <p className="text-xs text-gray-400 mt-3">ไม่มีข้อมูลท่าออกกำลังกาย</p>
                              ) : (
                                <div className="mt-3 flex flex-col gap-2">
                                  {exs.map((ex, i) => (
                                    <div key={ex.id} className="flex items-start gap-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl px-4 py-2.5">
                                      <span className="w-6 h-6 rounded-full bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400 flex items-center justify-center text-[11px] font-bold flex-shrink-0 mt-0.5">{i + 1}</span>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-gray-800 dark:text-white">{ex.exercise_name}</p>
                                        {ex.sets != null && ex.reps != null && ex.weight_kg != null && (
                                          <p className="text-[11px] text-gray-400 mt-0.5">
                                            {`${ex.sets} เซต × ${ex.reps} ครั้ง × ${ex.weight_kg} kg = ${(ex.sets * ex.reps * ex.weight_kg).toLocaleString()} kg`}
                                          </p>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1.5 text-xs flex-shrink-0">
                                        {ex.sets != null && <span className="px-2 py-0.5 bg-white dark:bg-gray-700 rounded-lg border border-gray-100 dark:border-gray-600 text-gray-500">{ex.sets} เซต</span>}
                                        {ex.reps != null && <span className="px-2 py-0.5 bg-white dark:bg-gray-700 rounded-lg border border-gray-100 dark:border-gray-600 text-gray-500">{ex.reps} ครั้ง</span>}
                                        {ex.weight_kg != null && <span className="px-2 py-0.5 rounded-lg border font-semibold bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 border-purple-100 dark:border-purple-800">{ex.weight_kg} kg</span>}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {/* ปุ่มเริ่มเทรนตามโปรแกรมนี้ */}
                              {exs.length > 0 && (
                                <button onClick={e => { e.stopPropagation(); openTrainFromProgram(log) }}
                                  className="mt-4 w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white text-sm font-semibold transition active:scale-95 shadow-sm">
                                  <Play size={15} fill="white" />
                                  เริ่มเทรนตามโปรแกรม
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )
        })()

      ) : (
        // ─── แสดงแบบ flat list (filter = all หรือ self) ───
        <div className="flex flex-col gap-3">
          {displayLogs.map(log => {
            const exs = log.workout_exercises ?? []
            // volume รวมของ log นี้
            const vol = exs.reduce((s, ex) =>
              ex.sets && ex.reps && ex.weight_kg ? s + ex.sets * ex.reps * ex.weight_kg : s, 0)
            const isExpanded  = expandedLog === log.id
            // เช็คว่า log นี้มาจากเทรนเนอร์หรือไม่
            const isTrainer   = !!log.trainer_id
            const trainerName = (log.trainers as { full_name: string | null } | null)?.full_name ?? 'เทรนเนอร์'
            return (
              <div key={log.id} className={`bg-white dark:bg-gray-800 rounded-2xl border shadow-sm overflow-hidden
                ${isTrainer ? 'border-purple-100 dark:border-purple-900/50' : 'border-gray-100 dark:border-gray-700'}`}>

                {/* แถวสรุป: กดเพื่อ expand/collapse */}
                <div onClick={() => setExpandedLog(isExpanded ? null : log.id)}
                  className="w-full px-5 py-4 flex items-center gap-4 text-left hover:bg-gray-50 dark:hover:bg-gray-750 transition cursor-pointer">
                  {/* ไอคอน: ม่วง = เทรนเนอร์, ส้ม = บันทึกเอง */}
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0
                    ${isTrainer ? 'bg-gradient-to-br from-purple-500 to-violet-600' : 'bg-gradient-to-br from-orange-400 to-amber-500'}`}>
                    {isTrainer ? <UserCheck size={18} className="text-white" /> : <Dumbbell size={18} className="text-white" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm text-gray-800 dark:text-white">{log.title ?? 'Workout Session'}</p>
                      {/* badge ชื่อเทรนเนอร์ (แสดงเฉพาะ log จากเทรนเนอร์) */}
                      {isTrainer && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-300 font-semibold">
                          <UserCheck size={9} /> {trainerName}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {formatDate(log.logged_at)} · {exs.length} ท่า
                      {vol > 0 && <> · <span className={`font-medium ${isTrainer ? 'text-purple-500' : 'text-orange-500'}`}>{vol.toLocaleString()} kg</span></>}
                    </p>
                  </div>
                  {/* ปุ่ม edit/delete (แสดงเฉพาะ log บันทึกเอง) + chevron */}
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {!isTrainer && (
                      <>
                        <button onClick={e => { e.stopPropagation(); openEdit(log) }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition">
                          <Pencil size={14} />
                        </button>
                        <button onClick={e => { e.stopPropagation(); setDeleteConfirmId(log.id) }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition">
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                    {isExpanded ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
                  </div>
                </div>

                {/* รายละเอียดท่าออกกำลังกาย (แสดงเมื่อ expanded) */}
                {isExpanded && (
                  <div className="px-5 pb-5 border-t border-gray-100 dark:border-gray-700">
                    {log.notes && (
                      <div className={`mt-3 mb-3 px-3 py-2.5 rounded-xl text-sm border flex items-start gap-2
                        ${isTrainer
                          ? 'bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300'
                          : 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-300'}`}>
                        {isTrainer ? <UserCheck size={14} className="mt-0.5 flex-shrink-0" /> : <span>💬</span>}
                        <span>{log.notes}</span>
                      </div>
                    )}
                    {exs.length === 0 ? (
                      <p className="text-xs text-gray-400 mt-3">ไม่มีข้อมูลท่าออกกำลังกาย</p>
                    ) : (
                      <div className="mt-3 flex flex-col gap-2">
                        {exs.map((ex, i) => (
                          <div key={ex.id} className="flex items-start gap-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl px-4 py-2.5">
                            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0 mt-0.5
                              ${isTrainer ? 'bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400' : 'bg-orange-100 dark:bg-orange-900/50 text-orange-600 dark:text-orange-400'}`}>
                              {i + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-800 dark:text-white">{ex.exercise_name}</p>
                              {ex.sets != null && ex.reps != null && ex.weight_kg != null && (
                                <p className="text-[11px] text-gray-400 mt-0.5">
                                  {`${ex.sets} เซต × ${ex.reps} ครั้ง × ${ex.weight_kg} kg = ${(ex.sets * ex.reps * ex.weight_kg).toLocaleString()} kg`}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-xs flex-shrink-0">
                              {ex.sets != null && <span className="px-2 py-0.5 bg-white dark:bg-gray-700 rounded-lg border border-gray-100 dark:border-gray-600 text-gray-500">{ex.sets} เซต</span>}
                              {ex.reps != null && <span className="px-2 py-0.5 bg-white dark:bg-gray-700 rounded-lg border border-gray-100 dark:border-gray-600 text-gray-500">{ex.reps} ครั้ง</span>}
                              {ex.weight_kg != null && (
                                <span className={`px-2 py-0.5 rounded-lg border font-semibold
                                  ${isTrainer ? 'bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 border-purple-100 dark:border-purple-800' : 'bg-orange-50 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 border-orange-100 dark:border-orange-800'}`}>
                                  {ex.weight_kg} kg
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {/* ปุ่มเริ่มเทรนตามโปรแกรม (แสดงเฉพาะ log จากเทรนเนอร์ที่มีท่า) */}
                    {isTrainer && exs.length > 0 && (
                      <button onClick={e => { e.stopPropagation(); openTrainFromProgram(log) }}
                        className="mt-4 w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white text-sm font-semibold transition active:scale-95 shadow-sm">
                        <Play size={15} fill="white" />
                        เริ่มเทรนตามโปรแกรม
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* ─── Modal: บันทึก Session ใหม่ ─── */}
      {showForm && (
        <WorkoutModal
          title="บันทึก Workout Session"
          sessionTitle={title} setSessionTitle={setTitle}
          notes={notes} setNotes={setNotes}
          exercises={exercises} setExercises={setExercises}
          updateExercise={updateExercise}
          onSubmit={handleSubmit}
          onClose={() => { setShowForm(false); setTitle(''); setNotes(''); setExercises([blankExercise()]) }}
          submitting={submitting}
        />
      )}

      {/* ─── Modal: แก้ไข Session เดิม ─── */}
      {editLogId && (
        <WorkoutModal
          title="แก้ไข Workout Session"
          sessionTitle={editTitle} setSessionTitle={setEditTitle}
          notes={editNotes} setNotes={setEditNotes}
          exercises={editExercises} setExercises={setEditExercises}
          updateExercise={updateEditExercise}
          onSubmit={handleEditSubmit}
          onClose={() => { setEditLogId(null); setEditError('') }}
          submitting={editSubmitting}
          error={editError}
        />
      )}

      {/* ─── Modal: ยืนยันการลบ Workout Log ─── */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-sm shadow-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/40 flex items-center justify-center flex-shrink-0">
                <Trash2 size={18} className="text-red-500" />
              </div>
              <div>
                <p className="font-bold text-gray-800 dark:text-white text-sm">ลบ Workout Log</p>
                <p className="text-xs text-gray-400 mt-0.5">ไม่สามารถกู้คืนได้</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-5">
              คุณแน่ใจว่าต้องการลบบันทึกนี้? ท่าออกกำลังกายทั้งหมดจะถูกลบด้วย
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition">
                ยกเลิก
              </button>
              <button onClick={() => handleDelete(deleteConfirmId)} disabled={deleting}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-bold transition active:scale-95
                  ${deleting ? 'bg-gray-300 dark:bg-gray-700 cursor-not-allowed' : 'bg-red-500 hover:bg-red-600'}`}>
                {deleting ? 'กำลังลบ...' : 'ลบ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Modal: เทรนตามโปรแกรมเทรนเนอร์ ─── */}
      {trainFromLog && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-gray-50 dark:bg-gray-900 rounded-3xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">

            {/* Header สีม่วง */}
            <div className="bg-gradient-to-r from-purple-600 to-violet-600 px-6 py-5 rounded-t-3xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                    <Play size={16} className="text-white" fill="white" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white">บันทึกผลการเทรน</h3>
                    <p className="text-purple-200 text-xs mt-0.5">ปรับค่าตามที่ทำได้จริง</p>
                  </div>
                </div>
                <button onClick={() => setTrainFromLog(null)}
                  className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition">
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="p-5 flex flex-col gap-4">

              {/* แสดงโปรแกรมต้นฉบับที่ใช้อ้างอิง */}
              <div className="flex items-center gap-2 px-3 py-2.5 bg-purple-50 dark:bg-purple-900/20 rounded-xl border border-purple-100 dark:border-purple-800">
                <UserCheck size={14} className="text-purple-500 flex-shrink-0" />
                <div>
                  <p className="text-xs text-purple-500 font-semibold">โปรแกรมจาก {(trainFromLog.trainers as { full_name: string | null } | null)?.full_name ?? 'เทรนเนอร์'}</p>
                  <p className="text-xs text-purple-400">{trainFromLog.title}</p>
                </div>
              </div>

              {/* ชื่อ Session */}
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1.5 block">ชื่อ Session</label>
                <input type="text" value={trainTitle}
                  onChange={e => setTrainTitle(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 transition" />
              </div>

              {/* ท่าออกกำลังกาย (คัดลอกมาจากโปรแกรม ปรับค่าได้) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    ท่าออกกำลังกาย <span className="font-normal normal-case text-gray-400">({trainExercises.length} ท่า)</span>
                  </label>
                </div>
                <div className="flex flex-col gap-3">
                  {trainExercises.map((ex, idx) => (
                    <ExerciseCard key={idx} ex={ex} idx={idx} total={trainExercises.length}
                      onChange={(field, val) => updateTrainExercise(idx, field, val)}
                      onRemove={() => setTrainExercises(prev => prev.filter((_, i) => i !== idx))} />
                  ))}
                </div>
                <button
                  onClick={() => setTrainExercises(prev => [...prev, blankExercise()])}
                  className="mt-3 w-full py-2.5 rounded-xl border-2 border-dashed border-purple-300 dark:border-purple-700 text-purple-500 dark:text-purple-400 text-sm font-medium hover:bg-purple-50 dark:hover:bg-purple-900/20 transition flex items-center justify-center gap-2">
                  <Plus size={15} /> เพิ่มท่า
                </button>
              </div>

              {/* หมายเหตุ */}
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1.5 block">
                  หมายเหตุ <span className="font-normal normal-case">(ไม่บังคับ)</span>
                </label>
                <input type="text" value={trainNotes}
                  onChange={e => setTrainNotes(e.target.value)}
                  placeholder="เช่น รู้สึกดี เพิ่มน้ำหนักได้..."
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 transition" />
              </div>

              {/* Total volume ของ session นี้ */}
              {trainTotalVolume > 0 && (
                <div className="flex items-center justify-between bg-purple-50 dark:bg-purple-900/20 rounded-xl px-4 py-3 border border-purple-100 dark:border-purple-800">
                  <div className="flex items-start gap-2 text-purple-700 dark:text-purple-300">
                    <Flame size={15} className="mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium">ปริมาณรวม (Volume)</p>
                      <p className="text-xs opacity-60">เซ็ต × ครั้ง × น้ำหนัก (kg)</p>
                      <p className="text-xs opacity-50 mt-0.5">ยิ่งค่าสูง = ออกแรงรวมมากขึ้นใน session นี้</p>
                    </div>
                  </div>
                  <span className="text-lg font-bold text-purple-600 dark:text-purple-400">{trainTotalVolume.toLocaleString()} kg</span>
                </div>
              )}

              {/* ปุ่ม ยกเลิก / บันทึกผลการเทรน */}
              <div className="flex gap-3 pt-1">
                <button onClick={() => setTrainFromLog(null)}
                  className="flex-1 py-3 rounded-2xl border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition">
                  ยกเลิก
                </button>
                {/* disabled ถ้ายังไม่มีท่าที่กรอกชื่อ หรืออยู่ระหว่างบันทึก */}
                <button onClick={handleTrainSubmit}
                  disabled={!trainExercises.some(e => e.exercise_name.trim()) || trainSubmitting}
                  className={`flex-1 py-3 rounded-2xl text-white text-sm font-bold transition active:scale-95
                    ${!trainExercises.some(e => e.exercise_name.trim()) || trainSubmitting
                      ? 'bg-gray-200 dark:bg-gray-700 cursor-not-allowed text-gray-400'
                      : 'bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 shadow-sm'}`}>
                  {trainSubmitting ? 'กำลังบันทึก...' : 'บันทึกผลการเทรน'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
