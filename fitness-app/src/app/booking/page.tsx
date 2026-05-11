'use client'
import { useState } from 'react'
import { useBookings } from '../hooks/useBookings'
import { useTrainers } from '../hooks/useTrainers'
import { useMemberPackages } from '../hooks/usePackages'
import { useMyReviews } from '../hooks/useReviews'
import { useTrainerAvailability, DAY_NAMES_SHORT, DAY_NAMES } from '../hooks/useTrainerSchedule'
import { Ticket, CalendarDays, ClipboardList, AlertTriangle, Check, Star, Clock, X, ChevronRight } from 'lucide-react'

// ─────────────────────────────────────────────────────────────
// statusConfig: กำหนดสีและชื่อสำหรับสถานะการจองแต่ละแบบ
// ใช้เพื่อแสดง badge สี (pending=เหลือง, confirmed=เขียว, completed=ฟ้า, cancelled=แดง)
// ─────────────────────────────────────────────────────────────
const statusConfig: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  pending:   { bg: 'bg-amber-50 dark:bg-amber-900/30',   text: 'text-amber-600 dark:text-amber-400',   dot: 'bg-amber-400',   label: 'รอยืนยัน' },
  confirmed: { bg: 'bg-emerald-50 dark:bg-emerald-900/30', text: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500', label: 'ยืนยันแล้ว' },
  completed: { bg: 'bg-sky-50 dark:bg-sky-900/30',     text: 'text-sky-600 dark:text-sky-400',     dot: 'bg-sky-500',    label: 'เสร็จแล้ว' },
  cancelled: { bg: 'bg-rose-50 dark:bg-rose-900/30',    text: 'text-rose-500 dark:text-rose-400',    dot: 'bg-rose-400',   label: 'ยกเลิก' },
}

// timezone กรุงเทพฯ ใช้แปลงเวลาให้ถูกต้องตาม zone ไทย
const TZ = 'Asia/Bangkok'

// ─────────────────────────────────────────────────────────────
// formatDateTime: แปลง ISO string เป็นวันที่และเวลาภาษาไทย
// เช่น "2025-06-01T10:00:00Z" → "1 มิ.ย. 2568  10:00 น."
// ─────────────────────────────────────────────────────────────
const formatDateTime = (dateStr: string | null) => {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  const date = d.toLocaleDateString('th-TH', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' })
  const time = d.toLocaleTimeString('th-TH', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
  return `${date}  ${time} น.`
}

// ─────────────────────────────────────────────────────────────
// formatExpiry: แสดงสถานะวันหมดอายุแพ็กเกจเป็นข้อความภาษาไทย
// เช่น หมดอายุแล้ว / หมดอายุวันนี้ / เหลือ 5 วัน
// ─────────────────────────────────────────────────────────────
const formatExpiry = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  const exp = new Date(y, m - 1, d)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diff = Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (diff < 0)  return 'หมดอายุแล้ว'
  if (diff === 0) return 'หมดอายุวันนี้'
  if (diff <= 7)  return `เหลือ ${diff} วัน`
  return `เหลือ ${diff} วัน`
}

// ─────────────────────────────────────────────────────────────
// getExpiryColor: เลือกสีข้อความวันหมดอายุตามความเร่งด่วน
// ≤3 วัน = แดง, ≤7 วัน = เหลือง, มากกว่า = เทา
// ─────────────────────────────────────────────────────────────
const getExpiryColor = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  const diff = Math.round((new Date(y, m - 1, d).getTime() - new Date().setHours(0,0,0,0)) / 86400000)
  if (diff <= 3) return 'text-rose-500'
  if (diff <= 7) return 'text-amber-500'
  return 'text-gray-400'
}

// ─────────────────────────────────────────────────────────────
// getNextDateForDay: คำนวณวันที่ถัดไปของวันในสัปดาห์ที่ต้องการ
// เช่น ถ้าวันนี้จันทร์ และต้องการวันพุธ → คืนวันพุธถัดไปเป็น YYYY-MM-DD
// ใช้ Intl.DateTimeFormat เพื่อให้ได้วันปัจจุบันในเวลาไทย (ไม่ใช่ UTC)
// ─────────────────────────────────────────────────────────────
function getNextDateForDay(dayOfWeek: number): string {
  // แยกส่วนต่าง ๆ ของวันที่ปัจจุบันตาม timezone ไทย
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short'
  }).formatToParts(new Date())

  const year    = parts.find(p => p.type === 'year')!.value
  const month   = parts.find(p => p.type === 'month')!.value
  const day     = parts.find(p => p.type === 'day')!.value
  const weekday = parts.find(p => p.type === 'weekday')!.value

  // แมปชื่อวันภาษาอังกฤษ → หมายเลขวัน (0=อาทิตย์ ... 6=เสาร์)
  const days: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

  // คำนวณจำนวนวันที่ต้องเดินหน้าไป
  let diff = dayOfWeek - (days[weekday] ?? 0)
  if (diff < 0) diff += 7  // ถ้าวันที่ต้องการผ่านไปแล้ว ให้วนรอบสัปดาห์หน้า

  const base = new Date(`${year}-${month}-${day}`)
  base.setDate(base.getDate() + diff)

  // คืนค่าเป็น YYYY-MM-DD
  return base.toISOString().split('T')[0]
}

