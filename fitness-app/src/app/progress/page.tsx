'use client'
// นำเข้า hooks และ components ที่จำเป็นสำหรับหน้านี้
import { useState, useMemo, useEffect } from 'react'
import { useWeights, WeightEntry } from "../hooks/useWeights"
import WeightChart from "../components/WeightChart"
import LoadingSpinner from "../components/LoadingSpinner"
import { Scale, Flame, Dumbbell, TrendingUp, Clock, FileText, Plus, Pencil, ChevronDown } from 'lucide-react'

// ประเภทของตัวกรองประวัติน้ำหนัก (7 วัน / 30 วัน / ทั้งหมด / กำหนดเอง)
type HistoryFilter = 'week' | 'month' | 'all' | 'custom'

// จำนวนรายการที่แสดงตอนแรก และจำนวนที่เพิ่มขึ้นทุกครั้งที่กด "โหลดเพิ่ม"
const INITIAL_SHOW = 5
const LOAD_MORE_STEP = 5

export default function ProgressPage() {
  // ดึงข้อมูลน้ำหนักจาก hook — weights คืออาร์เรย์ทั้งหมด, latest คือรายการล่าสุด
  const { weights, loading, addWeight, updateWeight, latest } = useWeights()

  // ---- State ของฟอร์มบันทึกน้ำหนักใหม่ ----
  const [form, setForm] = useState({
    weight_kg: '',
    body_fat_pct: '',
    muscle_mass_kg: '',
    note: ''
  })
  const [submitting, setSubmitting] = useState(false)   // กำลังส่งข้อมูลอยู่หรือไม่
  const [success, setSuccess] = useState(false)          // บันทึกสำเร็จแล้วหรือไม่
  const [showForm, setShowForm] = useState(false)        // แสดง modal บันทึกหรือไม่

  // ---- State ของตัวกรองประวัติ ----
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('month')
  const [dateFrom, setDateFrom] = useState('')           // วันเริ่มต้น (กรณีเลือก "กำหนดเอง")
  const [dateTo, setDateTo] = useState('')               // วันสิ้นสุด (กรณีเลือก "กำหนดเอง")
  const [visibleCount, setVisibleCount] = useState(INITIAL_SHOW)     // จำนวนรายการที่แสดงในหน้า
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null) // วันที่เลือก (ไม่ได้ใช้ใน UI ปัจจุบัน)

  // เมื่อเปลี่ยนตัวกรอง ให้รีเซ็ตการแสดงผลกลับไปที่รายการแรก
  useEffect(() => {
    setVisibleCount(INITIAL_SHOW)
    setSelectedDateKey(null)
  }, [historyFilter, dateFrom, dateTo])

  // ---- State ของฟอร์มแก้ไขข้อมูลเดิม ----
  const [editEntry, setEditEntry] = useState<WeightEntry | null>(null)  // รายการที่กำลังแก้ไข
  const [editForm, setEditForm] = useState({ weight_kg: '', body_fat_pct: '', muscle_mass_kg: '', note: '' })
  const [editSubmitting, setEditSubmitting] = useState(false)

  // เปิด modal แก้ไข และโหลดข้อมูลเดิมเข้าฟอร์ม
  const openEdit = (w: WeightEntry) => {
    setEditEntry(w)
    setEditForm({
      weight_kg:      String(w.weight_kg),
      body_fat_pct:   w.body_fat_pct   != null ? String(w.body_fat_pct)   : '',
      muscle_mass_kg: w.muscle_mass_kg != null ? String(w.muscle_mass_kg) : '',
      note:           w.note ?? '',
    })
  }

  // บันทึกการแก้ไขข้อมูลน้ำหนัก
  const handleEditSubmit = async () => {
    if (!editEntry || !editForm.weight_kg) return
    setEditSubmitting(true)
    await updateWeight(editEntry.id, {
      weight_kg:      parseFloat(editForm.weight_kg),
      body_fat_pct:   editForm.body_fat_pct   ? parseFloat(editForm.body_fat_pct)   : null,
      muscle_mass_kg: editForm.muscle_mass_kg ? parseFloat(editForm.muscle_mass_kg) : null,
      note:           editForm.note || null,
    })
    setEditSubmitting(false)
    setEditEntry(null)
  }

  // บันทึกข้อมูลน้ำหนักใหม่ แล้วปิด modal และแสดงข้อความสำเร็จ 3 วินาที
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

  // คำนวณความต่างของน้ำหนักระหว่างครั้งล่าสุดกับครั้งก่อนหน้า
  // weights เรียง ascending → ครั้งก่อนล่าสุดคือ index ที่สองจากท้าย
  const previousEntry = weights.length >= 2 ? weights[weights.length - 2] : null
  const weightChange = latest && previousEntry
    ? parseFloat((latest.weight_kg - previousEntry.weight_kg).toFixed(1))
    : null

  // แปลงค่าไขมันเป็น label และสีตามเกณฑ์สุขภาพ
  const getFatStatus = (fat?: number | null) => {
    if (fat === null || fat === undefined) return null
    if (fat < 10) return { label: 'ต่ำมาก',  color: 'text-blue-400' }
    if (fat < 20) return { label: 'ดีมาก',   color: 'text-green-400' }
    if (fat < 25) return { label: 'ปกติ',    color: 'text-yellow-400' }
    return           { label: 'สูงเกิน',  color: 'text-red-400' }
  }
  const fatStatus = getFatStatus(latest?.body_fat_pct)

  // ---- useMemo ชุดที่ 1: กรองรายการตาม tab ที่เลือก (7 วัน / 30 วัน / ทั้งหมด / ช่วงวันที่กำหนด) ----
  // เรียงใหม่จากใหม่ไปเก่า แล้วตัดตามช่วงเวลา
  const filteredWeights = useMemo(() => {
    const now = new Date()
    const sortedNewestFirst = [...weights].reverse()

    if (historyFilter === 'week') {
      const cutoff = new Date(now)
      cutoff.setDate(now.getDate() - 7)
      return sortedNewestFirst.filter(w => new Date(w.recorded_at) >= cutoff)
    }
    if (historyFilter === 'month') {
      const cutoff = new Date(now)
      cutoff.setMonth(now.getMonth() - 1)
      return sortedNewestFirst.filter(w => new Date(w.recorded_at) >= cutoff)
    }
    if (historyFilter === 'custom') {
      return sortedNewestFirst.filter(w => {
        const recordedDate = new Date(w.recorded_at)
        const fromDate = dateFrom ? new Date(dateFrom) : null
        const toDate   = dateTo   ? new Date(dateTo + 'T23:59:59') : null
        if (fromDate && recordedDate < fromDate) return false
        if (toDate   && recordedDate > toDate)   return false
        return true
      })
    }
    return sortedNewestFirst
  }, [weights, historyFilter, dateFrom, dateTo])

  // ---- useMemo ชุดที่ 2: กรองเพิ่มเติมตามวันที่คลิกในกราฟ (ถ้ามี) ----
  // ถ้าไม่ได้เลือกวันใดเป็นพิเศษ จะใช้รายการจาก filteredWeights ตามเดิม
  const dateFilteredWeights = useMemo(() =>
    selectedDateKey
      ? filteredWeights.filter(w => new Date(w.recorded_at).toDateString() === selectedDateKey)
      : filteredWeights,
  [filteredWeights, selectedDateKey])

  // ---- useMemo ชุดที่ 3: ตัดเอาเฉพาะรายการที่จะแสดงบนหน้า (ตาม visibleCount) ----
  const visibleWeights = useMemo(() =>
    dateFilteredWeights.slice(0, visibleCount),
  [dateFilteredWeights, visibleCount])

  // ---- useMemo ชุดที่ 4: จัดกลุ่ม visibleWeights ตามวันที่ เพื่อแสดงเป็น section "วันนี้ / เมื่อวาน / ..." ----
  const groupedByDate = useMemo(() => {
    const groups: { dateLabel: string; entries: WeightEntry[] }[] = []

    visibleWeights.forEach(w => {
      const recordedDate = new Date(w.recorded_at)
      const today     = new Date()
      const yesterday = new Date()
      yesterday.setDate(today.getDate() - 1)

      // ตั้งชื่อ label ของวัน
      let label: string
      if (recordedDate.toDateString() === today.toDateString())     label = 'วันนี้'
      else if (recordedDate.toDateString() === yesterday.toDateString()) label = 'เมื่อวาน'
      else label = recordedDate.toLocaleDateString('th-TH', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      })

      // ถ้า group ล่าสุดมี label เดียวกัน ให้เพิ่มเข้าไป ไม่ต้องสร้าง group ใหม่
      const lastGroup = groups[groups.length - 1]
      if (lastGroup && lastGroup.dateLabel === label) {
        lastGroup.entries.push(w)
      } else {
        groups.push({ dateLabel: label, entries: [w] })
      }
    })

    return groups
  }, [visibleWeights])

  // แสดง loading spinner ขณะโหลดข้อมูล
  if (loading) return <LoadingSpinner />

  return (
    <div className="p-6 max-w-4xl mx-auto">

      {/* ===== Header: ชื่อหน้าและปุ่มบันทึกใหม่ ===== */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">ความคืบหน้า</h1>
          <p className="text-sm text-gray-400 mt-1">บันทึกและติดตามสุขภาพของคุณ</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl text-sm font-medium transition active:scale-95"
        >
          <Plus size={16} />
          บันทึกวันนี้
        </button>
      </div>

      {/* ===== แจ้งเตือนบันทึกสำเร็จ (แสดงชั่วคราว 3 วินาที) ===== */}
      {success && (
        <div className="mb-4 p-3 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-700 rounded-xl text-green-600 dark:text-green-300 text-sm">
          บันทึกข้อมูลเรียบร้อยแล้ว
        </div>
      )}

      {/* ===== Empty State: แสดงเมื่อยังไม่เคยบันทึกน้ำหนักเลย ===== */}
      {!latest && (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700 mb-5">
          <Scale size={48} className="mx-auto mb-3 text-gray-300 dark:text-gray-500" />
          <p className="text-gray-600 dark:text-gray-300 font-medium">ยังไม่มีข้อมูลน้ำหนัก</p>
          <p className="text-gray-400 text-sm mt-1">กด &ldquo;บันทึกวันนี้&rdquo; เพื่อเริ่มต้นได้เลย</p>
          <button
            onClick={() => setShowForm(true)}
            className="mt-4 inline-flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl text-sm font-medium transition active:scale-95"
          >
            <Plus size={16} />
            บันทึกครั้งแรก
          </button>
        </div>
      )}

      {/* ===== Stats Cards: น้ำหนัก / ไขมัน / กล้ามเนื้อ ล่าสุด ===== */}
      {latest && (
        <div className="grid grid-cols-3 gap-3 mb-5">

          {/* การ์ดน้ำหนัก พร้อมแสดงว่าเพิ่มหรือลดจากครั้งก่อน */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm text-center">
            <div className="w-9 h-9 rounded-2xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center mx-auto mb-2">
              <Scale size={16} className="text-blue-500" />
            </div>
            <p className="text-2xl font-bold text-gray-800 dark:text-white">
              {latest.weight_kg}
              <span className="text-sm font-normal text-gray-400 ml-1">kg</span>
            </p>
            <p className="text-xs text-gray-400 mt-0.5">น้ำหนัก</p>
            {weightChange !== null && (
              <p className={`text-xs mt-1 font-medium ${
                weightChange < 0 ? 'text-green-500' : weightChange > 0 ? 'text-red-500' : 'text-gray-400'
              }`}>
                {weightChange > 0 ? '▲' : weightChange < 0 ? '▼' : '—'} {Math.abs(weightChange)} kg
              </p>
            )}
          </div>

          {/* การ์ดไขมัน พร้อม label สถานะสุขภาพ */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm text-center">
            <div className="w-9 h-9 rounded-2xl bg-orange-50 dark:bg-orange-900/30 flex items-center justify-center mx-auto mb-2">
              <Flame size={16} className="text-orange-500" />
            </div>
            <p className="text-2xl font-bold text-gray-800 dark:text-white">
              {latest.body_fat_pct ?? '-'}
              {latest.body_fat_pct && <span className="text-sm font-normal text-gray-400 ml-1">%</span>}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">ไขมัน</p>
            {fatStatus && (
              <span className={`text-xs mt-1 font-medium ${fatStatus.color}`}>
                {fatStatus.label}
              </span>
            )}
          </div>

          {/* การ์ดกล้ามเนื้อ พร้อมแสดง % ของน้ำหนักรวม */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm text-center">
            <div className="w-9 h-9 rounded-2xl bg-green-50 dark:bg-green-900/30 flex items-center justify-center mx-auto mb-2">
              <Dumbbell size={16} className="text-green-500" />
            </div>
            <p className="text-2xl font-bold text-gray-800 dark:text-white">
              {latest.muscle_mass_kg ?? '-'}
              {latest.muscle_mass_kg && <span className="text-sm font-normal text-gray-400 ml-1">kg</span>}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">กล้ามเนื้อ</p>
            {latest.muscle_mass_kg && (
              <p className="text-xs text-gray-400 mt-0.5">
                {((latest.muscle_mass_kg / latest.weight_kg) * 100).toFixed(1)}%
              </p>
            )}
          </div>
        </div>
      )}

      {/* ===== กราฟแสดงพัฒนาการน้ำหนักตามเวลา ===== */}
      {weights.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm mb-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={14} className="text-gray-500 dark:text-gray-300" />
            <p className="text-sm font-medium text-gray-600 dark:text-gray-300">กราฟพัฒนาการ</p>
          </div>
          <WeightChart weights={weights} />
        </div>
      )}

      {/* ===== ส่วนประวัติน้ำหนัก พร้อม filter และ load more ===== */}
      {weights.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">

          {/* Header ของประวัติ + แถบปุ่มกรอง (7 วัน / 30 วัน / ทั้งหมด / กำหนดเอง) */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Clock size={14} className="text-gray-500 dark:text-gray-300" />
                <p className="text-sm font-medium text-gray-600 dark:text-gray-300">ประวัติ</p>
                {filteredWeights.length > 0 && (
                  <span className="text-xs bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded-full">
                    {filteredWeights.length} รายการ
                  </span>
                )}
              </div>
              <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-2xl">
                {(['week','month','all','custom'] as HistoryFilter[]).map(f => (
                  <button key={f}
                    onClick={() => setHistoryFilter(f)}
                    className={`text-xs px-3 py-1 rounded-xl font-medium transition
                      ${historyFilter === f
                        ? 'bg-white dark:bg-gray-700 text-gray-800 dark:text-white shadow-sm'
                        : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
                    {f === 'week' ? '7 วัน' : f === 'month' ? '30 วัน' : f === 'all' ? 'ทั้งหมด' : 'กำหนดเอง'}
                  </button>
                ))}
              </div>
            </div>

            {/* ช่องเลือกช่วงวันที่ (แสดงเฉพาะเมื่อเลือก tab "กำหนดเอง") */}
            {historyFilter === 'custom' && (
              <div className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl border border-gray-100 dark:border-gray-700">
                <div className="flex-1">
                  <p className="text-xs text-gray-400 mb-1">จากวันที่</p>
                  <input type="date" value={dateFrom}
                    onChange={e => setDateFrom(e.target.value)}
                    className="w-full text-sm px-2 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-400" />
                </div>
                <div className="text-gray-300 dark:text-gray-600 text-sm pt-4">—</div>
                <div className="flex-1">
                  <p className="text-xs text-gray-400 mb-1">ถึงวันที่</p>
                  <input type="date" value={dateTo}
                    onChange={e => setDateTo(e.target.value)}
                    className="w-full text-sm px-2 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-400" />
                </div>
                {(dateFrom || dateTo) && (
                  <button
                    onClick={() => { setDateFrom(''); setDateTo('') }}
                    className="pt-4 text-xs text-gray-400 hover:text-red-400 transition">
                    ล้าง
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Empty state เมื่อไม่มีข้อมูลในช่วงที่เลือก */}
          {dateFilteredWeights.length === 0 && (
            <div className="text-center py-8 text-gray-400 text-sm">
              ไม่มีข้อมูลในช่วงเวลานี้
            </div>
          )}

          {/* รายการน้ำหนัก จัดกลุ่มตามวันที่ */}
          <div className="flex flex-col gap-4">
            {groupedByDate.map(({ dateLabel, entries }) => (
              <div key={dateLabel}>
                {/* หัว section แสดงชื่อวัน เช่น "วันนี้", "เมื่อวาน" */}
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide whitespace-nowrap">
                    {dateLabel}
                  </span>
                  <div className="flex-1 h-px bg-gray-100 dark:bg-gray-700" />
                </div>

                {/* รายการน้ำหนักในวันนั้น */}
                <div className="flex flex-col gap-2">
                  {entries.map(w => {
                    // รายการล่าสุดจะมีขอบสีฟ้าและป้ายกำกับ "ล่าสุด"
                    const isLatest = w.id === filteredWeights[0]?.id
                    return (
                      <div key={w.id} className={`flex items-start justify-between p-3 rounded-2xl border text-sm gap-3
                        ${isLatest ? 'border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/30' : 'border-gray-100 dark:border-gray-700'}`}>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-gray-800 dark:text-white">{w.weight_kg} kg</p>
                            {isLatest && (
                              <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-500 dark:text-blue-400 px-2 py-0.5 rounded-full font-medium">
                                ล่าสุด
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {new Date(w.recorded_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.
                          </p>
                          {/* แสดงข้อมูลเสริม (ไขมัน / กล้ามเนื้อ / หมายเหตุ) ถ้ามี */}
                          {(w.body_fat_pct || w.muscle_mass_kg || w.note) && (
                            <div className="mt-1.5 flex flex-wrap gap-2">
                              {w.body_fat_pct && (
                                <span className="inline-flex items-center gap-1 text-xs bg-orange-50 dark:bg-orange-900/20 text-orange-500 px-2 py-0.5 rounded-full">
                                  <Flame size={10} /> {w.body_fat_pct}%
                                </span>
                              )}
                              {w.muscle_mass_kg && (
                                <span className="inline-flex items-center gap-1 text-xs bg-green-50 dark:bg-green-900/20 text-green-500 px-2 py-0.5 rounded-full">
                                  <Dumbbell size={10} /> {w.muscle_mass_kg} kg
                                </span>
                              )}
                              {w.note && <span className="text-xs text-gray-400 italic">&ldquo;{w.note}&rdquo;</span>}
                            </div>
                          )}
                        </div>
                        {/* ปุ่มแก้ไขรายการ */}
                        <button onClick={() => openEdit(w)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition flex-shrink-0">
                          <Pencil size={14} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* ปุ่ม "โหลดเพิ่ม" — แสดงเมื่อยังมีรายการที่ซ่อนอยู่ */}
          {visibleCount < dateFilteredWeights.length && (
            <button
              onClick={() => setVisibleCount(c => c + LOAD_MORE_STEP)}
              className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700 text-sm text-gray-400 dark:text-gray-500 hover:border-blue-300 hover:text-blue-500 dark:hover:text-blue-400 transition">
              <ChevronDown size={14} />
              โหลดเพิ่ม ({dateFilteredWeights.length - visibleCount} รายการที่เหลือ)
            </button>
          )}
        </div>
      )}

      {/* ===== Modal: บันทึกน้ำหนักใหม่ ===== */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-sm border border-gray-200 dark:border-gray-700 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-gray-800 dark:text-white">บันทึกข้อมูลวันนี้</h3>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-white text-xl">×</button>
            </div>

            <div className="flex flex-col gap-4">
              {/* ช่องน้ำหนัก (บังคับกรอก) */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Scale size={12} className="text-gray-400" />
                  <label className="text-sm font-medium text-gray-600 dark:text-gray-300">
                    น้ำหนัก (kg) <span className="text-red-400">*</span>
                  </label>
                </div>
                <input
                  type="number" step="0.1" placeholder="เช่น 70.5"
                  value={form.weight_kg}
                  onChange={e => setForm(prev => ({ ...prev, weight_kg: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 placeholder:text-gray-400"
                />
              </div>

              {/* ช่องไขมัน และกล้ามเนื้อ (ไม่บังคับ) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Flame size={12} className="text-gray-400" />
                    <label className="text-xs text-gray-400">ไขมัน (%)</label>
                  </div>
                  <input
                    type="number" step="0.1" placeholder="เช่น 20.0"
                    value={form.body_fat_pct}
                    onChange={e => setForm(prev => ({ ...prev, body_fat_pct: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 placeholder:text-gray-400"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Dumbbell size={12} className="text-gray-400" />
                    <label className="text-xs text-gray-400">กล้ามเนื้อ (kg)</label>
                  </div>
                  <input
                    type="number" step="0.1" placeholder="เช่น 55.0"
                    value={form.muscle_mass_kg}
                    onChange={e => setForm(prev => ({ ...prev, muscle_mass_kg: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 placeholder:text-gray-400"
                  />
                </div>
              </div>

              {/* ช่องหมายเหตุ (ไม่บังคับ) */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <FileText size={12} className="text-gray-400" />
                  <label className="text-xs text-gray-400">หมายเหตุ</label>
                </div>
                <input
                  type="text" placeholder="เช่น หลังออกกำลังกาย"
                  value={form.note}
                  onChange={e => setForm(prev => ({ ...prev, note: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 placeholder:text-gray-400"
                />
              </div>
            </div>

            {/* ปุ่มยกเลิก / บันทึก */}
            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setShowForm(false)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-500 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleSubmit}
                disabled={!form.weight_kg || submitting}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
                  ${!form.weight_kg || submitting ? 'bg-gray-300 cursor-not-allowed' : 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700'}`}
              >
                {submitting ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== Modal: แก้ไขข้อมูลน้ำหนักที่มีอยู่แล้ว ===== */}
      {editEntry && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-sm border border-gray-200 dark:border-gray-700 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-gray-800 dark:text-white">แก้ไขข้อมูล</h3>
              <button onClick={() => setEditEntry(null)} className="text-gray-400 hover:text-gray-600 dark:hover:text-white text-xl">×</button>
            </div>

            <div className="flex flex-col gap-4">
              {/* ช่องน้ำหนัก (บังคับกรอก) */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Scale size={12} className="text-gray-400" />
                  <label className="text-sm font-medium text-gray-600 dark:text-gray-300">
                    น้ำหนัก (kg) <span className="text-red-400">*</span>
                  </label>
                </div>
                <input
                  type="number" step="0.1"
                  value={editForm.weight_kg}
                  onChange={e => setEditForm(prev => ({ ...prev, weight_kg: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>

              {/* ช่องไขมัน และกล้ามเนื้อ (ไม่บังคับ) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Flame size={12} className="text-gray-400" />
                    <label className="text-xs text-gray-400">ไขมัน (%)</label>
                  </div>
                  <input
                    type="number" step="0.1" placeholder="ไม่บังคับ"
                    value={editForm.body_fat_pct}
                    onChange={e => setEditForm(prev => ({ ...prev, body_fat_pct: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 placeholder:text-gray-400"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Dumbbell size={12} className="text-gray-400" />
                    <label className="text-xs text-gray-400">กล้ามเนื้อ (kg)</label>
                  </div>
                  <input
                    type="number" step="0.1" placeholder="ไม่บังคับ"
                    value={editForm.muscle_mass_kg}
                    onChange={e => setEditForm(prev => ({ ...prev, muscle_mass_kg: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 placeholder:text-gray-400"
                  />
                </div>
              </div>

              {/* ช่องหมายเหตุ (ไม่บังคับ) */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <FileText size={12} className="text-gray-400" />
                  <label className="text-xs text-gray-400">หมายเหตุ</label>
                </div>
                <input
                  type="text" placeholder="ไม่บังคับ"
                  value={editForm.note}
                  onChange={e => setEditForm(prev => ({ ...prev, note: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 placeholder:text-gray-400"
                />
              </div>
            </div>

            {/* ปุ่มยกเลิก / บันทึกการแก้ไข */}
            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setEditEntry(null)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-500 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleEditSubmit}
                disabled={!editForm.weight_kg || editSubmitting}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
                  ${!editForm.weight_kg || editSubmitting ? 'bg-gray-300 cursor-not-allowed' : 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700'}`}
              >
                {editSubmitting ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
