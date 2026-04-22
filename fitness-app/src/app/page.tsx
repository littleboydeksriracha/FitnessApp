'use client'
import { useEffect, useState } from 'react'
import { useBookings } from './hooks/useBookings'
import { useWeights } from './hooks/useWeights'
import { useGoals } from './hooks/useGoals'
import { useMemberPackages } from './hooks/usePackages'
import { analyzeGoal } from './lib/goalAnalysis'
import { supabase } from './lib/supabase'
import Link from 'next/link'

const formatDateTime = (dateStr: string | null) => {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  return `${d.getDate()}/${d.getMonth() + 1} เวลา ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} น.`
}

const statusLabel: Record<string, string> = {
  pending:   'รอยืนยัน',
  confirmed: 'ยืนยันแล้ว',
  completed: 'เสร็จแล้ว',
  cancelled: 'ยกเลิก',
}

const statusColor: Record<string, string> = {
  pending:   'text-gray-400',
  confirmed: 'text-green-500',
  completed: 'text-blue-500',
  cancelled: 'text-red-400',
}

export default function DashboardPage() {
  const [userName, setUserName] = useState('')
  const { upcomingBookings, loading: bLoading } = useBookings()
  const { weights, latest, loading: wLoading }  = useWeights()
  const { goals, loading: gLoading }            = useGoals()
  const { memberPackages, loading: pLoading }   = useMemberPackages()

  useEffect(() => {
    const fetchName = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', user.id)
        .single()
      if (data?.full_name) setUserName(data.full_name)
      else setUserName(user.email?.split('@')[0] ?? '')
    }
    fetchName()
  }, [])

  const isLoading = bLoading || wLoading || gLoading || pLoading

  const activeGoals = goals.filter(g => !g.is_completed)
  const activePackage = memberPackages.find(mp =>
    new Date(mp.expires_at) >= new Date() && mp.sessions_remaining > 0
  )
  const todayBookings = upcomingBookings.filter(b => {
    if (!b.scheduled_at) return false
    return new Date(b.scheduled_at).toDateString() === new Date().toDateString()
  })

  // น้ำหนักล่าสุด vs ก่อนหน้า
  const weightDiff = weights.length >= 2
    ? (weights[weights.length - 1].weight_kg - weights[weights.length - 2].weight_kg).toFixed(1)
    : null

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'อรุณสวัสดิ์' : hour < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น'

  if (isLoading) return (
    <div className="flex items-center justify-center h-64 text-gray-400">
      กำลังโหลด...
    </div>
  )

  return (
   <div className="p-6 max-w-6xl mx-auto">

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-white">
          {greeting}, {userName} 
        </h1>
        <p className="text-sm text-gray-400 mt-1">
          {new Date().toLocaleDateString('th-TH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 gap-4 mb-6 sm:grid-cols-4">
        {[
          { label: 'นัดวันนี้',       value: todayBookings.length,   color: 'text-blue-500',   icon: '📅' },
          { label: 'เป้าหมาย',        value: activeGoals.length,     color: 'text-green-500',  icon: '🎯' },
          { label: 'น้ำหนักล่าสุด',   value: latest ? `${latest.weight_kg}kg` : '-', color: 'text-purple-500', icon: '⚖️' },
          { label: 'ครั้งที่เหลือ',   value: activePackage ? `${activePackage.sessions_remaining}` : '-', color: 'text-amber-500', icon: '🎫' },
        ].map(({ label, value, color, icon }) => (
          <div key={label} className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">{icon}</span>
              <p className="text-xs text-gray-400">{label}</p>
            </div>
            <p className={`text-2xl font-semibold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

        {/* นัดที่จะมา */}
        <div className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-medium text-gray-800 dark:text-white">นัดที่จะมา</h2>
            <Link href="/booking" className="text-xs text-blue-500 hover:underline">ดูทั้งหมด</Link>
          </div>
          {upcomingBookings.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-3xl mb-2">📅</p>
              <p className="text-sm text-gray-400 mb-3">ยังไม่มีนัด</p>
              <Link href="/booking"
                className="text-xs px-3 py-1.5 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition">
                + จองคลาส
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {upcomingBookings.slice(0, 3).map(booking => (
                <div key={booking.id} className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                  <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-600 font-semibold text-sm flex-shrink-0">
                    {booking.trainers?.full_name?.charAt(0)?.toUpperCase() ?? 'T'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 dark:text-white truncate">
                      {booking.trainers?.full_name ?? 'เทรนเนอร์'}
                    </p>
                    <p className="text-xs text-gray-400">{formatDateTime(booking.scheduled_at)}</p>
                  </div>
                  <span className={`text-xs flex-shrink-0 ${statusColor[booking.status]}`}>
                    {statusLabel[booking.status]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Goal Tracking */}
        <div className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-medium text-gray-800 dark:text-white">เป้าหมาย</h2>
            <Link href="/goal" className="text-xs text-green-500 hover:underline">ดูทั้งหมด</Link>
          </div>
          {activeGoals.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-3xl mb-2">🎯</p>
              <p className="text-sm text-gray-400 mb-3">ยังไม่มีเป้าหมาย</p>
              <Link href="/goal"
                className="text-xs px-3 py-1.5 bg-green-500 text-white rounded-lg hover:bg-green-600 transition">
                + ตั้งเป้าหมาย
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {activeGoals.slice(0, 3).map(goal => {
                const analysis = analyzeGoal(goal)
                const barColor = analysis.status === 'on_track'  ? 'bg-green-500'
                               : analysis.status === 'at_risk'   ? 'bg-yellow-500'
                               : analysis.status === 'overdue'   ? 'bg-red-500'
                               : 'bg-blue-500'
                return (
                  <div key={goal.id} className="p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="font-medium text-gray-800 dark:text-white truncate">{goal.title}</span>
                      <span className="text-gray-400 ml-2 flex-shrink-0">{analysis.progress_pct}%</span>
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-1.5">
                      <div className={`h-1.5 rounded-full ${barColor}`}
                        style={{ width: `${Math.min(analysis.progress_pct, 100)}%` }} />
                    </div>
                    <p className="text-xs text-gray-400 mt-1">{analysis.status_label}</p>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Progress น้ำหนัก */}
        <div className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-medium text-gray-800 dark:text-white">น้ำหนักล่าสุด</h2>
            <Link href="/progress" className="text-xs text-purple-500 hover:underline">ดูกราฟ</Link>
          </div>
          {!latest ? (
            <div className="text-center py-8">
              <p className="text-3xl mb-2">⚖️</p>
              <p className="text-sm text-gray-400 mb-3">ยังไม่มีข้อมูล</p>
              <Link href="/progress"
                className="text-xs px-3 py-1.5 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition">
                + บันทึกน้ำหนัก
              </Link>
            </div>
          ) : (
            <div>
              <div className="flex items-end gap-3 mb-4">
                <p className="text-4xl font-semibold text-gray-800 dark:text-white">
                  {latest.weight_kg}
                </p>
                <p className="text-gray-400 mb-1">kg</p>
                {weightDiff !== null && (
                  <p className={`text-sm mb-1 font-medium ${
                    parseFloat(weightDiff) < 0 ? 'text-green-500' : parseFloat(weightDiff) > 0 ? 'text-red-400' : 'text-gray-400'
                  }`}>
                    {parseFloat(weightDiff) > 0 ? '+' : ''}{weightDiff} kg
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'ไขมัน',     value: latest.body_fat_pct    ? `${latest.body_fat_pct}%`    : '-' },
                  { label: 'กล้ามเนื้อ', value: latest.muscle_mass_kg ? `${latest.muscle_mass_kg}kg` : '-' },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
                    <p className="text-xs text-gray-400 mb-1">{label}</p>
                    <p className="text-lg font-medium text-gray-800 dark:text-white">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* แพ็กเกจ */}
        <div className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-medium text-gray-800 dark:text-white">แพ็กเกจของฉัน</h2>
            <Link href="/packages" className="text-xs text-amber-500 hover:underline">ดูทั้งหมด</Link>
          </div>
          {!activePackage ? (
            <div className="text-center py-8">
              <p className="text-3xl mb-2">🎫</p>
              <p className="text-sm text-gray-400 mb-3">ไม่มีแพ็กเกจที่ใช้งานได้</p>
              <Link href="/packages"
                className="text-xs px-3 py-1.5 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition">
                ดูแพ็กเกจ
              </Link>
            </div>
          ) : (
            <div>
              <div className="p-4 bg-amber-50 dark:bg-amber-900 rounded-xl border border-amber-200 dark:border-amber-700 mb-3">
                <p className="font-medium text-amber-800 dark:text-amber-200 text-sm mb-1">
                  {activePackage.packages?.name ?? 'แพ็กเกจ'}
                </p>
                <div className="flex items-end gap-2">
                  <p className="text-3xl font-semibold text-amber-600 dark:text-amber-300">
                    {activePackage.sessions_remaining}
                  </p>
                  <p className="text-amber-500 dark:text-amber-400 mb-0.5 text-sm">
                    / {activePackage.packages?.session_count} ครั้ง
                  </p>
                </div>
                <div className="w-full bg-amber-200 dark:bg-amber-800 rounded-full h-2 mt-2">
                  <div
                    className="h-2 rounded-full bg-amber-500 transition-all"
                    style={{
                      width: `${Math.round((activePackage.sessions_remaining / (activePackage.packages?.session_count ?? 1)) * 100)}%`
                    }}
                  />
                </div>
              </div>
              <p className="text-xs text-gray-400 text-center">
                หมดอายุ {new Date(activePackage.expires_at).toLocaleDateString('th-TH')}
              </p>
            </div>
          )}
        </div>

      </div>
    </div>
  )
}