// ─────────────────────────────────────────────────────────────
// TrainerScheduleCard: การ์ดแสดงตารางว่างของเทรนเนอร์แต่ละคน
// - แสดง grid 7 วัน (อา-ส) สีเขียว = มีช่องว่าง
// - กดวันแล้วแสดงสล็อตเวลา → กดสล็อตเพื่อเปิด modal จอง
// ─────────────────────────────────────────────────────────────
function TrainerScheduleCard({
  trainer,
  onBook,
}: {
  trainer: { id: string; full_name: string; specialty: string | null; experience_years: number }
  onBook: (trainerId: string, date: string, time: string) => void
}) {
  const { availability, hasAvailability } = useTrainerAvailability(trainer.id)
  const [activeDay, setActiveDay] = useState<number | null>(null)

  // หาวันที่มีช่องว่าง (ไม่ซ้ำ) และเรียงลำดับ
  const availableDays = Array.from(new Set(availability.map(a => a.day_of_week))).sort()

  // ฟิลเตอร์ช่องว่างตามวันที่เลือก
  const slotsForDay   = (day: number) => availability.filter(a => a.day_of_week === day)

  // ชื่อวันภาษาไทยย่อ (อา, จ, อ, พ, พฤ, ศ, ส)
  const DAY_SHORT     = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
      {/* Header: ชื่อ-นามสกุลเทรนเนอร์ และ badge "ว่าง N วัน" */}
      <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-100 dark:border-gray-700">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center text-white font-bold text-base flex-shrink-0 shadow-sm">
          {trainer.full_name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm text-gray-800 dark:text-white leading-tight">{trainer.full_name}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">{trainer.specialty ?? 'General Training'} · {trainer.experience_years} ปี</p>
        </div>
        {hasAvailability && (
          <span className="flex items-center gap-1 text-[11px] bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 px-2.5 py-1 rounded-full font-semibold flex-shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            ว่าง {availableDays.length} วัน
          </span>
        )}
      </div>

      <div className="px-4 py-3">
        {/* กรณีเทรนเนอร์ยังไม่ตั้งตาราง */}
        {!hasAvailability ? (
          <div className="flex items-center gap-2 py-3 justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-gray-300 flex-shrink-0" />
            <p className="text-xs text-gray-400">ยังไม่ได้ตั้งตารางเวลา</p>
          </div>
        ) : (
          <>
            {/* Grid 7 วัน: วันสีเขียว = มีช่องว่าง, กดได้ */}
            <div className="grid grid-cols-7 gap-1 mb-3">
              {[0,1,2,3,4,5,6].map(day => {
                const hasSlot  = availableDays.includes(day)
                const isActive = activeDay === day
                return (
                  <button key={day}
                    onClick={() => hasSlot ? setActiveDay(isActive ? null : day) : undefined}
                    disabled={!hasSlot}
                    className={`flex flex-col items-center py-2 rounded-xl transition-all text-center
                      ${isActive
                        ? 'bg-violet-600 shadow-sm scale-105'
                        : hasSlot
                          ? 'bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700 hover:scale-105'
                          : 'bg-gray-50 dark:bg-gray-700/30 cursor-default opacity-40'
                      }`}
                  >
                    <span className={`text-[10px] font-bold leading-tight
                      ${isActive ? 'text-white' : hasSlot ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400'}`}>
                      {DAY_SHORT[day]}
                    </span>
                    {/* แสดงจำนวนสล็อตใต้ชื่อวัน */}
                    {hasSlot && (
                      <span className={`text-[9px] mt-0.5 font-semibold
                        ${isActive ? 'text-white/70' : 'text-emerald-500'}`}>
                        {slotsForDay(day).length}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            {/* เมื่อกดวันแล้ว แสดงสล็อตเวลาให้เลือก */}
            {activeDay !== null ? (
              <div className="bg-violet-50 dark:bg-violet-900/20 rounded-xl p-3 border border-violet-100 dark:border-violet-800">
                <p className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 mb-2 flex items-center gap-1.5">
                  <CalendarDays size={11} />
                  {DAY_NAMES[activeDay]} · {new Date(getNextDateForDay(activeDay) + 'T00:00:00')
                    .toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {slotsForDay(activeDay).map(slot => (
                    <button key={slot.id}
                      onClick={() => onBook(trainer.id, getNextDateForDay(activeDay!), slot.start_time)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-semibold transition active:scale-95 shadow-sm"
                    >
                      <Clock size={10} />
                      {slot.start_time}–{slot.end_time}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-gray-400 text-center py-1">แตะวันสีเขียวเพื่อดูเวลาว่าง</p>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// TrainerSlotPicker: ตัวเลือกช่วงเวลาเทรนเนอร์ภายใน modal จอง
// ใช้เมื่อผู้ใช้เลือกเทรนเนอร์แล้ว → แสดง tab วัน → แสดงสล็อตเวลา
// กดสล็อตแล้วจะ highlight สีเขียวและส่งค่ากลับผ่าน onSelect
// ─────────────────────────────────────────────────────────────
function TrainerSlotPicker({ trainerId, selectedDate, selectedTime, onSelect }: {
  trainerId: string
  selectedDate: string
  selectedTime: string
  onSelect: (date: string, time: string) => void
}) {
  const { availability, hasAvailability } = useTrainerAvailability(trainerId)
  const [activeDay, setActiveDay] = useState<number | null>(null)

  // หาวันที่มีช่องว่าง (ไม่ซ้ำ) เรียงลำดับ
  const availableDays = Array.from(new Set(availability.map(a => a.day_of_week))).sort()

  // ฟิลเตอร์ช่องว่างตามวันที่เลือก
  const slotsForDay   = (day: number) => availability.filter(a => a.day_of_week === day)

  // ถ้าเทรนเนอร์ยังไม่ตั้งตาราง ให้แสดงข้อความแจ้ง
  if (!hasAvailability) return (
    <p className="text-xs text-gray-400 mt-2 italic">เทรนเนอร์ยังไม่ได้กำหนดตารางเวลา</p>
  )

  return (
    <div className="mt-3 p-3.5 bg-violet-50 dark:bg-violet-900/20 rounded-2xl border border-violet-200 dark:border-violet-700">
      <p className="text-xs font-semibold text-violet-600 dark:text-violet-400 mb-2.5 flex items-center gap-1.5">
        <CalendarDays size={12} /> ตารางว่างเทรนเนอร์ — แตะเพื่อเลือก
      </p>

      {/* Tab วันที่มีช่องว่าง */}
      <div className="flex flex-wrap gap-1.5 mb-2">
        {availableDays.map(day => (
          <button key={day} type="button"
            onClick={() => setActiveDay(activeDay === day ? null : day)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition
              ${activeDay === day
                ? 'bg-violet-600 text-white shadow-sm'
                : 'bg-white dark:bg-gray-700 border border-violet-200 dark:border-violet-600 text-violet-600 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-800'
              }`}>
            {DAY_NAMES_SHORT[day]}
          </button>
        ))}
      </div>

      {/* เมื่อเลือกวัน แสดงสล็อตเวลาให้กด */}
      {activeDay !== null && (
        <div className="flex flex-wrap gap-1.5 pt-2.5 border-t border-violet-200 dark:border-violet-700">
          {slotsForDay(activeDay).map(slot => {
            // คำนวณวันที่จริงที่จะจอง (วันถัดไปของวันนั้นใน zone ไทย)
            const nextDate  = getNextDateForDay(activeDay)
            // เช็คว่า slot นี้เป็นสล็อตที่เลือกอยู่หรือไม่ เพื่อแสดงสีต่างกัน
            const isSelected = selectedDate === nextDate && selectedTime === slot.start_time
            return (
              <button key={slot.id} type="button"
                onClick={() => onSelect(nextDate, slot.start_time)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition active:scale-95
                  ${isSelected
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'bg-white dark:bg-gray-700 border border-emerald-300 dark:border-emerald-600 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-50'
                  }`}>
                <Clock size={10} />
                {slot.start_time}–{slot.end_time}
                {isSelected && <Check size={10} />}
              </button>
            )
          })}
          {/* แสดงวันที่ที่จะจองเป็นข้อความยืนยัน */}
          <p className="w-full text-[10px] text-violet-500 dark:text-violet-400 mt-1">
            วันที่จะจอง: {new Date(getNextDateForDay(activeDay) + 'T00:00:00')
              .toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// ReviewModal: popup ให้คะแนนเทรนเนอร์หลังจบ session
// - เลือกดาว 1-5 → แสดงป้ายคำ (แย่มาก/พอใช้/ดี/ดีมาก/ยอดเยี่ยม)
// - พิมพ์ความคิดเห็นเพิ่มเติม (ไม่บังคับ)
// - กดส่งรีวิว หรือแก้ไขรีวิวเดิม
// ─────────────────────────────────────────────────────────────
function ReviewModal({
  booking,
  existingReview,
  onSubmit,
  onClose,
}: {
  booking: { id: string; trainer_id: string | null; trainers?: { full_name: string; specialty: string | null } }
  existingReview: { rating: number; comment: string | null } | null
  onSubmit: (rating: number, comment: string) => Promise<void>
  onClose: () => void
}) {
  // เริ่มต้นจากค่ารีวิวเดิม (ถ้ามี) หรือ 0 / ว่าง
  const [rating, setRating] = useState(existingReview?.rating ?? 0)
  const [comment, setComment] = useState(existingReview?.comment ?? '')
  const [submitting, setSubmitting] = useState(false)

  // ส่งรีวิว: ถ้ายังไม่เลือกดาวจะไม่ส่ง
  const handle = async () => {
    if (!rating) return
    setSubmitting(true)
    await onSubmit(rating, comment)
    setSubmitting(false)
  }

  // ป้ายคำอธิบายระดับดาว 1-5
  const ratingLabel = ['', 'แย่มาก', 'พอใช้', 'ดี', 'ดีมาก', 'ยอดเยี่ยม']

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-sm shadow-2xl">
        {/* Header: ชื่อเทรนเนอร์และปุ่มปิด */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <div>
            <h3 className="font-bold text-gray-800 dark:text-white">ให้คะแนนเทรนเนอร์</h3>
            <p className="text-xs text-gray-400 mt-0.5">{booking.trainers?.full_name ?? 'เทรนเนอร์'}</p>
          </div>
          <button onClick={onClose}
            className="w-8 h-8 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400 hover:text-gray-600 transition">
            <X size={15} />
          </button>
        </div>

        <div className="px-6 py-5">
          {/* แถวดาว: กดเพื่อเลือกคะแนน */}
          <div className="flex justify-center gap-3 mb-2">
            {[1, 2, 3, 4, 5].map(s => (
              <button key={s} onClick={() => setRating(s)}
                className={`transition-transform hover:scale-110 active:scale-95 ${s <= rating ? 'text-yellow-400' : 'text-gray-200 dark:text-gray-700'}`}>
                <Star size={34} fill="currentColor" />
              </button>
            ))}
          </div>
          {/* ป้ายคำอธิบายระดับที่เลือก */}
          {rating > 0 && (
            <p className="text-center text-sm font-medium text-gray-500 dark:text-gray-400 mb-4">{ratingLabel[rating]}</p>
          )}

          {/* ช่องความคิดเห็น (ไม่บังคับ) */}
          <div className="mb-5">
            <label className="text-xs text-gray-400 mb-1.5 block font-medium">ความคิดเห็น (ไม่บังคับ)</label>
            <textarea value={comment} onChange={e => setComment(e.target.value)} rows={3}
              placeholder="แชร์ประสบการณ์การเทรนของคุณ..."
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400 resize-none transition" />
          </div>

          {/* ปุ่ม ยกเลิก / ส่งรีวิว */}
          <div className="flex gap-3">
            <button onClick={onClose}
              className="flex-1 py-3 rounded-2xl border border-gray-200 dark:border-gray-700 text-gray-500 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition">
              ยกเลิก
            </button>
            <button onClick={handle} disabled={!rating || submitting}
              className={`flex-1 py-3 rounded-2xl text-white text-sm font-semibold transition active:scale-95
                ${!rating || submitting ? 'bg-gray-200 dark:bg-gray-700 cursor-not-allowed text-gray-400' : 'bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-500 hover:to-amber-600 shadow-sm'}`}>
              {submitting ? 'กำลังบันทึก...' : existingReview ? 'แก้ไขรีวิว' : 'ส่งรีวิว'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// BookingPage: หน้าหลักของการจองคลาส
// - แสดงแพ็กเกจที่มีอยู่ (groupedPackages)
// - แสดงตารางว่างเทรนเนอร์ (TrainerScheduleCard)
// - แสดงรายการนัด (upcoming/past) พร้อม tab สลับ
// - modal: จองคลาสใหม่, ยืนยันยกเลิก, ให้คะแนนรีวิว
// ─────────────────────────────────────────────────────────────
export default function BookingPage() {
  // ดึงข้อมูลการจอง, เทรนเนอร์, แพ็กเกจ, รีวิวจาก hooks
  const { upcomingBookings, pastBookings, loading: bookingLoading, createBooking, cancelBooking } = useBookings()
  const { trainers, loading: trainerLoading } = useTrainers()
  const { memberPackages, loading: packageLoading } = useMemberPackages()
  const { submitReview, hasReviewed, getReview } = useMyReviews()

  // ─── state ควบคุม UI ───
  const [tab, setTab]           = useState<'upcoming' | 'past'>('upcoming')
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess]   = useState(false)

  // ข้อมูลฟอร์มจองคลาส
  const [form, setForm] = useState({ trainer_id: '', date: '', time: '', member_package_id: '', note: '' })

  // state สำหรับยืนยันยกเลิกนัด
  const [cancelId, setCancelId]       = useState<string | null>(null)
  const [cancelling, setCancelling]   = useState(false)

  // state สำหรับ modal รีวิว
  const [reviewBooking, setReviewBooking] = useState<typeof pastBookings[0] | null>(null)
  const [reviewSuccess, setReviewSuccess] = useState(false)

  // state แสดง error ในฟอร์มจอง
  const [bookingError, setBookingError]   = useState<string | null>(null)

  // ─────────────────────────────────────────────────────────────
  // canSubmit: เงื่อนไขที่ต้องครบก่อนกดปุ่มยืนยันจอง
  // ต้องเลือกเทรนเนอร์ + วันที่ + เวลา และต้องไม่อยู่ระหว่างส่งข้อมูล
  // ─────────────────────────────────────────────────────────────
  const canSubmit = !!form.trainer_id && !!form.date && !!form.time && !submitting

  // ─────────────────────────────────────────────────────────────
  // handleSubmit: สร้างการจองใหม่โดยแปลงวันที่+เวลาเป็น ISO
  // ใช้ +07:00 เพื่อระบุว่าเป็นเวลาไทย ก่อน convert เป็น UTC
  // ตรวจสอบว่าเวลาที่เลือกต้องไม่ผ่านมาแล้ว
  // ─────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!form.trainer_id || !form.date || !form.time) return

    // แปลงวันที่+เวลาในเขต +07:00 ให้เป็น ISO UTC
    const scheduled_at = new Date(`${form.date}T${form.time}:00+07:00`).toISOString()

    // ตรวจสอบว่าเวลาที่เลือกต้องอยู่ในอนาคต
    if (new Date(scheduled_at) <= new Date()) {
      setBookingError('ช่วงเวลาที่เลือกผ่านมาแล้ว กรุณาเลือกช่วงเวลาใหม่')
      return
    }

    setBookingError(null)
    setSubmitting(true)
    const { error } = await createBooking({
      trainer_id:        form.trainer_id,
      member_package_id: form.member_package_id || undefined,
      scheduled_at,
      note:              form.note || undefined,
    })

    if (!error) {
      // จองสำเร็จ: ปิด modal, reset ฟอร์ม, แสดง toast 4 วินาที
      setSuccess(true)
      setShowForm(false)
      setForm({ trainer_id: '', date: '', time: '', member_package_id: '', note: '' })
      setTimeout(() => setSuccess(false), 4000)
    }
    setSubmitting(false)
  }

  // ยืนยันการยกเลิกนัด
  const handleConfirmCancel = async () => {
    if (!cancelId) return
    setCancelling(true)
    await cancelBooking(cancelId)
    setCancelling(false)
    setCancelId(null)
  }

  // ส่งรีวิวให้เทรนเนอร์
  const handleReviewSubmit = async (rating: number, comment: string) => {
    if (!reviewBooking?.trainer_id) return
    await submitReview({
      trainer_id: reviewBooking.trainer_id,
      booking_id: reviewBooking.id,
      rating,
      comment: comment || undefined,
    })
    setReviewBooking(null)
    setReviewSuccess(true)
    setTimeout(() => setReviewSuccess(false), 3000)
  }

  // ─────────────────────────────────────────────────────────────
  // toLocalEndOfDay: แปลง "YYYY-MM-DD" เป็น Date ที่สิ้นสุดวัน 23:59:59
  // ใช้เพื่อเปรียบเทียบวันหมดอายุแพ็กเกจ (ยังไม่หมดอายุจนกว่าจะผ่านเที่ยงคืน)
  // ─────────────────────────────────────────────────────────────
  const toLocalEndOfDay = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number)
    const dt = new Date(y, m - 1, d)
    dt.setHours(23, 59, 59, 999)
    return dt
  }

  // กรองเฉพาะแพ็กเกจที่ยังไม่หมดอายุและยังมีครั้งเหลือ
  const activePackages = memberPackages.filter(mp =>
    toLocalEndOfDay(mp.expires_at) >= new Date() && mp.sessions_remaining > 0
  )

  // ─────────────────────────────────────────────────────────────
  // groupedPackages: รวมแพ็กเกจชื่อเดียวกันเข้าด้วยกันเพื่อแสดง
  // เช่น มี "แพ็ก 10 ครั้ง" 2 แพ็ก → แสดงเป็น 1 card รวม 20 ครั้ง
  // ใช้ expires_at ที่ใกล้ที่สุดเพื่อแสดงวันหมดอายุ
  // ─────────────────────────────────────────────────────────────
  const groupedPackages = activePackages.reduce((acc, mp) => {
    const key = mp.packages?.name ?? 'แพ็กเกจ'
    if (!acc[key]) {
      // สร้าง entry ใหม่สำหรับชื่อแพ็กเกจนี้
      acc[key] = { name: key, count: 0, sessionsRemaining: 0, expires_at: mp.expires_at, id: mp.id }
    }
    acc[key].count++
    acc[key].sessionsRemaining += mp.sessions_remaining
    // เก็บวันหมดอายุที่เร็วที่สุด (เผื่อแพ็กมีหลายชิ้น)
    if (toLocalEndOfDay(mp.expires_at) < toLocalEndOfDay(acc[key].expires_at)) {
      acc[key].expires_at = mp.expires_at
    }
    return acc
  }, {} as Record<string, { name: string; count: number; sessionsRemaining: number; expires_at: string; id: string }>)

  // แปลง object เป็น array เพื่อ map แสดงผล
  const packageGroups = Object.values(groupedPackages)

  // แสดง loading spinner ขณะโหลดข้อมูล
  if (bookingLoading || trainerLoading || packageLoading) return (
    <div className="flex items-center justify-center h-64">
      <div className="flex items-center gap-2 text-gray-400">
        <div className="w-4 h-4 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin" />
        กำลังโหลด...
      </div>
    </div>
  )

  return (
    <div className="p-6 max-w-4xl mx-auto">

      {/* ─── Header: ชื่อหน้าและปุ่มจองคลาส ─── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">การจองคลาส</h1>
          <p className="text-sm text-gray-400 mt-0.5">จองและติดตามนัดหมายของคุณ</p>
        </div>
        <button onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-2xl text-sm font-semibold transition active:scale-95 shadow-sm">
          <span className="text-base leading-none">+</span> จองคลาส
        </button>
      </div>

      {/* ─── Toast: แจ้งเตือนจองสำเร็จ ─── */}
      {success && (
        <div className="mb-4 flex items-center gap-3 px-4 py-3 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-700 rounded-2xl text-emerald-700 dark:text-emerald-300 text-sm">
          <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0">
            <Check size={13} className="text-white" />
          </div>
          จองคลาสเรียบร้อยแล้ว รอเทรนเนอร์ยืนยันนัดครับ
        </div>
      )}

      {/* ─── Toast: แจ้งเตือนส่งรีวิวสำเร็จ ─── */}
      {reviewSuccess && (
        <div className="mb-4 flex items-center gap-3 px-4 py-3 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700 rounded-2xl text-amber-700 dark:text-amber-300 text-sm">
          <Star size={16} className="text-amber-500 flex-shrink-0" fill="currentColor" />
          ส่งรีวิวเรียบร้อยแล้ว ขอบคุณสำหรับความคิดเห็น
        </div>
      )}

      {/* ─── ส่วนแพ็กเกจที่มีอยู่: แสดงสูงสุด 3 รายการ ─── */}
      {packageGroups.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-600 dark:text-gray-300">แพ็กเกจของฉัน</h2>
            <a href="/packages" className="flex items-center gap-0.5 text-xs text-blue-500 hover:text-blue-600 font-medium">
              ดูทั้งหมด <ChevronRight size={13} />
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {packageGroups.slice(0, 3).map(group => (
              <div key={group.name}
                className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm flex items-center gap-3 hover:shadow-md transition-shadow">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center flex-shrink-0">
                  <Ticket size={18} className="text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-gray-800 dark:text-white truncate">{group.name}</p>
                  <p className="text-xs text-blue-500 mt-0.5 font-medium">
                    {group.count > 1 ? `${group.count} แพ็ก · ` : ''}รวม {group.sessionsRemaining} ครั้ง
                  </p>
                  <p className={`text-xs mt-0.5 ${getExpiryColor(group.expires_at)}`}>{formatExpiry(group.expires_at)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── ตารางว่างเทรนเนอร์: แต่ละคาร์ดคือเทรนเนอร์ 1 คน ─── */}
      {trainers.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-600 dark:text-gray-300">ตารางว่างเทรนเนอร์</h2>
            <p className="text-[11px] text-gray-400 bg-gray-100 dark:bg-gray-800 px-2.5 py-1 rounded-full">
              แตะวัน → เลือกเวลา → จองได้เลย
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {trainers.map(trainer => (
              <TrainerScheduleCard key={trainer.id} trainer={trainer}
                onBook={(trainerId, date, time) => {
                  // เมื่อกดสล็อต ให้เติมค่าลงฟอร์มและเปิด modal จอง
                  setForm(prev => ({ ...prev, trainer_id: trainerId, date, time }))
                  setShowForm(true)
                }} />
            ))}
          </div>
        </div>
      )}

      {/* ─── Tabs: สลับระหว่าง "นัดที่จะมา" และ "ประวัติ" ─── */}
      <div className="flex gap-1.5 mb-4 p-1 bg-gray-100 dark:bg-gray-800 rounded-2xl w-fit">
        {[
          { key: 'upcoming', label: 'นัดที่จะมา', count: upcomingBookings.length },
          { key: 'past',     label: 'ประวัติ',    count: pastBookings.length },
        ].map(({ key, label, count }) => (
          <button key={key} onClick={() => setTab(key as typeof tab)}
            className={`px-4 py-1.5 rounded-xl text-sm font-medium transition flex items-center gap-2
              ${tab === key
                ? 'bg-white dark:bg-gray-700 text-gray-800 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
              }`}>
            {label}
            <span className={`text-[11px] px-1.5 py-0.5 rounded-full font-semibold
              ${tab === key ? 'bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300' : 'bg-gray-200 dark:bg-gray-700 text-gray-500'}`}>
              {count}
            </span>
          </button>
        ))}
      </div>

      {/* ─── รายการการจอง: แสดงตาม tab ที่เลือก ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {(tab === 'upcoming' ? upcomingBookings : pastBookings).length === 0 ? (
          // กรณีไม่มีข้อมูล
          <div className="col-span-2 flex flex-col items-center justify-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700">
            <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-3">
              {tab === 'upcoming'
                ? <CalendarDays size={24} className="text-gray-400" />
                : <ClipboardList size={24} className="text-gray-400" />
              }
            </div>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
              {tab === 'upcoming' ? 'ยังไม่มีนัด' : 'ยังไม่มีประวัติการจอง'}
            </p>
            {tab === 'upcoming' && (
              <button onClick={() => setShowForm(true)}
                className="mt-3 text-xs text-blue-500 hover:text-blue-600 font-medium">
                กด &ldquo;+ จองคลาส&rdquo; เพื่อเริ่มต้น
              </button>
            )}
          </div>
        ) : (
          // แสดงรายการการจองแต่ละรายการ
          (tab === 'upcoming' ? upcomingBookings : pastBookings).map(booking => {
            // ดึง style สำหรับสถานะของการจองนี้
            const statusStyle = statusConfig[booking.status]
            // เช็คว่าเคยรีวิว booking นี้ไปแล้วหรือยัง
            const reviewed = hasReviewed(booking.id)
            const existingReview = getReview(booking.id)
            return (
              <div key={booking.id}
                className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                <div className="px-5 py-4 flex items-start gap-3.5">
                  {/* Avatar เทรนเนอร์ + จุดสีแสดงสถานะ */}
                  <div className="relative flex-shrink-0">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white font-bold text-base shadow-sm">
                      {booking.trainers?.full_name?.charAt(0)?.toUpperCase() ?? 'T'}
                    </div>
                    <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-gray-800 ${statusStyle.dot}`} />
                  </div>

                  {/* ข้อมูลการจอง: ชื่อเทรนเนอร์, เวลา, หมายเหตุ, รีวิว */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-gray-800 dark:text-white text-sm">
                        {booking.trainers?.full_name ?? 'เทรนเนอร์'}
                      </p>
                      {booking.trainers?.specialty && (
                        <span className="text-[10px] text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full">
                          {booking.trainers.specialty}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                      <Clock size={11} /> {formatDateTime(booking.scheduled_at)}
                    </p>
                    {booking.note && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 italic bg-gray-50 dark:bg-gray-700/50 px-2.5 py-1 rounded-lg">
                        &ldquo;{booking.note}&rdquo;
                      </p>
                    )}
                    {/* แสดงดาวรีวิวถ้าเคยรีวิวแล้ว */}
                    {reviewed && existingReview && (
                      <div className="mt-2 flex items-center gap-1.5">
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: 5 }, (_, i) => (
                            <Star key={i} size={11}
                              className={i < existingReview.rating ? 'text-yellow-400' : 'text-gray-200 dark:text-gray-700'}
                              fill="currentColor" />
                          ))}
                        </div>
                        {existingReview.comment && (
                          <span className="text-[11px] text-gray-400 truncate">— {existingReview.comment}</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Badge สถานะ + ปุ่ม action (ยกเลิก / รีวิว) */}
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <span className={`text-[11px] px-2.5 py-1 rounded-full font-semibold ${statusStyle.bg} ${statusStyle.text}`}>
                      {statusStyle.label}
                    </span>
                    {/* ปุ่มยกเลิก: แสดงเฉพาะนัดที่ยังรอยืนยัน */}
                    {booking.status === 'pending' && (
                      <button onClick={() => setCancelId(booking.id)}
                        className="text-[11px] text-rose-400 hover:text-rose-500 font-medium transition">
                        ยกเลิกนัด
                      </button>
                    )}
                    {/* ปุ่มรีวิว: แสดงเฉพาะนัดที่เสร็จแล้วและมีเทรนเนอร์ */}
                    {booking.status === 'completed' && booking.trainer_id && (
                      <button onClick={() => setReviewBooking(booking)}
                        className={`text-[11px] px-2.5 py-1 rounded-xl font-semibold transition active:scale-95
                          ${reviewed
                            ? 'text-amber-500 border border-amber-200 dark:border-amber-700 hover:bg-amber-50 dark:hover:bg-amber-900/30'
                            : 'bg-gradient-to-r from-yellow-400 to-amber-500 text-white shadow-sm hover:from-yellow-500 hover:to-amber-600'
                          }`}>
                        <span className="flex items-center gap-1">
                          <Star size={10} fill="currentColor" />
                          {reviewed ? 'แก้ไขรีวิว' : 'ให้คะแนน'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* ─── Modal: ยืนยันการยกเลิกนัด ─── */}
      {cancelId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-3xl p-6 w-full max-w-sm shadow-2xl text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle size={26} className="text-amber-500" />
            </div>
            <h3 className="font-bold text-gray-800 dark:text-white mb-1">ยืนยันการยกเลิกนัด</h3>
            <p className="text-sm text-gray-400 mb-5">คุณแน่ใจหรือไม่ว่าต้องการยกเลิกนัดนี้?</p>
            <div className="flex gap-3">
              <button onClick={() => setCancelId(null)}
                className="flex-1 py-3 rounded-2xl border border-gray-200 dark:border-gray-700 text-gray-500 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition">
                ไม่ยกเลิก
              </button>
              <button onClick={handleConfirmCancel} disabled={cancelling}
                className={`flex-1 py-3 rounded-2xl text-white text-sm font-semibold transition active:scale-95
                  ${cancelling ? 'bg-gray-300 cursor-not-allowed' : 'bg-rose-500 hover:bg-rose-600'}`}>
                {cancelling ? 'กำลังยกเลิก...' : 'ยืนยันยกเลิก'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Modal: ให้คะแนนรีวิวเทรนเนอร์ ─── */}
      {reviewBooking && (
        <ReviewModal
          booking={reviewBooking}
          existingReview={getReview(reviewBooking.id)}
          onSubmit={handleReviewSubmit}
          onClose={() => setReviewBooking(null)}
        />
      )}

      {/* ─── Modal: ฟอร์มจองคลาสใหม่ ─── */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto">

            {/* Header ของ modal */}
            <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100 dark:border-gray-800">
              <div>
                <h3 className="font-bold text-gray-800 dark:text-white">จองคลาส</h3>
                <p className="text-xs text-gray-400 mt-0.5">กรอกข้อมูลเพื่อทำการจอง</p>
              </div>
              <button onClick={() => { setShowForm(false); setBookingError(null) }}
                className="w-8 h-8 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400 hover:text-gray-600 transition">
                <X size={16} />
              </button>
            </div>

            <div className="px-6 py-5 flex flex-col gap-5">

              {/* ─── เลือกเทรนเนอร์ + ตัวเลือกช่วงเวลา ─── */}
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2 block">เลือกเทรนเนอร์</label>
                <div className="flex flex-col gap-2">
                  {trainers.map(trainer => (
                    <button key={trainer.id}
                      onClick={() => setForm(prev => ({ ...prev, trainer_id: trainer.id }))}
                      className={`flex items-center gap-3 p-3 rounded-2xl border text-left transition
                        ${form.trainer_id === trainer.id
                          ? 'border-violet-400 bg-violet-50 dark:bg-violet-900/30'
                          : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'
                        }`}>
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-sm">
                        {trainer.full_name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-gray-800 dark:text-white">{trainer.full_name}</p>
                        <p className="text-xs text-gray-400">{trainer.specialty ?? 'General Training'} · {trainer.experience_years} ปี</p>
                      </div>
                      {/* checkmark เมื่อเทรนเนอร์นี้ถูกเลือก */}
                      {form.trainer_id === trainer.id && (
                        <div className="w-5 h-5 rounded-full bg-violet-500 flex items-center justify-center flex-shrink-0">
                          <Check size={12} className="text-white" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>

                {/* แสดง TrainerSlotPicker เมื่อเลือกเทรนเนอร์แล้ว */}
                {form.trainer_id && (
                  <TrainerSlotPicker
                    trainerId={form.trainer_id}
                    selectedDate={form.date}
                    selectedTime={form.time}
                    onSelect={(date, time) => setForm(prev => ({ ...prev, date, time }))}
                  />
                )}
              </div>

              {/* ─── เลือกแพ็กเกจ (ถ้ามี) ─── */}
              {activePackages.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2 block">แพ็กเกจที่ใช้</label>
                  <select value={form.member_package_id}
                    onChange={e => setForm(prev => ({ ...prev, member_package_id: e.target.value }))}
                    className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition">
                    <option value="">ไม่ใช้แพ็กเกจ (ชำระเงินแยก)</option>
                    {activePackages.map(mp => (
                      <option key={mp.id} value={mp.id}>
                        {mp.packages?.name} — เหลือ {mp.sessions_remaining} ครั้ง
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* ─── หมายเหตุ (ไม่บังคับ) ─── */}
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2 block">หมายเหตุ</label>
                <input type="text" placeholder="เช่น ต้องการเน้น cardio..." value={form.note}
                  onChange={e => setForm(prev => ({ ...prev, note: e.target.value }))}
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition" />
              </div>

              {/* ─── แสดง error ถ้าเวลาผ่านมาแล้ว ─── */}
              {bookingError && (
                <div className="flex items-center gap-2 text-sm text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-700 rounded-xl px-3.5 py-2.5">
                  <AlertTriangle size={14} className="flex-shrink-0" />
                  {bookingError}
                </div>
              )}

              {/* ─── ปุ่ม ยกเลิก / ยืนยันจอง ─── */}
              <div className="flex gap-3">
                <button onClick={() => { setShowForm(false); setBookingError(null) }}
                  className="flex-1 py-3 rounded-2xl border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition">
                  ยกเลิก
                </button>
                {/* ปุ่มจอง: disabled ถ้า canSubmit เป็น false */}
                <button onClick={handleSubmit}
                  disabled={!canSubmit}
                  className={`flex-1 py-3 rounded-2xl text-white text-sm font-semibold transition active:scale-95
                    ${!canSubmit
                      ? 'bg-gray-200 dark:bg-gray-700 cursor-not-allowed text-gray-400'
                      : 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 shadow-sm'
                    }`}>
                  {submitting ? 'กำลังจอง...' : !form.date || !form.time ? 'กรุณาเลือกช่วงเวลา' : 'ยืนยันการจอง'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
