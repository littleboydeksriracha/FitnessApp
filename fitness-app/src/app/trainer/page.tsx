'use client'

// ===== นำเข้า Library ที่จำเป็น =====
// useEffect = ทำงานหลัง component render เสร็จ (เช่น ดึงข้อมูล)
// useState  = เก็บค่าที่เปลี่ยนได้ใน UI
import { useEffect, useState } from 'react'

// supabase = ตัวเชื่อมต่อฐานข้อมูลหลักของแอป
import { supabase } from '../lib/supabase'

// Custom hooks — แต่ละตัวดึงข้อมูลเฉพาะทาง
import { useTrainerBookings, TrainerBooking } from '../hooks/useTrainerBookings'
import { useMyTrainerSchedule, DAY_NAMES } from '../hooks/useTrainerSchedule'
import { useWorkoutLogs } from '../hooks/useWorkoutLogs'

// ไอคอนจาก lucide-react
import {
  CalendarDays, Users, Clock, CheckCircle2, AlertCircle,
  Plus, X, Dumbbell, UserCheck, ChevronDown, ChevronUp,
  ClipboardList, Pencil, Target,
} from 'lucide-react'

import type { Goal } from '../lib/goalAnalysis'

// ===== Type Definitions (นิยามโครงสร้างข้อมูล) =====

// ข้อมูลเทรนเนอร์ที่ใช้ใน dropdown เลือกโค้ช
type TrainerOption = {
  id: string
  full_name: string | null
  specialty: string | null
}

// ===== Config สี/ป้ายสถานะการจอง =====
// แต่ละสถานะมีสีพื้น, สีตัวอักษร, สีจุด และชื่อภาษาไทย
const statusConfig: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  pending:   { bg: 'bg-amber-50 dark:bg-amber-900/30',     text: 'text-amber-600 dark:text-amber-400',   dot: 'bg-amber-400',  label: 'รอยืนยัน' },
  confirmed: { bg: 'bg-emerald-50 dark:bg-emerald-900/30', text: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500', label: 'ยืนยันแล้ว' },
  completed: { bg: 'bg-sky-50 dark:bg-sky-900/30',         text: 'text-sky-600 dark:text-sky-400',        dot: 'bg-sky-500',    label: 'เสร็จแล้ว' },
  cancelled: { bg: 'bg-rose-50 dark:bg-rose-900/30',       text: 'text-rose-500 dark:text-rose-400',      dot: 'bg-rose-400',   label: 'ยกเลิก' },
}

// ===== ฟังก์ชัน Helper แปลงวันที่/เวลา =====
// TZ = Timezone ประเทศไทย
const TZ = 'Asia/Bangkok'

