'use client'
// นำเข้า hooks ทั้งหมดที่ dashboard ต้องการ
import { useEffect, useState } from 'react'
import { useBookings } from './hooks/useBookings'
import { useWeights } from './hooks/useWeights'
import { useGoals } from './hooks/useGoals'
import { useMemberPackages } from './hooks/usePackages'
import { useCheckins } from './hooks/useCheckins'
import { usePayments } from './hooks/usePayments'
import { useWorkoutLogs } from './hooks/useWorkoutLogs'
import { analyzeGoal } from './lib/goalAnalysis'
import { supabase } from './lib/supabase'
import Link from 'next/link'
import {
  CalendarDays, Target, Scale, Ticket, MapPin, Receipt,
  Dumbbell, TrendingUp, CheckCircle2, Clock, Plus,
  ChevronRight, Package,
} from 'lucide-react'
import LoadingSpinner from './components/LoadingSpinner'

// แปลงสถานะการจองเป็นข้อความภาษาไทย
const statusLabel: Record<string, string> = {
  pending: 'รอยืนยัน', confirmed: 'ยืนยันแล้ว',
  completed: 'เสร็จแล้ว', cancelled: 'ยกเลิก',
}

// สีของ badge แต่ละสถานะการจอง
const statusBadge: Record<string, string> = {
  pending:   'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400',
  confirmed: 'bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400',
  completed: 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-400',
  cancelled: 'bg-red-100 text-red-500 dark:bg-red-900 dark:text-red-400',
}

// ฟอร์แมตวันที่และเวลาเป็นรูปแบบไทย เช่น "7/5 เวลา 09:00 น."
const formatDT = (d: string | null) => {
  if (!d) return '-'
  const dt = new Date(d)
  return `${dt.getDate()}/${dt.getMonth() + 1} เวลา ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')} น.`
}