// รับสตริง ISO แล้วแปลงเป็น "3 ม.ค.  09:00 น."
const formatDateTime = (dateStr: string | null) => {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  const date = d.toLocaleDateString('th-TH', { timeZone: TZ, day: 'numeric', month: 'short' })
  const time = d.toLocaleTimeString('th-TH', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
  return `${date}  ${time} น.`
}

// ===== Type และค่าเริ่มต้นของ Exercise (ท่าออกกำลังกาย) =====
type ExerciseEntry = {
  exercise_name: string
  sets: string
  reps: string
  weight_kg: string
  duration_min: string
}

// blankEx() สร้าง object ท่าออกกำลังกายเปล่า (ใช้เพิ่มแถวใหม่)
const blankEx = (): ExerciseEntry => ({
  exercise_name: '',
  sets: '3',
  reps: '10',
  weight_kg: '',
  duration_min: '',
})

// ===== ประเภทโปรแกรม (ใช้เป็น chip ให้กดเลือกเร็ว) =====
const SESSION_TYPES = ['วันดันหน้าอก', 'วันดึงหลัง', 'วันขา', 'แกนกลางลำตัว', 'คาร์ดิโอ', 'ยืดเหยียด']

// =============================================================
// ===== Tab 1: ตารางนัด (BookingsTab) =========================
// แสดงรายการนัดหมายวันนี้ + ทั้งหมด
// เทรนเนอร์สามารถ: ยืนยัน / ยกเลิก / บันทึกผลและสร้างโปรแกรม
// =============================================================
function BookingsTab() {
  // ดึงข้อมูลนัดหมายจาก custom hook
  const { bookings, todayBookings, loading, updateStatus, completeSession } = useTrainerBookings()
  const { createLogForMember } = useWorkoutLogs()

  // ===== State สำหรับ Modal บันทึกผล =====
  const [selectedBooking, setSelectedBooking] = useState<TrainerBooking | null>(null)

  // ข้อมูลร่างกายหลังเทรน (น้ำหนัก / ไขมัน / กล้ามเนื้อ)
  const [form, setForm] = useState({ weight_kg: '', body_fat_pct: '', muscle_mass_kg: '', note: '' })

  // รายการท่าออกกำลังกายในโปรแกรม
  const [exercises, setExercises] = useState<ExerciseEntry[]>([blankEx()])

  // ชื่อโปรแกรมและโน้ตจากเทรนเนอร์
  const [sessionTitle, setSessionTitle] = useState('')
  const [trainerNote, setTrainerNote]   = useState('')

  // sub-tab วันนี้ / ทั้งหมด
  const [tab, setTab] = useState<'today' | 'all'>('today')

  // สถานะกำลังบันทึก (ป้องกัน double-click)
  const [submitting, setSubmitting] = useState(false)

  // เก็บ id การจองที่มีโปรแกรมแล้ว (แสดงป้าย "มีโปรแกรมพร้อมแล้ว")
  const [programmedIds, setProgrammedIds] = useState<Set<string>>(new Set())

  // เป้าหมายของสมาชิกแต่ละคน key = user_id
  const [userGoals, setUserGoals] = useState<Record<string, Goal[]>>({})

  // ===== Effect: ดึงเป้าหมาย (Goals) ของสมาชิกทุกคนที่มีการจอง =====
  useEffect(() => {
    if (bookings.length === 0) return

    // หา userId ที่ไม่ซ้ำกัน
    const userIds = bookings
      .map(b => b.user_id)
      .filter((id, i, arr) => arr.indexOf(id) === i)

    supabase
      .from('goals')
      .select('*')
      .in('user_id', userIds)
      .eq('is_completed', false)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data) return

        // จัดกลุ่ม goals ตาม user_id เพื่อเข้าถึงง่าย
        const grouped: Record<string, Goal[]> = {}
        for (const g of data) {
          if (!grouped[g.user_id]) grouped[g.user_id] = []
          grouped[g.user_id].push(g as Goal)
        }
        setUserGoals(grouped)
      })
  }, [bookings])

  // ===== Effect: Pre-fill ข้อมูลร่างกายล่าสุดของ member เมื่อเปิด Modal =====
  useEffect(() => {
    if (!selectedBooking) return

    supabase
      .from('weights')
      .select('weight_kg, body_fat_pct, muscle_mass_kg')
      .eq('user_id', selectedBooking.user_id)
      .order('recorded_at', { ascending: false })
      .limit(1)
      .single()
      .then(({ data }) => {
        if (data) {
          // ถ้ามีข้อมูลน้ำหนักล่าสุด ให้ใส่ค่าไว้ล่วงหน้า
          setForm(prev => ({
            ...prev,
            weight_kg:      data.weight_kg      != null ? String(data.weight_kg)      : '',
            body_fat_pct:   data.body_fat_pct   != null ? String(data.body_fat_pct)   : '',
            muscle_mass_kg: data.muscle_mass_kg != null ? String(data.muscle_mass_kg) : '',
          }))
        }
      })
  }, [selectedBooking])

  // ===== Effect: ตรวจว่าการจองไหนมีโปรแกรมบันทึกแล้วบ้าง =====
  useEffect(() => {
    if (bookings.length === 0) return

    supabase
      .from('workout_logs')
      .select('booking_id')
      .in('booking_id', bookings.map(b => b.id))
      .then(({ data }) => {
        const ids = (data ?? [])
          .map(l => l.booking_id)
          .filter(Boolean) as string[]
        setProgrammedIds(new Set(ids))
      })
  }, [bookings])

  // แสดงนัดวันนี้หรือทั้งหมดตาม tab ที่เลือก
  const displayBookings = tab === 'today' ? todayBookings : bookings

  // ===== ฟังก์ชัน: อัปเดตค่าของท่าออกกำลังกายแถวที่ idx =====
  const updateEx = (idx: number, field: keyof ExerciseEntry, val: string) => {
    setExercises(prev => prev.map((e, i) => i === idx ? { ...e, [field]: val } : e))
  }

  // ===== ฟังก์ชัน: บันทึกผลการเทรน + สร้าง workout log =====
  const handleComplete = async () => {
    if (!selectedBooking) return
    setSubmitting(true)

    // แปลงน้ำหนักจาก string → number (ถ้ามี)
    const wKg = form.weight_kg ? parseFloat(form.weight_kg) : undefined

    // บันทึกการเซสชันเสร็จสมบูรณ์ (หักครั้ง / อัปเดตสถานะ)
    await completeSession({
      bookingId:        selectedBooking.id,
      userId:           selectedBooking.user_id,
      memberPackageId:  selectedBooking.member_package_id,
      weight_kg:        wKg !== undefined && !isNaN(wKg) ? wKg : undefined,
      body_fat_pct:     form.body_fat_pct   ? parseFloat(form.body_fat_pct)   : undefined,
      muscle_mass_kg:   form.muscle_mass_kg ? parseFloat(form.muscle_mass_kg) : undefined,
      note:             form.note || undefined,
    })

    // กรองเฉพาะท่าที่มีชื่อ (ไม่รับท่าว่าง)
    const validExercises = exercises.filter(e => e.exercise_name.trim())
    if (validExercises.length > 0) {
      const trainerIdForLog = bookings.find(b => b.id === selectedBooking.id)?.trainer_id
      if (trainerIdForLog) {
        // บันทึก workout log ให้สมาชิก
        await createLogForMember({
          userId:    selectedBooking.user_id,
          trainerId: trainerIdForLog,
          bookingId: selectedBooking.id,
          title:     sessionTitle || 'Workout Session',
          notes:     trainerNote || undefined,
          exercises: validExercises.map(e => ({
            exercise_name: e.exercise_name.trim(),
            sets:          e.sets          ? parseInt(e.sets)         : undefined,
            reps:          e.reps          ? parseInt(e.reps)         : undefined,
            weight_kg:     e.weight_kg     ? parseFloat(e.weight_kg)  : undefined,
            duration_min:  e.duration_min  ? parseInt(e.duration_min) : undefined,
          })),
        })
      }
    }

    // ทำเครื่องหมายว่าการจองนี้มีโปรแกรมแล้ว
    if (selectedBooking) {
      setProgrammedIds(prev => {
        const next = new Set(prev)
        next.add(selectedBooking.id)
        return next
      })
    }

    // รีเซ็ต state ทั้งหมดหลังบันทึกสำเร็จ
    setSelectedBooking(null)
    setForm({ weight_kg: '', body_fat_pct: '', muscle_mass_kg: '', note: '' })
    setExercises([blankEx()])
    setSessionTitle('')
    setTrainerNote('')
    setSubmitting(false)
  }

  // ===== Loading State =====
  if (loading) return (
    <div className="flex items-center justify-center h-40">
      <div className="flex items-center gap-2 text-gray-400">
        <div className="w-4 h-4 border-2 border-purple-300 border-t-purple-600 rounded-full animate-spin" />
        กำลังโหลด...
      </div>
    </div>
  )

  return (
    <>
      {/* ===== Sub-tabs: วันนี้ / ทั้งหมด ===== */}
      <div className="flex gap-1.5 mb-5 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl w-fit">
        {[
          { key: 'today', label: 'วันนี้',   count: todayBookings.length },
          { key: 'all',   label: 'ทั้งหมด',  count: bookings.length },
        ].map(({ key, label, count }) => (
          <button key={key} onClick={() => setTab(key as 'today' | 'all')}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-2
              ${tab === key
                ? 'bg-white dark:bg-gray-700 text-gray-800 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
              }`}>
            {label}
            <span className={`text-[11px] px-1.5 py-0.5 rounded-full font-semibold
              ${tab === key ? 'bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-300' : 'bg-gray-200 dark:bg-gray-700 text-gray-500'}`}>
              {count}
            </span>
          </button>
        ))}
      </div>

      {/* ===== รายการการจอง ===== */}
      <div className="flex flex-col gap-3">
        {displayBookings.length === 0 ? (
          // กรณีไม่มีนัด
          <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700">
            <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-3">
              <CalendarDays size={24} className="text-gray-400" />
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">ไม่มีนัด{tab === 'today' ? 'วันนี้' : ''}</p>
            <p className="text-xs text-gray-400 mt-1">นัดใหม่จะปรากฏที่นี่</p>
          </div>
        ) : (
          // วนแสดงการจองแต่ละรายการ
          displayBookings.map(booking => {
            // ข้อมูลสีตามสถานะ
            const sc = statusConfig[booking.status]

            // ตรวจว่ามีโปรแกรมแล้วหรือยัง
            const hasProgram = programmedIds.has(booking.id)

            // ตรวจสถานะเพื่อแสดงปุ่มต่างกัน
            const isConfirmed = booking.status === 'confirmed'
            const isPending   = booking.status === 'pending'

            return (
              <div key={booking.id}
                className={`bg-white dark:bg-gray-800 rounded-2xl border shadow-sm overflow-hidden transition-shadow hover:shadow-md
                  ${isConfirmed && !hasProgram
                    ? 'border-purple-200 dark:border-purple-800'
                    : hasProgram
                      ? 'border-emerald-100 dark:border-emerald-900/40'
                      : 'border-gray-100 dark:border-gray-700'}`}>

                {/* ---- ส่วนบน: ข้อมูล Member ---- */}
                <div className="flex items-center gap-4 px-5 py-4">
                  {/* Avatar + จุดสีสถานะ */}
                  <div className="relative flex-shrink-0">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center text-white font-bold text-base shadow-sm">
                      {booking.profiles?.full_name?.charAt(0)?.toUpperCase() ?? 'U'}
                    </div>
                    <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-gray-800 ${sc.dot}`} />
                  </div>

                  {/* ชื่อ + เวลา + โน้ต */}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-800 dark:text-white text-sm">
                      {booking.profiles?.full_name ?? 'ไม่ระบุชื่อ'}
                    </p>
                    <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                      <Clock size={11} />
                      {formatDateTime(booking.scheduled_at)}
                      {booking.member_packages ? ` · เหลือ ${booking.member_packages.sessions_remaining} ครั้ง` : ''}
                    </p>
                    {booking.note && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 italic mt-1 truncate">
                        &ldquo;{booking.note}&rdquo;
                      </p>
                    )}
                  </div>

                  {/* ป้ายสถานะ */}
                  <span className={`text-[11px] px-2.5 py-1 rounded-full font-medium flex-shrink-0 ${sc.bg} ${sc.text}`}>
                    {sc.label}
                  </span>
                </div>

                {/* ---- ส่วนเป้าหมายของ Member (ถ้ามี) ---- */}
                {(userGoals[booking.user_id] ?? []).length > 0 && (
                  <div className="mx-5 mb-3 px-3 py-2.5 rounded-xl bg-purple-50 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-800">
                    <p className="text-[10px] font-bold text-purple-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                      <Target size={10} /> เป้าหมายของ member
                    </p>
                    <div className="flex flex-col gap-2">
                      {/* แสดงแค่ 2 เป้าหมายแรก */}
                      {(userGoals[booking.user_id] ?? []).slice(0, 2).map(goal => {
                        // คำนวณ % ความคืบหน้า (ไม่เกิน 100%)
                        const pct = goal.target_value > 0
                          ? Math.min(100, Math.round((goal.current_value / goal.target_value) * 100))
                          : 0
                        return (
                          <div key={goal.id}>
                            <div className="flex items-center justify-between mb-0.5">
                              <p className="text-xs font-medium text-purple-700 dark:text-purple-300">{goal.title}</p>
                              <span className="text-[10px] font-semibold text-purple-500">{pct}%</span>
                            </div>
                            {/* Progress bar */}
                            <div className="w-full bg-purple-100 dark:bg-purple-900/40 rounded-full h-1.5">
                              <div className="h-1.5 bg-purple-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                            </div>
                            <p className="text-[10px] text-purple-400 mt-0.5">
                              {goal.current_value} / {goal.target_value} {goal.unit}
                              {goal.deadline && ` · ถึง ${new Date(goal.deadline).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}`}
                            </p>
                          </div>
                        )
                      })}
                      {/* ถ้ามีเกิน 2 เป้าหมาย แสดงจำนวนที่เหลือ */}
                      {(userGoals[booking.user_id] ?? []).length > 2 && (
                        <p className="text-[10px] text-purple-400">
                          +{(userGoals[booking.user_id] ?? []).length - 2} เป้าหมายอื่น
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* ---- ปุ่มสำหรับ "รอยืนยัน": ยืนยัน / ยกเลิก ---- */}
                {isPending && (
                  <div className="flex gap-2 px-5 pb-4">
                    <button onClick={() => updateStatus(booking.id, 'confirmed')}
                      className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold transition active:scale-95">
                      ✓ ยืนยันนัด
                    </button>
                    <button onClick={() => updateStatus(booking.id, 'cancelled')}
                      className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-gray-700 hover:bg-rose-50 dark:hover:bg-rose-900/30 text-gray-500 hover:text-rose-500 border border-gray-200 dark:border-gray-600 text-sm transition active:scale-95">
                      ยกเลิก
                    </button>
                  </div>
                )}

                {/* ---- ปุ่มสำหรับ "ยืนยันแล้ว" แต่ยังไม่มีโปรแกรม ---- */}
                {isConfirmed && !hasProgram && (
                  <div className="px-5 pb-4">
                    <button onClick={() => setSelectedBooking(booking)}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white text-sm font-semibold transition active:scale-95 flex items-center justify-center gap-2 shadow-sm">
                      <ClipboardList size={15} />
                      สร้างโปรแกรมการออกกำลังกาย
                    </button>
                  </div>
                )}

                {/* ---- ปุ่มสำหรับ "ยืนยันแล้ว" และมีโปรแกรมแล้ว ---- */}
                {isConfirmed && hasProgram && (
                  <div className="flex items-center justify-between px-5 pb-4 gap-3">
                    <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                      <CheckCircle2 size={14} />
                      มีโปรแกรมพร้อมแล้ว
                    </div>
                    <div className="flex items-center gap-2">
                      {/* ปุ่มแก้ไขโปรแกรมเดิม */}
                      <button onClick={() => setSelectedBooking(booking)}
                        className="px-3 py-2 rounded-xl border border-purple-200 dark:border-purple-700 text-purple-600 dark:text-purple-400 text-xs font-semibold hover:bg-purple-50 dark:hover:bg-purple-900/20 transition flex items-center gap-1.5">
                        <ClipboardList size={12} /> แก้ไข
                      </button>
                      {/* ปุ่มเพิ่มโปรแกรมใหม่ (reset form ก่อน) */}
                      <button onClick={() => {
                        setSessionTitle('')
                        setTrainerNote('')
                        setExercises([blankEx()])
                        setSelectedBooking(booking)
                      }}
                        className="px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold transition active:scale-95 flex items-center gap-1.5">
                        <Plus size={12} /> เพิ่มโปรแกรม
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* ===== Modal: บันทึกผล + สร้างโปรแกรม ===== */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">

            {/* ---- Header Modal ---- */}
            <div className="px-6 pt-5 pb-4 bg-gradient-to-r from-purple-600 to-violet-600 rounded-t-3xl">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-3">
                  {/* Avatar ตัวอักษรแรกของชื่อ */}
                  <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-white font-bold text-sm">
                    {selectedBooking.profiles?.full_name?.charAt(0)?.toUpperCase() ?? 'U'}
                  </div>
                  <div>
                    <p className="text-white font-bold text-sm">{selectedBooking.profiles?.full_name ?? 'ลูกค้า'}</p>
                    <p className="text-purple-200 text-xs">{formatDateTime(selectedBooking.scheduled_at)}</p>
                  </div>
                </div>
                {/* ปุ่มปิด Modal */}
                <button
                  onClick={() => {
                    setSelectedBooking(null)
                    setExercises([blankEx()])
                    setSessionTitle('')
                    setTrainerNote('')
                  }}
                  className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition">
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="px-6 py-5 flex flex-col gap-5">

              {/* ---- เป้าหมายของ Member (ใน Modal) ---- */}
              {(userGoals[selectedBooking.user_id] ?? []).length > 0 && (
                <div className="rounded-2xl border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-900/20 p-4">
                  <p className="text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <Target size={12} /> เป้าหมายที่ member ตั้งไว้
                  </p>
                  <div className="flex flex-col gap-3">
                    {(userGoals[selectedBooking.user_id] ?? []).map(goal => {
                      // คำนวณ % ความคืบหน้า
                      const pct = goal.target_value > 0
                        ? Math.min(100, Math.round((goal.current_value / goal.target_value) * 100))
                        : 0

                      // จำนวนวันที่เหลือก่อนถึง deadline
                      const daysLeft = goal.deadline
                        ? Math.ceil((new Date(goal.deadline).getTime() - Date.now()) / 86400000)
                        : null

                      // เลือกสีป้าย % ตามความคืบหน้า
                      const pctBadgeClass =
                        pct >= 100 ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400' :
                        pct >= 60  ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' :
                                     'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400'

                      return (
                        <div key={goal.id} className="bg-white dark:bg-gray-800 rounded-xl px-3 py-2.5 border border-purple-100 dark:border-purple-800">
                          <div className="flex items-start justify-between mb-1.5">
                            <p className="text-sm font-semibold text-gray-800 dark:text-white">{goal.title}</p>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${pctBadgeClass}`}>{pct}%</span>
                          </div>
                          {/* Progress bar */}
                          <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2 mb-1.5">
                            <div
                              className={`h-2 rounded-full transition-all ${pct >= 100 ? 'bg-green-500' : 'bg-purple-500'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-gray-400">
                            <span>ปัจจุบัน {goal.current_value} {goal.unit} / เป้า {goal.target_value} {goal.unit}</span>
                            {daysLeft !== null && (
                              <span className={daysLeft <= 7 ? 'text-red-400 font-medium' : ''}>
                                {daysLeft > 0 ? `เหลือ ${daysLeft} วัน` : 'หมดเวลาแล้ว'}
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* ---- Section 1: เลือกประเภทโปรแกรม ---- */}
              <div>
                <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                  โปรแกรมการออกกำลังกาย
                </p>
                {/* Chip ประเภทโปรแกรม (กดเลือกเร็ว) */}
                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {SESSION_TYPES.map(t => (
                    <button key={t} onClick={() => setSessionTitle(t)}
                      className={`text-xs px-3 py-1.5 rounded-xl border-2 font-semibold transition
                        ${sessionTitle === t
                          ? 'bg-purple-600 border-purple-600 text-white'
                          : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-purple-400 hover:text-purple-500'}`}>
                      {t}
                    </button>
                  ))}
                </div>
                {/* หรือพิมพ์ชื่อเอง */}
                <input
                  type="text"
                  value={sessionTitle}
                  onChange={e => setSessionTitle(e.target.value)}
                  placeholder="หรือพิมพ์ชื่อโปรแกรมเอง เช่น Upper Hypertrophy..."
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 transition"
                />
              </div>

              {/* ---- Section 2: รายการท่าออกกำลังกาย ---- */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">ท่าออกกำลังกาย</p>
                  {/* ปุ่มเพิ่มท่าใหม่ */}
                  <button onClick={() => setExercises(prev => [...prev, blankEx()])}
                    className="flex items-center gap-1 text-xs text-purple-500 hover:text-purple-600 font-semibold transition">
                    <Plus size={13} /> เพิ่มท่า
                  </button>
                </div>
                <div className="flex flex-col gap-3">
                  {exercises.map((ex, idx) => (
                    <div key={idx} className="bg-gray-50 dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
                      {/* Card header แสดงหมายเลขท่า */}
                      <div className="flex items-center justify-between px-4 py-2.5 bg-white dark:bg-gray-700/40 border-b border-gray-100 dark:border-gray-700">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-purple-600 text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                            {idx + 1}
                          </span>
                          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">ท่าที่ {idx + 1}</span>
                        </div>
                        {/* ปุ่มลบท่า (ซ่อนถ้าเหลือท่าเดียว) */}
                        {exercises.length > 1 && (
                          <button onClick={() => setExercises(prev => prev.filter((_, i) => i !== idx))}
                            className="text-xs text-rose-400 hover:text-rose-500 flex items-center gap-0.5 font-medium">
                            <X size={12} /> ลบ
                          </button>
                        )}
                      </div>
                      <div className="p-3.5">
                        {/* ชื่อท่า */}
                        <input
                          type="text"
                          value={ex.exercise_name}
                          onChange={e => updateEx(idx, 'exercise_name', e.target.value)}
                          placeholder="ชื่อท่า เช่น Squat, Bench Press, Pull Up..."
                          className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 mb-3 transition"
                        />
                        <div className="grid grid-cols-3 gap-2">
                          {/* Stepper เซต / ครั้ง */}
                          {(['sets', 'reps'] as const).map(field => (
                            <div key={field} className="col-span-1">
                              <label className="text-[10px] text-gray-400 mb-1.5 block text-center font-medium">
                                {field === 'sets' ? 'เซต' : 'ครั้ง'}
                              </label>
                              <div className="flex items-center border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-900">
                                {/* ปุ่มลด */}
                                <button
                                  onClick={() => {
                                    const newVal = Math.max(1, parseInt(ex[field] || '1') - 1)
                                    updateEx(idx, field, String(newVal))
                                  }}
                                  className="w-7 flex items-center justify-center text-gray-400 hover:text-purple-500 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition text-base font-bold py-1.5">
                                  −
                                </button>
                                <input
                                  type="number" min={1} value={ex[field]}
                                  onChange={e => updateEx(idx, field, e.target.value)}
                                  className="flex-1 w-0 text-center text-xs font-bold text-gray-800 dark:text-white bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                {/* ปุ่มเพิ่ม */}
                                <button
                                  onClick={() => {
                                    const newVal = parseInt(ex[field] || '0') + 1
                                    updateEx(idx, field, String(newVal))
                                  }}
                                  className="w-7 flex items-center justify-center text-gray-400 hover:text-purple-500 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition text-base font-bold py-1.5">
                                  +
                                </button>
                              </div>
                            </div>
                          ))}
                          {/* Input น้ำหนัก */}
                          <div className="col-span-1">
                            <label className="text-[10px] text-gray-400 mb-1.5 block text-center font-medium">น้ำหนัก</label>
                            <div className="relative">
                              <input
                                type="number" step="0.5" value={ex.weight_kg}
                                onChange={e => updateEx(idx, 'weight_kg', e.target.value)}
                                placeholder="0"
                                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-800 dark:text-white px-2 pr-6 py-2 text-xs text-center focus:outline-none focus:ring-2 focus:ring-purple-400 transition"
                              />
                              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-gray-400">kg</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ---- Section 3: คำแนะนำจากเทรนเนอร์ ---- */}
              <div>
                <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">คำแนะนำจากเทรนเนอร์</p>
                <textarea
                  value={trainerNote}
                  onChange={e => setTrainerNote(e.target.value)}
                  placeholder="เช่น ให้พักระหว่างเซต 60 วินาที, โฟกัส mind-muscle connection..."
                  rows={2}
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 transition resize-none"
                />
              </div>

              {/* ---- Section 4: ข้อมูลร่างกายหลังเทรน ---- */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">ข้อมูลร่างกายหลังเทรน</p>
                  <span className="text-[10px] text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                    {form.weight_kg ? 'ข้อมูลล่าสุดของ member' : 'ไม่บังคับ'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'weight_kg',      label: 'น้ำหนัก (kg)' },
                    { key: 'body_fat_pct',   label: 'ไขมัน (%)' },
                    { key: 'muscle_mass_kg', label: 'กล้ามเนื้อ (kg)' },
                  ].map(({ key, label }) => (
                    <div key={key}>
                      <label className="text-[10px] text-gray-400 mb-1 block font-medium">{label}</label>
                      <input
                        type="number" step="0.1"
                        value={form[key as keyof typeof form]}
                        onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))}
                        className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white px-2 py-2 text-sm text-center focus:outline-none focus:ring-2 focus:ring-purple-400 transition"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* ---- ปุ่มยกเลิก / บันทึกโปรแกรม ---- */}
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setSelectedBooking(null)
                    setExercises([blankEx()])
                    setSessionTitle('')
                    setTrainerNote('')
                  }}
                  className="flex-1 py-3 rounded-2xl border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition">
                  ยกเลิก
                </button>
                <button
                  onClick={handleComplete}
                  disabled={submitting}
                  className={`flex-1 py-3 rounded-2xl text-white text-sm font-semibold transition active:scale-95
                    ${submitting ? 'bg-gray-300 cursor-not-allowed' : 'bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 shadow-sm'}`}>
                  {submitting ? 'กำลังบันทึก...' : 'บันทึกโปรแกรม'}
                </button>
              </div>

            </div>
          </div>
        </div>
      )}
    </>
  )
}

// =============================================================
// ===== Tab 2: ตารางเวลา (ScheduleTab) ========================
// เทรนเนอร์ตั้งช่วงเวลาว่างรายวัน ให้ member เห็นและจองได้
// =============================================================
function ScheduleTab() {
  // รายชื่อเทรนเนอร์ทั้งหมดสำหรับ dropdown เลือก
  const [trainers, setTrainers]                 = useState<TrainerOption[]>([])
  const [trainersLoading, setTrainersLoading]   = useState(true)

  // เทรนเนอร์ที่กำลังดูตาราง และ id ของเทรนเนอร์ที่ login อยู่
  const [selectedTrainerId, setSelectedTrainerId] = useState<string | null>(null)
  const [myTrainerId, setMyTrainerId]             = useState<string | null>(null)

  // ดึง/จัดการช่วงเวลาของเทรนเนอร์ที่เลือก
  const { addSlot, removeSlot, availableByDay } = useMyTrainerSchedule(selectedTrainerId ?? undefined)

  // วันที่กำลัง active (กดเพื่อดู/เพิ่มช่วงเวลา)
  const [activeDay, setActiveDay] = useState<number | null>(null)

  // ค่าเวลาเริ่ม/สิ้นสุดในฟอร์มเพิ่มช่วงเวลา
  const [startH, setStartH] = useState('09')
  const [startM, setStartM] = useState('00')
  const [endH, setEndH]     = useState('10')
  const [endM, setEndM]     = useState('00')

  // กำลังบันทึก (ป้องกัน double-click)
  const [saving, setSaving] = useState(false)

  // ===== Effect: โหลดรายชื่อเทรนเนอร์ + หา trainer ของตัวเอง =====
  useEffect(() => {
    const init = async () => {
      // ดึง user ที่ login อยู่
      const { data: { user } } = await supabase.auth.getUser()

      // ดึงรายชื่อเทรนเนอร์ทั้งหมดที่ active
      const { data: trainerData } = await supabase
        .from('trainers')
        .select('id, full_name, specialty')
        .eq('is_active', true)
        .order('full_name')

      if (trainerData && trainerData.length > 0) {
        setTrainers(trainerData as TrainerOption[])

        if (user) {
          // หา trainer record ที่ตรงกับ user ที่ login
          const { data: mine } = await supabase
            .from('trainers')
            .select('id')
            .eq('user_id', user.id)
            .single()

          // ถ้าเจอตัวเอง ให้เลือกตัวเองก่อน ไม่งั้นเลือกคนแรก
          const defaultId = mine?.id ?? trainerData[0].id
          setMyTrainerId(mine?.id ?? null)
          setSelectedTrainerId(defaultId)
        } else {
          setSelectedTrainerId(trainerData[0].id)
        }
      }
      setTrainersLoading(false)
    }
    init()
  }, [])

  // รวมชั่วโมง:นาที เป็น string "HH:MM"
  const startTime = `${startH.padStart(2, '0')}:${startM.padStart(2, '0')}`
  const endTime   = `${endH.padStart(2, '0')}:${endM.padStart(2, '0')}`

  // ===== ฟังก์ชัน: เพิ่มช่วงเวลาใหม่ =====
  const handleAdd = async () => {
    if (activeDay === null) return
    setSaving(true)
    await addSlot(activeDay, startTime, endTime)
    setSaving(false)
  }

  // เทรนเนอร์ที่กำลังเลือกอยู่ (สำหรับแสดงชื่อ)
  const selectedTrainer = trainers.find(t => t.id === selectedTrainerId) ?? null

  // ===== Loading State =====
  if (trainersLoading) return (
    <div className="flex items-center justify-center h-40">
      <div className="flex items-center gap-2 text-gray-400">
        <div className="w-4 h-4 border-2 border-purple-300 border-t-purple-600 rounded-full animate-spin" />
        กำลังโหลด...
      </div>
    </div>
  )

  // กรณียังไม่มีเทรนเนอร์ในระบบ
  if (trainers.length === 0) return (
    <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700">
      <div className="w-14 h-14 rounded-2xl bg-purple-50 dark:bg-purple-900/30 flex items-center justify-center mb-3">
        <Users size={24} className="text-purple-400" />
      </div>
      <p className="text-sm font-medium text-gray-600 dark:text-gray-300">ยังไม่มีโค้ชในระบบ</p>
      <p className="text-xs text-gray-400 mt-1">เพิ่มโค้ชได้ที่ Admin Panel</p>
    </div>
  )

  // ชื่อย่อวัน (ใช้แสดงในตาราง 7 วัน)
  const DAY_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']

  return (
    <div>
      {/* ===== ส่วนเลือกโค้ช ===== */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-4 mb-5">
        <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">เลือกโค้ช</p>
        <div className="flex gap-2 flex-wrap">
          {trainers.map(trainer => {
            const isSelected = selectedTrainerId === trainer.id
            const isMe       = myTrainerId === trainer.id
            return (
              <button
                key={trainer.id}
                onClick={() => { setSelectedTrainerId(trainer.id); setActiveDay(null) }}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition active:scale-95
                  ${isSelected
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
              >
                {/* Avatar ตัวอักษรแรก */}
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0
                  ${isSelected ? 'bg-white/20 text-white' : 'bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-300'}`}>
                  {(trainer.full_name ?? '?').charAt(0).toUpperCase()}
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate max-w-[110px]">{trainer.full_name ?? 'ไม่ระบุชื่อ'}</span>
                    {/* ไอคอน "ฉัน" ถ้าเป็นเทรนเนอร์ที่ login */}
                    {isMe && (
                      <UserCheck size={12} className={isSelected ? 'text-white/80' : 'text-purple-400'} />
                    )}
                  </div>
                  {trainer.specialty && (
                    <p className={`text-[11px] mt-0.5 ${isSelected ? 'text-purple-200' : 'text-gray-400'}`}>
                      {trainer.specialty}
                    </p>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* ===== Header ตารางเวลา ===== */}
      <div className="mb-5">
        <p className="font-semibold text-gray-800 dark:text-white">
          ตารางเวลาของ{selectedTrainer?.full_name ?? 'โค้ช'}
        </p>
        <p className="text-xs text-gray-400 mt-0.5">Member จะเห็นช่วงเวลาและจองได้ทันที</p>
      </div>

      {/* ===== ตาราง 7 วัน ===== */}
      {/* วันสีเขียว = มีช่วงเวลา | กดเพื่อดูรายละเอียดหรือเพิ่มช่วงเวลา */}
      <div className="grid grid-cols-7 gap-2 mb-5">
        {DAY_NAMES.map((name, day) => {
          const slots    = availableByDay(day)
          const hasSlots = slots.length > 0
          const isActive = activeDay === day
          return (
            <button key={day}
              onClick={() => setActiveDay(isActive ? null : day)}
              className={`relative flex flex-col items-center py-3.5 px-1 rounded-2xl transition-all text-center
                ${isActive
                  ? 'bg-purple-600 shadow-lg shadow-purple-200 dark:shadow-purple-900/50 scale-105'
                  : hasSlots
                    ? 'bg-emerald-50 dark:bg-emerald-900/20 border-2 border-emerald-300 dark:border-emerald-700 hover:scale-105'
                    : 'bg-gray-50 dark:bg-gray-800 border-2 border-transparent hover:border-gray-200 dark:hover:border-gray-700'
                }`}
            >
              <span className={`text-[11px] font-bold mb-1.5
                ${isActive ? 'text-white' : hasSlots ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400'}`}>
                {DAY_SHORT[day]}
              </span>
              {/* แสดงจำนวนช่วงเวลาหรือวงกลมว่าง */}
              {hasSlots ? (
                <span className={`text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center
                  ${isActive ? 'bg-white/20 text-white' : 'bg-emerald-500 text-white'}`}>
                  {slots.length}
                </span>
              ) : (
                <span className="w-5 h-5 rounded-full border-2 border-dashed border-gray-200 dark:border-gray-700" />
              )}
            </button>
          )
        })}
      </div>

      {/* ===== Panel วันที่เลือก ===== */}
      {activeDay !== null ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          {/* Header Panel แสดงชื่อวัน */}
          <div className="px-5 py-3.5 bg-gradient-to-r from-purple-600 to-violet-600 flex items-center justify-between">
            <div>
              <p className="text-white font-bold">{DAY_NAMES[activeDay]}</p>
              <p className="text-purple-200 text-xs mt-0.5">
                {availableByDay(activeDay).length > 0
                  ? `${availableByDay(activeDay).length} ช่วงเวลา`
                  : 'ยังไม่มีช่วงเวลา'}
              </p>
            </div>
            <button onClick={() => setActiveDay(null)}
              className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition">
              <X size={14} />
            </button>
          </div>

          <div className="p-5">
            {/* แสดงช่วงเวลาที่ตั้งไว้แล้ว */}
            {availableByDay(activeDay).length > 0 && (
              <div className="mb-5">
                <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2.5">ช่วงเวลาที่ตั้งไว้</p>
                <div className="flex flex-wrap gap-2">
                  {availableByDay(activeDay).map(slot => (
                    <div key={slot.id}
                      className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-700 rounded-xl px-3.5 py-2">
                      <Clock size={13} className="text-emerald-500" />
                      <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                        {slot.start_time} – {slot.end_time}
                      </span>
                      {/* ปุ่มลบช่วงเวลา */}
                      <button onClick={() => removeSlot(slot.id)}
                        className="ml-1 w-5 h-5 rounded-full bg-emerald-200 dark:bg-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 hover:bg-rose-100 hover:text-rose-500 transition">
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ฟอร์มเพิ่มช่วงเวลาใหม่ */}
            <div>
              <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">เพิ่มช่วงเวลาใหม่</p>
              <div className="flex items-end gap-3 flex-wrap">
                {/* เวลาเริ่ม (ชั่วโมง : นาที) */}
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">เวลาเริ่ม</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number" min={0} max={23} placeholder="ชม."
                      value={startH}
                      onChange={e => {
                        const v = Math.min(23, Math.max(0, Number(e.target.value)))
                        setStartH(e.target.value === '' ? '' : String(v).padStart(2, '0'))
                      }}
                      className="w-14 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-2 py-2.5 text-sm text-center font-semibold focus:outline-none focus:ring-2 focus:ring-purple-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-gray-400 font-bold text-lg">:</span>
                    <input
                      type="number" min={0} max={59} placeholder="น."
                      value={startM}
                      onChange={e => {
                        const v = Math.min(59, Math.max(0, Number(e.target.value)))
                        setStartM(e.target.value === '' ? '00' : String(v).padStart(2, '0'))
                      }}
                      className="w-14 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-2 py-2.5 text-sm text-center font-semibold focus:outline-none focus:ring-2 focus:ring-purple-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                </div>

                <span className="text-gray-300 text-lg pb-2">→</span>

                {/* เวลาสิ้นสุด */}
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">ถึงเวลา</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number" min={0} max={23} placeholder="ชม."
                      value={endH}
                      onChange={e => {
                        const v = Math.min(23, Math.max(0, Number(e.target.value)))
                        setEndH(e.target.value === '' ? '' : String(v).padStart(2, '0'))
                      }}
                      className="w-14 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-2 py-2.5 text-sm text-center font-semibold focus:outline-none focus:ring-2 focus:ring-purple-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-gray-400 font-bold text-lg">:</span>
                    <input
                      type="number" min={0} max={59} placeholder="น."
                      value={endM}
                      onChange={e => {
                        const v = Math.min(59, Math.max(0, Number(e.target.value)))
                        setEndM(e.target.value === '' ? '00' : String(v).padStart(2, '0'))
                      }}
                      className="w-14 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-2 py-2.5 text-sm text-center font-semibold focus:outline-none focus:ring-2 focus:ring-purple-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                </div>

                {/* ปุ่มเพิ่ม */}
                <button onClick={handleAdd} disabled={saving}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold transition active:scale-95 shadow-sm
                    ${saving ? 'bg-gray-300 cursor-not-allowed' : 'bg-purple-600 hover:bg-purple-700'}`}>
                  <Plus size={15} />
                  {saving ? 'บันทึก...' : 'เพิ่ม'}
                </button>
              </div>
              <p className="text-[10px] text-gray-400 mt-2">ชั่วโมง 0–23 : นาที 0–59</p>
            </div>
          </div>
        </div>
      ) : (
        // กรณียังไม่ได้เลือกวัน
        <div className="flex flex-col items-center justify-center py-14 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700">
          <div className="w-14 h-14 rounded-2xl bg-purple-50 dark:bg-purple-900/30 flex items-center justify-center mb-3">
            <CalendarDays size={24} className="text-purple-400" />
          </div>
          <p className="text-sm font-medium text-gray-600 dark:text-gray-300">แตะวันที่ต้องการตั้งเวลา</p>
          <p className="text-xs text-gray-400 mt-1">วันสีเขียว = มีช่วงเวลาแล้ว · วันอื่น = กดเพื่อเพิ่ม</p>
        </div>
      )}
    </div>
  )
}

// =============================================================
// ===== Tab 3: โปรแกรม (ProgramsTab) ==========================
// แสดง / สร้าง / แก้ไข workout programs ของเทรนเนอร์
// จัดกลุ่มตามสมาชิก
// =============================================================

// Type สำหรับ 1 โปรแกรม (workout_log + exercises)
type ProgramLog = {
  id: string
  title: string | null
  notes: string | null
  logged_at: string
  profiles?: { full_name: string | null } | null
  workout_exercises?: {
    id: string
    exercise_name: string
    sets: number | null
    reps: number | null
    weight_kg: number | null
  }[]
}

function ProgramsTab({ trainerId }: { trainerId: string | null }) {
  // รายการโปรแกรมทั้งหมด
  const [programs, setPrograms] = useState<ProgramLog[]>([])
  const [loading, setLoading]   = useState(true)

  // โปรแกรม id ที่กำลังขยายดูรายละเอียด
  const [expanded, setExpanded] = useState<string | null>(null)

  // ===== State ฟอร์มสร้างโปรแกรมใหม่ =====
  const [showForm, setShowForm]         = useState(false)
  const [members, setMembers]           = useState<{ userId: string; name: string }[]>([])
  const [selMemberId, setSelMemberId]   = useState('')
  const [formTitle, setFormTitle]       = useState('')
  const [formNote, setFormNote]         = useState('')
  const [formExercises, setFormExercises] = useState<ExerciseEntry[]>([blankEx()])
  const [saving, setSaving]             = useState(false)

  // ===== State ฟอร์มแก้ไขโปรแกรม =====
  const [editProg, setEditProg]           = useState<ProgramLog | null>(null)
  const [editTitle, setEditTitle]         = useState('')
  const [editNote, setEditNote]           = useState('')
  const [editExercises, setEditExercises] = useState<ExerciseEntry[]>([blankEx()])
  const [editSaving, setEditSaving]       = useState(false)

  // ===== Helper: อัปเดตท่าออกกำลังกายในฟอร์มสร้างใหม่ =====
  const updateFormEx = (idx: number, field: keyof ExerciseEntry, val: string) =>
    setFormExercises(prev => prev.map((e, i) => i === idx ? { ...e, [field]: val } : e))

  // ===== Helper: อัปเดตท่าออกกำลังกายในฟอร์มแก้ไข =====
  const updateEditEx = (idx: number, field: keyof ExerciseEntry, val: string) =>
    setEditExercises(prev => prev.map((e, i) => i === idx ? { ...e, [field]: val } : e))

  // ===== ฟังก์ชัน: เปิด Modal แก้ไข พร้อม pre-fill ข้อมูลเดิม =====
  const openEdit = (p: ProgramLog) => {
    setEditProg(p)
    setEditTitle(p.title ?? '')
    setEditNote(p.notes ?? '')
    // แปลง workout_exercises → ExerciseEntry[]
    setEditExercises(
      (p.workout_exercises ?? []).length > 0
        ? p.workout_exercises!.map(ex => ({
            exercise_name: ex.exercise_name,
            sets:          ex.sets      != null ? String(ex.sets)      : '',
            reps:          ex.reps      != null ? String(ex.reps)      : '',
            weight_kg:     ex.weight_kg != null ? String(ex.weight_kg) : '',
            duration_min:  '',
          }))
        : [blankEx()]
    )
  }

  // ===== ฟังก์ชัน: บันทึกการแก้ไขโปรแกรม =====
  const handleEditSave = async () => {
    if (!editProg) return
    const validEx = editExercises.filter(e => e.exercise_name.trim())
    if (!editTitle.trim() || !validEx.length) return
    setEditSaving(true)

    // อัปเดตชื่อ/โน้ตของ workout_log
    await supabase.from('workout_logs')
      .update({ title: editTitle.trim(), notes: editNote || null })
      .eq('id', editProg.id)

    // ลบท่าเก่าทั้งหมดแล้วบันทึกใหม่ (replace)
    await supabase.from('workout_exercises').delete().eq('workout_log_id', editProg.id)

    await supabase.from('workout_exercises').insert(
      validEx.map(e => ({
        workout_log_id: editProg.id,
        exercise_name:  e.exercise_name.trim(),
        sets:           e.sets      ? parseInt(e.sets)        : null,
        reps:           e.reps      ? parseInt(e.reps)        : null,
        weight_kg:      e.weight_kg ? parseFloat(e.weight_kg) : null,
      }))
    )

    await fetchPrograms()
    setEditProg(null)
    setEditSaving(false)
  }

  // ===== ฟังก์ชัน: ดึงโปรแกรมทั้งหมดของเทรนเนอร์ =====
  const fetchPrograms = async () => {
    if (!trainerId) { setLoading(false); return }
    const { data } = await supabase
      .from('workout_logs')
      .select('id, title, notes, logged_at, profiles(full_name), workout_exercises(id, exercise_name, sets, reps, weight_kg)')
      .eq('trainer_id', trainerId)
      .order('logged_at', { ascending: false })
    setPrograms((data ?? []) as unknown as ProgramLog[])
    setLoading(false)
  }

  // โหลดโปรแกรมเมื่อ trainerId เปลี่ยน
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchPrograms() }, [trainerId])

  // ===== Effect: ดึงรายชื่อสมาชิกที่เคยจองกับเทรนเนอร์นี้ =====
  useEffect(() => {
    if (!trainerId) return
    supabase
      .from('bookings')
      .select('user_id, profiles(full_name)')
      .eq('trainer_id', trainerId)
      .then(({ data }) => {
        if (!data) return
        // กรองให้ไม่ซ้ำกัน (unique members)
        const seen = new Set<string>()
        const unique: { userId: string; name: string }[] = []
        data.forEach(b => {
          const prof = (b as unknown as { user_id: string; profiles?: { full_name: string | null } | null }).profiles
          if (!seen.has(b.user_id)) {
            seen.add(b.user_id)
            unique.push({ userId: b.user_id, name: prof?.full_name ?? 'ไม่ระบุชื่อ' })
          }
        })
        setMembers(unique)
        if (unique.length > 0 && !selMemberId) setSelMemberId(unique[0].userId)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainerId])

  // ===== ฟังก์ชัน: บันทึกโปรแกรมใหม่ =====
  const handleSave = async () => {
    if (!trainerId || !selMemberId || !formTitle.trim()) return
    const validEx = formExercises.filter(e => e.exercise_name.trim())
    if (!validEx.length) return
    setSaving(true)

    // สร้าง workout_log ก่อน
    const { data: logData } = await supabase
      .from('workout_logs')
      .insert({
        user_id:    selMemberId,
        trainer_id: trainerId,
        title:      formTitle,
        notes:      formNote || null,
      })
      .select()
      .single()

    if (logData) {
      // แล้วค่อยใส่ท่าออกกำลังกาย
      await supabase.from('workout_exercises').insert(
        validEx.map(e => ({
          workout_log_id: logData.id,
          exercise_name:  e.exercise_name.trim(),
          sets:           e.sets         ? parseInt(e.sets)         : null,
          reps:           e.reps         ? parseInt(e.reps)         : null,
          weight_kg:      e.weight_kg    ? parseFloat(e.weight_kg)  : null,
          duration_min:   e.duration_min ? parseInt(e.duration_min) : null,
        }))
      )
      await fetchPrograms()
    }

    // รีเซ็ตฟอร์ม
    setShowForm(false)
    setFormTitle('')
    setFormNote('')
    setFormExercises([blankEx()])
    setSaving(false)
  }

  // ===== Component: Exercise Card (ใช้ร่วมกันทั้งฟอร์มสร้าง/แก้ไข) =====
  const ExerciseForm = ({
    exercises,
    updateEx,
    setExercises,
  }: {
    exercises: ExerciseEntry[]
    updateEx: (idx: number, field: keyof ExerciseEntry, val: string) => void
    setExercises: React.Dispatch<React.SetStateAction<ExerciseEntry[]>>
  }) => (
    <div className="flex flex-col gap-3">
      {exercises.map((ex, idx) => (
        <div key={idx} className="bg-gray-50 dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          {/* Header Card */}
          <div className="flex items-center justify-between px-4 py-2.5 bg-white dark:bg-gray-700/40 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-purple-600 text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                {idx + 1}
              </span>
              <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">ท่าที่ {idx + 1}</span>
            </div>
            {exercises.length > 1 && (
              <button
                onClick={() => setExercises(prev => prev.filter((_, i) => i !== idx))}
                className="text-xs text-rose-400 hover:text-rose-500 flex items-center gap-0.5 font-medium transition">
                <X size={12} /> ลบ
              </button>
            )}
          </div>
          <div className="p-3.5">
            {/* ชื่อท่า */}
            <input
              type="text" value={ex.exercise_name}
              onChange={e => updateEx(idx, 'exercise_name', e.target.value)}
              placeholder="ชื่อท่า เช่น Squat, Bench Press, Pull Up..."
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 mb-3 transition"
            />
            <div className="grid grid-cols-3 gap-2">
              {/* Stepper เซต / ครั้ง */}
              {(['sets', 'reps'] as const).map(field => (
                <div key={field}>
                  <label className="text-[10px] text-gray-400 mb-1.5 block text-center font-medium">
                    {field === 'sets' ? 'เซต' : 'ครั้ง'}
                  </label>
                  <div className="flex items-center border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-900">
                    <button
                      onClick={() => {
                        const newVal = Math.max(1, parseInt(ex[field] || '1') - 1)
                        updateEx(idx, field, String(newVal))
                      }}
                      className="w-7 flex items-center justify-center text-gray-400 hover:text-purple-500 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition text-base font-bold py-1.5">
                      −
                    </button>
                    <input
                      type="number" min={1} value={ex[field]}
                      onChange={e => updateEx(idx, field, e.target.value)}
                      className="flex-1 w-0 text-center text-xs font-bold text-gray-800 dark:text-white bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <button
                      onClick={() => {
                        const newVal = parseInt(ex[field] || '0') + 1
                        updateEx(idx, field, String(newVal))
                      }}
                      className="w-7 flex items-center justify-center text-gray-400 hover:text-purple-500 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition text-base font-bold py-1.5">
                      +
                    </button>
                  </div>
                </div>
              ))}
              {/* น้ำหนัก */}
              <div>
                <label className="text-[10px] text-gray-400 mb-1.5 block text-center font-medium">น้ำหนัก</label>
                <div className="relative">
                  <input
                    type="number" step="0.5" value={ex.weight_kg}
                    onChange={e => updateEx(idx, 'weight_kg', e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-800 dark:text-white px-2 pr-6 py-2 text-xs text-center focus:outline-none focus:ring-2 focus:ring-purple-400 transition"
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-gray-400">kg</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  )

  // ===== Modal: แก้ไขโปรแกรมที่มีอยู่แล้ว =====
  const EditModal = () => (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 bg-gradient-to-r from-violet-600 to-purple-700 rounded-t-3xl flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                <Pencil size={15} className="text-white" />
              </div>
              <div>
                <p className="text-white font-bold text-sm">แก้ไขโปรแกรม</p>
                <p className="text-purple-200 text-xs mt-0.5 truncate max-w-[200px]">{editProg?.title ?? ''}</p>
              </div>
            </div>
            <button onClick={() => setEditProg(null)}
              className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition">
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5 flex flex-col gap-5">
          {/* ชื่อโปรแกรม (chip + input) */}
          <div>
            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">โปรแกรมการออกกำลังกาย</p>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {SESSION_TYPES.map(t => (
                <button key={t} onClick={() => setEditTitle(t)}
                  className={`text-xs px-3 py-1.5 rounded-xl border-2 font-semibold transition
                    ${editTitle === t
                      ? 'bg-purple-600 border-purple-600 text-white'
                      : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-purple-400 hover:text-purple-500'}`}>
                  {t}
                </button>
              ))}
            </div>
            <input
              type="text" value={editTitle}
              onChange={e => setEditTitle(e.target.value)}
              placeholder="ชื่อโปรแกรม..."
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 transition"
            />
          </div>

          {/* ท่าออกกำลังกาย */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">ท่าออกกำลังกาย</p>
              <button onClick={() => setEditExercises(prev => [...prev, blankEx()])}
                className="flex items-center gap-1 text-xs text-purple-500 hover:text-purple-600 font-semibold transition">
                <Plus size={13} /> เพิ่มท่า
              </button>
            </div>
            <ExerciseForm exercises={editExercises} updateEx={updateEditEx} setExercises={setEditExercises} />
          </div>

          {/* คำแนะนำ */}
          <div>
            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">คำแนะนำจากเทรนเนอร์</p>
            <textarea
              value={editNote}
              onChange={e => setEditNote(e.target.value)}
              rows={2}
              placeholder="เช่น ให้พักระหว่างเซต 60 วินาที..."
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 transition resize-none"
            />
          </div>
        </div>

        {/* Footer ปุ่มยกเลิก/บันทึก */}
        <div className="flex gap-3 px-6 py-4 border-t border-gray-100 dark:border-gray-800 flex-shrink-0">
          <button onClick={() => setEditProg(null)}
            className="flex-1 py-3 rounded-2xl border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition">
            ยกเลิก
          </button>
          <button
            onClick={handleEditSave}
            disabled={editSaving || !editTitle.trim() || editExercises.every(e => !e.exercise_name.trim())}
            className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-700 hover:from-violet-700 hover:to-purple-800 text-white text-sm font-semibold transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm">
            {editSaving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
          </button>
        </div>
      </div>
    </div>
  )

  // ===== Modal: สร้างโปรแกรมใหม่ =====
  const ProgramFormModal = () => (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]">

        {/* Header */}
        <div className="px-6 pt-5 pb-4 bg-gradient-to-r from-purple-600 to-violet-600 rounded-t-3xl flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                <ClipboardList size={16} className="text-white" />
              </div>
              <div>
                <p className="text-white font-bold text-sm">กำหนดโปรแกรมใหม่</p>
                <p className="text-purple-200 text-xs mt-0.5">สร้างโปรแกรมเพิ่มให้สมาชิก</p>
              </div>
            </div>
            <button onClick={() => setShowForm(false)}
              className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition">
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-6 py-5 flex flex-col gap-5">

          {/* 1. เลือกสมาชิก */}
          <div>
            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">เลือกสมาชิก</p>
            {members.length === 0 ? (
              <p className="text-xs text-gray-400">ยังไม่มีสมาชิกที่จอง</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {members.map(m => (
                  <button key={m.userId} onClick={() => setSelMemberId(m.userId)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition
                      ${selMemberId === m.userId
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-purple-50 dark:hover:bg-purple-900/20 hover:text-purple-600'}`}>
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0
                      ${selMemberId === m.userId ? 'bg-white/20 text-white' : 'bg-purple-100 dark:bg-purple-900/50 text-purple-600'}`}>
                      {m.name.charAt(0).toUpperCase()}
                    </span>
                    {m.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2. ชื่อโปรแกรม (chip + input) */}
          <div>
            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">โปรแกรมการออกกำลังกาย</p>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {SESSION_TYPES.map(t => (
                <button key={t} onClick={() => setFormTitle(t)}
                  className={`text-xs px-3 py-1.5 rounded-xl border-2 font-semibold transition
                    ${formTitle === t
                      ? 'bg-purple-600 border-purple-600 text-white'
                      : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-purple-400 hover:text-purple-500'}`}>
                  {t}
                </button>
              ))}
            </div>
            <input
              type="text" value={formTitle}
              onChange={e => setFormTitle(e.target.value)}
              placeholder="หรือพิมพ์ชื่อโปรแกรมเอง เช่น Upper Hypertrophy..."
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 transition"
            />
          </div>

          {/* 3. ท่าออกกำลังกาย */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">ท่าออกกำลังกาย</p>
              <button onClick={() => setFormExercises(prev => [...prev, blankEx()])}
                className="flex items-center gap-1 text-xs text-purple-500 hover:text-purple-600 font-semibold transition">
                <Plus size={13} /> เพิ่มท่า
              </button>
            </div>
            <ExerciseForm exercises={formExercises} updateEx={updateFormEx} setExercises={setFormExercises} />
          </div>

          {/* 4. คำแนะนำ */}
          <div>
            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">คำแนะนำจากเทรนเนอร์</p>
            <textarea
              value={formNote}
              onChange={e => setFormNote(e.target.value)}
              rows={2}
              placeholder="เช่น ให้พักระหว่างเซต 60 วินาที, โฟกัส mind-muscle connection..."
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 transition resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-gray-100 dark:border-gray-800 flex-shrink-0">
          <button onClick={() => setShowForm(false)}
            className="flex-1 py-3 rounded-2xl border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition">
            ยกเลิก
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !formTitle.trim() || !selMemberId || formExercises.every(e => !e.exercise_name.trim())}
            className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white text-sm font-semibold transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm">
            {saving ? 'กำลังบันทึก...' : 'บันทึกโปรแกรม'}
          </button>
        </div>
      </div>
    </div>
  )

  // ===== Loading State =====
  if (loading) return (
    <div className="flex items-center justify-center h-40">
      <div className="w-4 h-4 border-2 border-purple-300 border-t-purple-600 rounded-full animate-spin" />
    </div>
  )

  // ปุ่มสร้างโปรแกรมใหม่ (ใช้หลายที่)
  const AddButton = () => (
    <button
      onClick={() => {
        setFormTitle('')
        setFormNote('')
        setFormExercises([blankEx()])
        setShowForm(true)
      }}
      className="flex items-center gap-2 text-sm px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold transition active:scale-95 shadow-sm">
      <Plus size={15} /> กำหนดโปรแกรม
    </button>
  )

  // ===== กรณียังไม่มีโปรแกรม =====
  if (programs.length === 0) return (
    <>
      <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700">
        <ClipboardList size={32} className="text-gray-300 dark:text-gray-600 mb-3" />
        <p className="text-sm text-gray-500 dark:text-gray-400">ยังไม่มีโปรแกรมที่สร้าง</p>
        <p className="text-xs text-gray-400 mt-1 mb-4">กดสร้างโปรแกรมจากหน้าตารางนัด หรือกดปุ่มด้านล่าง</p>
        <AddButton />
      </div>
      {showForm && <ProgramFormModal />}
    </>
  )

  // ===== จัดกลุ่มโปรแกรมตามชื่อ member =====
  const byMember = programs.reduce<Record<string, { name: string; items: ProgramLog[] }>>((acc, p) => {
    const name = (p.profiles as { full_name: string | null } | null)?.full_name ?? 'ไม่ระบุชื่อ'
    if (!acc[name]) acc[name] = { name, items: [] }
    acc[name].items.push(p)
    return acc
  }, {})

  return (
    <>
      {/* Header พร้อมปุ่มสร้างโปรแกรม */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          โปรแกรมทั้งหมด <span className="text-gray-400 font-normal">({programs.length})</span>
        </p>
        <AddButton />
      </div>

      {/* ===== แสดงโปรแกรมแบบจัดกลุ่มตาม Member ===== */}
      <div className="flex flex-col gap-4">
        {Object.values(byMember).map(({ name, items }) => (
          <div key={name} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
            {/* Member Header */}
            <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100 dark:border-gray-700">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center text-white font-bold text-base flex-shrink-0 shadow-sm">
                {name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-800 dark:text-white">{name}</p>
                <p className="text-xs text-gray-400 mt-0.5">{items.length} โปรแกรม</p>
              </div>
            </div>

            {/* รายการโปรแกรมของ member นี้ */}
            <div className="divide-y divide-gray-50 dark:divide-gray-700/60">
              {items.map(p => {
                const exs    = p.workout_exercises ?? []
                const isOpen = expanded === p.id

                // แสดงวันที่บันทึก (ถ้าวันนี้ แสดง "วันนี้")
                const d = new Date(p.logged_at)
                const dateLabel = d.toDateString() === new Date().toDateString()
                  ? 'วันนี้'
                  : d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })

                return (
                  <div key={p.id}>
                    {/* แถวโปรแกรม */}
                    <div className="flex items-center gap-3 px-5 py-3.5 hover:bg-gray-50/60 dark:hover:bg-gray-700/30 transition">
                      <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center flex-shrink-0">
                        <ClipboardList size={14} className="text-purple-600 dark:text-purple-400" />
                      </div>
                      {/* กดตรงนี้เพื่อขยาย/ย่อรายละเอียด */}
                      <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setExpanded(isOpen ? null : p.id)}>
                        <p className="text-sm font-semibold text-gray-800 dark:text-white truncate">
                          {p.title ?? 'Workout Session'}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">{dateLabel} · {exs.length} ท่า</p>
                      </div>
                      {/* ปุ่มแก้ไข + ขยาย/ย่อ */}
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button
                          onClick={e => { e.stopPropagation(); openEdit(p) }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 transition">
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => setExpanded(isOpen ? null : p.id)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition">
                          {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                      </div>
                    </div>

                    {/* รายละเอียดท่าออกกำลังกาย (เมื่อขยาย) */}
                    {isOpen && (
                      <div className="px-5 pb-4 bg-gray-50/50 dark:bg-gray-700/20">
                        {/* โน้ตจากเทรนเนอร์ */}
                        {p.notes && (
                          <div className="mb-3 flex items-start gap-2 px-3 py-2.5 bg-purple-50 dark:bg-purple-900/20 rounded-xl border border-purple-100 dark:border-purple-800 text-xs text-purple-700 dark:text-purple-300">
                            <UserCheck size={12} className="mt-0.5 flex-shrink-0" />
                            <span>{p.notes}</span>
                          </div>
                        )}
                        {/* รายการท่า */}
                        <div className="flex flex-col gap-1.5">
                          {exs.map((ex, i) => (
                            <div key={ex.id} className="flex items-center gap-3 bg-white dark:bg-gray-700/60 rounded-xl px-3.5 py-2.5 border border-gray-100 dark:border-gray-600">
                              <span className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-900/60 text-purple-600 dark:text-purple-400 flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                                {i + 1}
                              </span>
                              <span className="flex-1 text-sm font-medium text-gray-800 dark:text-white">{ex.exercise_name}</span>
                              <div className="flex gap-1.5 text-xs">
                                {ex.sets      != null && <span className="px-2 py-0.5 bg-gray-50 dark:bg-gray-700 rounded-lg border border-gray-100 dark:border-gray-600 text-gray-500">{ex.sets} เซต</span>}
                                {ex.reps      != null && <span className="px-2 py-0.5 bg-gray-50 dark:bg-gray-700 rounded-lg border border-gray-100 dark:border-gray-600 text-gray-500">{ex.reps} ครั้ง</span>}
                                {ex.weight_kg != null && <span className="px-2 py-0.5 bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-lg border border-purple-100 dark:border-purple-800 font-semibold">{ex.weight_kg} kg</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* แสดง Modal สร้าง/แก้ไขเมื่อจำเป็น */}
      {showForm && <ProgramFormModal />}
      {editProg && <EditModal />}
    </>
  )
}

// =============================================================
// ===== Main Page: TrainerDashboard ============================
// หน้าหลักของเทรนเนอร์ — มี 3 tab:
//   1. ตารางนัด  2. โปรแกรม  3. ตารางเวลา
// =============================================================
export default function TrainerDashboard() {
  // ดึงข้อมูลนัดหมายจาก hook (สำหรับแสดงตัวเลขสถิติ)
  const { bookings, todayBookings, loading } = useTrainerBookings()

  // tab ที่กำลังแสดง
  const [tab, setTab] = useState<'bookings' | 'schedule' | 'programs'>('bookings')

  // id ของเทรนเนอร์ที่ login อยู่ (ใช้กรองโปรแกรม)
  const [myTrainerId, setMyTrainerId] = useState<string | null>(null)

  // ===== Effect: หา trainer id ของตัวเอง =====
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      supabase
        .from('trainers')
        .select('id')
        .eq('user_id', user.id)
        .single()
        .then(({ data }) => { if (data) setMyTrainerId(data.id) })
    })
  }, [])

  // ===== คำนวณสถิติสรุปจากรายการจอง =====
  const pendingCount   = bookings.filter(b => b.status === 'pending').length
  const confirmedCount = bookings.filter(b => b.status === 'confirmed').length
  const completedCount = bookings.filter(b => b.status === 'completed').length

  // ===== Loading State =====
  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="flex items-center gap-2 text-gray-400">
        <div className="w-5 h-5 border-2 border-purple-300 border-t-purple-600 rounded-full animate-spin" />
        กำลังโหลด...
      </div>
    </div>
  )

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">

      {/* ===== แถวสถิติสรุป 4 ช่อง ===== */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {[
          { label: 'นัดวันนี้',   value: todayBookings.length, icon: <Clock size={16} />,        bg: 'bg-sky-50 dark:bg-sky-900/30',        color: 'text-sky-600 dark:text-sky-400' },
          { label: 'รอยืนยัน',   value: pendingCount,         icon: <AlertCircle size={16} />,   bg: 'bg-amber-50 dark:bg-amber-900/30',    color: 'text-amber-600 dark:text-amber-400' },
          { label: 'ยืนยันแล้ว', value: confirmedCount,       icon: <Dumbbell size={16} />,      bg: 'bg-purple-50 dark:bg-purple-900/30',  color: 'text-purple-600 dark:text-purple-400' },
          { label: 'เสร็จแล้ว',  value: completedCount,       icon: <CheckCircle2 size={16} />,  bg: 'bg-emerald-50 dark:bg-emerald-900/30', color: 'text-emerald-600 dark:text-emerald-400' },
        ].map(({ label, value, icon, bg, color }) => (
          <div key={label} className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-4 shadow-sm text-center">
            <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center mx-auto mb-2`}>
              <span className={color}>{icon}</span>
            </div>
            <p className="text-2xl font-bold text-gray-800 dark:text-white leading-tight">{value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* ===== Tab Navigation ===== */}
      <div className="flex gap-1.5 mb-5 p-1 bg-gray-100 dark:bg-gray-800 rounded-2xl w-fit">
        {[
          { key: 'bookings',  label: 'ตารางนัด',  icon: <CalendarDays size={14} /> },
          { key: 'programs',  label: 'โปรแกรม',   icon: <ClipboardList size={14} /> },
          { key: 'schedule',  label: 'ตารางเวลา', icon: <Clock size={14} /> },
        ].map(({ key, label, icon }) => (
          <button key={key} onClick={() => setTab(key as typeof tab)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition
              ${tab === key
                ? 'bg-white dark:bg-gray-700 text-purple-600 dark:text-purple-400 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'}`}>
            {icon} {label}
          </button>
        ))}
      </div>

      {/* ===== เนื้อหาของแต่ละ Tab ===== */}
      <div>
        {tab === 'bookings'  && <BookingsTab />}
        {tab === 'programs'  && <ProgramsTab trainerId={myTrainerId} />}
        {tab === 'schedule'  && <ScheduleTab />}
      </div>
    </div>
  )
}