export default function DashboardPage() {
  // ---- State สำหรับข้อมูลโปรไฟล์ผู้ใช้ ----
  const [userName, setUserName]   = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)

  // ---- ดึงข้อมูลจากทุก hook ที่ dashboard ใช้ ----
  const { upcomingBookings, loading: bLoad }           = useBookings()
  const { weights, latest, loading: wLoad }            = useWeights()
  const { goals, loading: gLoad }                      = useGoals()
  const { memberPackages, loading: pLoad }             = useMemberPackages()
  const { checkedInToday, totalThisMonth, checkIn, loading: cLoad } = useCheckins()
  const { totalPaid, loading: payLoad }                = usePayments()
  const { logs: workoutLogs, loading: wlLoad }         = useWorkoutLogs()

  // ---- State ของปุ่มเช็คอิน ----
  const [checkingIn, setCheckingIn] = useState(false)
  const [checkinDone, setCheckinDone] = useState(false)

  // โหลดชื่อและรูปโปรไฟล์จาก Supabase เมื่อหน้าเปิดครั้งแรก
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      supabase.from('profiles').select('full_name, avatar_url').eq('id', user.id).single()
        .then(({ data }) => {
          setUserName(data?.full_name ?? user.email?.split('@')[0] ?? '')
          if (data?.avatar_url) setAvatarUrl(data.avatar_url)
        })
    })
  }, [])

  // รวม loading state จากทุก hook — ถ้า hook ใดก็ตามยังโหลดอยู่ ให้แสดง spinner
  const isLoading = bLoad || wLoad || gLoad || pLoad || cLoad || payLoad || wlLoad

  // ---- ข้อมูลที่ derived มาจาก hooks ----

  // เป้าหมายที่ยังไม่สำเร็จ (is_completed = false)
  const activeGoals = goals.filter(g => !g.is_completed)

  // ฟังก์ชันช่วยสร้างวันหมดอายุแบบสิ้นสุดวัน (23:59:59) ในเขตเวลาท้องถิ่น
  const toLocalEndOfDay = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number)
    const dt = new Date(y, m - 1, d)
    dt.setHours(23, 59, 59, 999)
    return dt
  }

  // แพ็กเกจที่ยังใช้งานได้ (ไม่หมดอายุ และยังมีครั้งคงเหลือ)
  const activePackage = memberPackages.find(mp =>
    toLocalEndOfDay(mp.expires_at) >= new Date() && mp.sessions_remaining > 0
  )

  // การนัดที่มีในวันนี้ (เทียบวันที่ตรง ไม่นับเวลา)
  const todayBookings = upcomingBookings.filter(b =>
    b.scheduled_at && new Date(b.scheduled_at).toDateString() === new Date().toDateString()
  )

  // ความต่างน้ำหนักระหว่าง 2 รายการล่าสุด (weights เรียง ascending)
  const weightDiff = weights.length >= 2
    ? (weights[weights.length - 1].weight_kg - weights[weights.length - 2].weight_kg).toFixed(1)
    : null

  // บันทึกการเทรนล่าสุด (รายการแรกในอาร์เรย์ที่เรียงจากใหม่ไปเก่า)
  const latestWorkout = workoutLogs[0] ?? null

  // คำทักทายตามช่วงเวลาของวัน
  const hour     = new Date().getHours()
  const greeting = hour < 12 ? 'อรุณสวัสดิ์' : hour < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น'

  // บันทึกการเช็คอินเข้ายิม แล้วแสดงข้อความยืนยัน 3 วินาที
  const handleCheckin = async () => {
    setCheckingIn(true)
    await checkIn({ type: 'gym' })
    setCheckinDone(true)
    setTimeout(() => setCheckinDone(false), 3000)
    setCheckingIn(false)
  }

  // แสดง loading spinner กลางหน้าขณะรอข้อมูลจากทุก hook
  if (isLoading) return <LoadingSpinner />

  // วันที่ปัจจุบันในรูปแบบไทย เช่น "พุธที่ 7 พฤษภาคม 2568"
  const dateStr = new Date().toLocaleDateString('th-TH', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  })

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">

      {/* ===== Hero Banner: ทักทาย + ปุ่มเช็คอิน + รูปโปรไฟล์ ===== */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 p-6 text-white">
        <div className="relative z-10 flex items-start justify-between gap-4">
          <div className="flex-1">
            {/* วันที่และคำทักทาย */}
            <p className="text-blue-200 text-sm">{dateStr}</p>
            <h1 className="text-2xl font-bold mt-1">{greeting}, {userName || '...'}</h1>
            <p className="text-blue-200/80 text-sm mt-0.5">
              {checkedInToday
                ? `เดือนนี้มาแล้ว ${totalThisMonth} ครั้ง — เยี่ยมมาก!`
                : 'พร้อมเทรนวันนี้ไหม?'}
            </p>

            {/* แสดงสถานะเช็คอิน: เพิ่งเช็คอิน / เช็คอินแล้ว / ยังไม่เช็คอิน */}
            {checkinDone ? (
              <div className="mt-4 inline-flex items-center gap-2 bg-green-500/30 border border-green-400/30 rounded-xl px-4 py-2.5">
                <CheckCircle2 size={16} className="text-green-300" />
                <span className="text-sm font-medium text-green-100">เช็คอินเรียบร้อยแล้ว!</span>
              </div>
            ) : checkedInToday ? (
              <div className="mt-4 inline-flex items-center gap-2 bg-white/15 rounded-xl px-4 py-2.5">
                <CheckCircle2 size={16} className="text-green-300" />
                <span className="text-sm font-medium">เช็คอินแล้ววันนี้</span>
                <Link href="/checkin" className="text-xs text-blue-200 hover:text-white underline ml-1 transition">ดูประวัติ</Link>
              </div>
            ) : (
              <button
                onClick={handleCheckin}
                disabled={checkingIn}
                className="mt-4 inline-flex items-center gap-2 bg-white text-blue-700 font-semibold px-5 py-2.5 rounded-xl text-sm hover:bg-blue-50 active:scale-95 transition disabled:opacity-60"
              >
                <MapPin size={16} />
                {checkingIn ? 'กำลังบันทึก...' : 'เช็คอินเดี๋ยวนี้'}
              </button>
            )}
          </div>

          {/* รูปโปรไฟล์ — คลิกเพื่อไปหน้าโปรไฟล์ */}
          <Link href="/profile">
            <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-white/30 flex-shrink-0 hover:border-white/60 transition cursor-pointer">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover"
                  onError={() => setAvatarUrl(null)} />
              ) : (
                <div className="w-full h-full bg-white/20 flex items-center justify-center text-white text-lg font-bold">
                  {userName.charAt(0).toUpperCase() || 'U'}
                </div>
              )}
            </div>
          </Link>
        </div>

        {/* วงกลมตกแต่งพื้นหลัง (decorative) */}
        <div className="absolute -right-8 -top-8 w-44 h-44 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute right-10 -bottom-12 w-32 h-32 rounded-full bg-white/5 pointer-events-none" />
        <Dumbbell size={100} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/10 pointer-events-none" />
      </div>

      {/* ===== Quick Actions: 4 ปุ่มลัดไปยังฟีเจอร์หลัก ===== */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { icon: CalendarDays, label: 'จองคลาส',   href: '/booking',  from: 'from-blue-500',   to: 'to-blue-600'   },
          { icon: Dumbbell,     label: 'บันทึกเทรน', href: '/workout',  from: 'from-orange-500', to: 'to-orange-600' },
          { icon: Target,       label: 'เป้าหมาย',   href: '/goal',     from: 'from-green-500',  to: 'to-green-600'  },
          { icon: Package,      label: 'แพ็กเกจ',    href: '/packages', from: 'from-purple-500', to: 'to-purple-600' },
        ].map(({ icon: Icon, label, href, from, to }) => (
          <Link key={href} href={href}>
            <div className={`flex flex-col items-center gap-3 p-5 rounded-2xl bg-gradient-to-br ${from} ${to} shadow-md hover:scale-[1.04] hover:shadow-lg active:scale-100 transition-all cursor-pointer`}>
              <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
                <Icon size={22} className="text-white" />
              </div>
              <span className="text-sm font-semibold text-white">{label}</span>
            </div>
          </Link>
        ))}
      </div>

      {/* ===== Stats Row: 6 ตัวเลขสรุปสถานะของผู้ใช้ ===== */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'นัดวันนี้',      value: todayBookings.length,                                           icon: CalendarDays, color: 'text-blue-600',   bg: 'bg-blue-50 dark:bg-blue-900/30',     href: '/booking'  },
          { label: 'เช็คอิน/เดือน',  value: totalThisMonth,                                                 icon: MapPin,        color: 'text-teal-600',   bg: 'bg-teal-50 dark:bg-teal-900/30',     href: '/checkin'  },
          { label: 'เป้าหมาย',       value: activeGoals.length,                                             icon: Target,        color: 'text-green-600',  bg: 'bg-green-50 dark:bg-green-900/30',   href: '/goal'     },
          { label: 'น้ำหนัก (kg)',   value: latest ? latest.weight_kg : '—',                               icon: Scale,         color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-900/30', href: '/progress' },
          { label: 'ครั้งที่เหลือ',   value: activePackage ? `${activePackage.sessions_remaining} ครั้ง` : '—', icon: Ticket,   color: 'text-amber-600',  bg: 'bg-amber-50 dark:bg-amber-900/30',   href: '/packages' },
          { label: 'ยอดชำระรวม',     value: totalPaid > 0 ? `฿${totalPaid.toLocaleString()}` : '—',       icon: Receipt,       color: 'text-pink-600',   bg: 'bg-pink-50 dark:bg-pink-900/30',     href: '/payment'  },
        ].map(({ label, value, icon: Icon, color, bg, href }) => (
          <Link key={label} href={href}>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700 hover:shadow-md hover:border-gray-200 dark:hover:border-gray-600 transition cursor-pointer shadow-sm group text-center">
              <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center mx-auto mb-2 ${color} group-hover:scale-110 transition-transform`}>
                <Icon size={16} />
              </div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
              <p className="text-xs text-gray-400 mt-0.5 leading-tight">{label}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* ===== Content Grid 2x2: นัด / เทรน / ร่างกาย / เป้าหมาย ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* ---- การ์ด: นัดที่จะมา ---- */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center">
                <CalendarDays size={15} className="text-blue-500" />
              </div>
              <h2 className="text-sm font-semibold text-gray-800 dark:text-white">นัดที่จะมา</h2>
              {upcomingBookings.length > 0 && (
                <span className="text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-600 px-2 py-0.5 rounded-full font-medium">{upcomingBookings.length}</span>
              )}
            </div>
            <Link href="/booking" className="flex items-center gap-1 text-xs text-blue-500 hover:text-blue-600 font-medium transition">
              ดูทั้งหมด <ChevronRight size={12} />
            </Link>
          </div>
          <div className="p-4">
            {upcomingBookings.length === 0 ? (
              // Empty state เมื่อยังไม่มีนัด
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center mb-3">
                  <CalendarDays size={22} className="text-blue-300" />
                </div>
                <p className="text-sm text-gray-400 mb-3">ยังไม่มีนัดที่จะมา</p>
                <Link href="/booking" className="inline-flex items-center gap-1.5 text-xs px-4 py-2 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition font-medium active:scale-95">
                  <Plus size={12} /> จองคลาส
                </Link>
              </div>
            ) : (
              // แสดงนัดสูงสุด 3 รายการ
              <div className="space-y-2">
                {upcomingBookings.slice(0, 3).map(b => (
                  <div key={b.id} className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-sm">
                      {b.trainers?.full_name?.charAt(0)?.toUpperCase() ?? 'T'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800 dark:text-white truncate">{b.trainers?.full_name ?? 'เทรนเนอร์'}</p>
                      <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                        <Clock size={10} /> {formatDT(b.scheduled_at)}
                      </p>
                    </div>
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium flex-shrink-0 ${statusBadge[b.status]}`}>
                      {statusLabel[b.status]}
                    </span>
                  </div>
                ))}
                {upcomingBookings.length > 3 && (
                  <p className="text-center text-xs text-gray-400 pt-1">+{upcomingBookings.length - 3} รายการอื่น</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ---- การ์ด: บันทึกเทรนล่าสุด ---- */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-orange-50 dark:bg-orange-900/30 flex items-center justify-center">
                <Dumbbell size={15} className="text-orange-500" />
              </div>
              <h2 className="text-sm font-semibold text-gray-800 dark:text-white">บันทึกเทรนล่าสุด</h2>
            </div>
            <Link href="/workout" className="flex items-center gap-1 text-xs text-orange-500 hover:text-orange-600 font-medium transition">
              ดูทั้งหมด <ChevronRight size={12} />
            </Link>
          </div>
          <div className="p-4">
            {!latestWorkout ? (
              // Empty state เมื่อยังไม่มีบันทึกการเทรน
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center mb-3">
                  <Dumbbell size={22} className="text-orange-300" />
                </div>
                <p className="text-sm text-gray-400 mb-3">ยังไม่มีบันทึกการเทรน</p>
                <Link href="/workout" className="inline-flex items-center gap-1.5 text-xs px-4 py-2 bg-orange-500 text-white rounded-xl hover:bg-orange-600 transition font-medium active:scale-95">
                  <Plus size={12} /> บันทึก Session
                </Link>
              </div>
            ) : (
              // แสดงรายละเอียดของ session ล่าสุด
              <div>
                <div className="flex items-start gap-3 p-3 bg-orange-50 dark:bg-orange-900/20 rounded-xl mb-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                    <Dumbbell size={16} className="text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 dark:text-white">{latestWorkout.title ?? 'Workout Session'}</p>
                    <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                      <Clock size={10} />
                      {new Date(latestWorkout.logged_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}
                      {' · '}{latestWorkout.workout_exercises?.length ?? 0} ท่า
                    </p>
                    {(latestWorkout.workout_exercises?.length ?? 0) > 0 && (
                      // แสดง tag ท่าออกกำลังกาย สูงสุด 3 ท่า
                      <div className="flex flex-wrap gap-1 mt-2">
                        {latestWorkout.workout_exercises!.slice(0, 3).map(ex => (
                          <span key={ex.id} className="text-[11px] bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 px-2 py-0.5 rounded-full">
                            {ex.exercise_name}
                          </span>
                        ))}
                        {(latestWorkout.workout_exercises?.length ?? 0) > 3 && (
                          <span className="text-[11px] text-gray-400">+{latestWorkout.workout_exercises!.length - 3}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <p className="text-xs text-gray-400 text-center">{workoutLogs.length} sessions ทั้งหมด</p>
              </div>
            )}
          </div>
        </div>

        {/* ---- การ์ด: ความคืบหน้าร่างกาย (น้ำหนัก / ไขมัน / กล้ามเนื้อ) ---- */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-900/30 flex items-center justify-center">
                <TrendingUp size={15} className="text-purple-500" />
              </div>
              <h2 className="text-sm font-semibold text-gray-800 dark:text-white">ความคืบหน้าร่างกาย</h2>
            </div>
            <Link href="/progress" className="flex items-center gap-1 text-xs text-purple-500 hover:text-purple-600 font-medium transition">
              บันทึกเพิ่ม <ChevronRight size={12} />
            </Link>
          </div>
          <div className="p-4">
            {!latest ? (
              // Empty state เมื่อยังไม่มีข้อมูลน้ำหนัก
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center mb-3">
                  <Scale size={22} className="text-purple-300" />
                </div>
                <p className="text-sm text-gray-400 mb-3">ยังไม่มีข้อมูลน้ำหนัก</p>
                <Link href="/progress" className="inline-flex items-center gap-1.5 text-xs px-4 py-2 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition font-medium active:scale-95">
                  <Plus size={12} /> บันทึกน้ำหนัก
                </Link>
              </div>
            ) : (
              // แสดงน้ำหนักล่าสุด พร้อมความเปลี่ยนแปลง ไขมัน และกล้ามเนื้อ
              <div className="space-y-3">
                <div className="flex items-end gap-3">
                  <div>
                    <p className="text-[11px] text-gray-400 mb-0.5">น้ำหนักล่าสุด</p>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-bold text-gray-900 dark:text-white">{latest.weight_kg}</span>
                      <span className="text-sm text-gray-400">kg</span>
                    </div>
                  </div>
                  {/* สีแดง = เพิ่มขึ้น, สีเขียว = ลดลง */}
                  {weightDiff !== null && (
                    <span className={`pb-1 text-sm font-bold ${parseFloat(weightDiff) < 0 ? 'text-green-500' : parseFloat(weightDiff) > 0 ? 'text-red-500' : 'text-gray-400'}`}>
                      {parseFloat(weightDiff) > 0 ? '+' : ''}{weightDiff} kg
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-3">
                    <p className="text-[11px] text-purple-500 dark:text-purple-400 mb-1">ไขมัน</p>
                    <p className="text-base font-bold text-purple-700 dark:text-purple-300">
                      {latest.body_fat_pct ? `${latest.body_fat_pct}%` : '—'}
                    </p>
                  </div>
                  <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-3">
                    <p className="text-[11px] text-blue-500 dark:text-blue-400 mb-1">กล้ามเนื้อ</p>
                    <p className="text-base font-bold text-blue-700 dark:text-blue-300">
                      {latest.muscle_mass_kg ? `${latest.muscle_mass_kg} kg` : '—'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ---- การ์ด: เป้าหมายที่ยังทำอยู่ ---- */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-green-50 dark:bg-green-900/30 flex items-center justify-center">
                <Target size={15} className="text-green-500" />
              </div>
              <h2 className="text-sm font-semibold text-gray-800 dark:text-white">เป้าหมาย</h2>
              {activeGoals.length > 0 && (
                <span className="text-xs bg-green-100 dark:bg-green-900/30 text-green-600 px-2 py-0.5 rounded-full font-medium">{activeGoals.length}</span>
              )}
            </div>
            <Link href="/goal" className="flex items-center gap-1 text-xs text-green-500 hover:text-green-600 font-medium transition">
              ดูทั้งหมด <ChevronRight size={12} />
            </Link>
          </div>
          <div className="p-4">
            {activeGoals.length === 0 ? (
              // Empty state เมื่อยังไม่มีเป้าหมาย
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center mb-3">
                  <Target size={22} className="text-green-300" />
                </div>
                <p className="text-sm text-gray-400 mb-3">ยังไม่มีเป้าหมาย</p>
                <Link href="/goal" className="inline-flex items-center gap-1.5 text-xs px-4 py-2 bg-green-500 text-white rounded-xl hover:bg-green-600 transition font-medium active:scale-95">
                  <Plus size={12} /> ตั้งเป้าหมาย
                </Link>
              </div>
            ) : (
              // แสดงเป้าหมายสูงสุด 3 อัน พร้อม progress bar
              <div className="space-y-2.5">
                {activeGoals.slice(0, 3).map(goal => {
                  // วิเคราะห์ความคืบหน้าและสถานะของเป้าหมาย
                  const analysis   = analyzeGoal(goal)
                  const barColor   = analysis.status === 'on_track' ? 'bg-green-500' : analysis.status === 'at_risk' ? 'bg-yellow-500' : 'bg-red-500'
                  const textColor  = analysis.status === 'on_track' ? 'text-green-600 dark:text-green-400' : analysis.status === 'at_risk' ? 'text-yellow-600 dark:text-yellow-400' : 'text-red-500'
                  return (
                    <div key={goal.id} className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl">
                      <div className="flex justify-between items-center text-xs mb-2">
                        <span className="font-semibold text-gray-800 dark:text-white truncate max-w-[65%]">{goal.title}</span>
                        <span className={`font-bold ${textColor}`}>{analysis.progress_pct}%</span>
                      </div>
                      {/* Progress bar: กว้างตาม % ความคืบหน้า, สีตามสถานะ */}
                      <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-1.5">
                        <div className={`h-1.5 rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${Math.min(analysis.progress_pct, 100)}%` }} />
                      </div>
                      <p className="text-[11px] text-gray-400 mt-1.5">{analysis.status_label}</p>
                    </div>
                  )
                })}
                {activeGoals.length > 3 && (
                  <p className="text-center text-xs text-gray-400">+{activeGoals.length - 3} เป้าหมายอื่น</p>
                )}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  )
}
