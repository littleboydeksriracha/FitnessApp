'use client'

// นำเข้า hook และ component ที่จำเป็น
import { useState } from 'react'
import { useCheckins } from '../hooks/useCheckins'
import { CheckCircle2, Dumbbell, MapPin, ClipboardList, BookOpen, CalendarCheck, Flame } from 'lucide-react'
import LoadingSpinner from '../components/LoadingSpinner'
import StatCard from '../components/StatCard'

export default function CheckinPage() {
  // ดึงข้อมูล check-in จาก hook:
  // checkins = ประวัติทั้งหมด, todayCheckins = วันนี้, checkedInToday = เช็คอินวันนี้แล้วหรือยัง
  const { checkins, todayCheckins, checkedInToday, totalThisMonth, loading, checkIn } = useCheckins()

  // คำนวณจำนวนครั้งที่ check-in ในสัปดาห์นี้ (นับจากวันอาทิตย์)
  const totalThisWeek = checkins.filter(c => {
    const checkinDate = new Date(c.checked_in_at)
    const now = new Date()
    // หาวันเริ่มต้นของสัปดาห์ (อาทิตย์เวลา 00:00:00)
    const startOfWeek = new Date(now)
    startOfWeek.setDate(now.getDate() - now.getDay())
    startOfWeek.setHours(0, 0, 0, 0)
    return checkinDate >= startOfWeek
  }).length

  // สถานะขณะกำลังบันทึก check-in และแสดงข้อความสำเร็จ
  const [checking, setChecking] = useState(false)
  const [success, setSuccess]   = useState(false)

  // ฟังก์ชัน check-in — บันทึกประเภท 'gym' แล้วแสดง feedback ชั่วคราว
  const handleCheckin = async () => {
    setChecking(true)
    const { error } = await checkIn({ type: 'gym' })
    if (!error) {
      // แสดงข้อความสำเร็จ 3 วินาที แล้วซ่อน
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    }
    setChecking(false)
  }

  // แปลง string เวลาเป็น "HH:MM" ภาษาไทย
  const formatTime = (str: string) =>
    new Date(str).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })

  // แปลง string วันที่เป็น "7 พ.ค. 2568"
  const formatDate = (str: string) =>
    new Date(str).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })

  // ตาราง map ประเภท check-in -> ชื่อภาษาไทย
  const typeLabel: Record<string, string> = {
    gym:   'เข้าฟิตเนส',
    class: 'เข้าคลาส',
  }

  // ตาราง map ประเภท check-in -> สี badge
  const typeColor: Record<string, string> = {
    gym:   'bg-blue-100 dark:bg-blue-900 text-blue-600',
    class: 'bg-purple-100 dark:bg-purple-900 text-purple-600',
  }

  // แสดง loading spinner ขณะดึงข้อมูล
  if (loading) return <LoadingSpinner />

  // เวลา check-in ครั้งแรกของวันนี้ (อยู่ท้ายสุดของ array ที่เรียงจากใหม่ไปเก่า)
  const firstCheckinTime = todayCheckins.length > 0
    ? formatTime(todayCheckins[todayCheckins.length - 1].checked_in_at)
    : ''

  return (
    <div className="p-6 max-w-4xl mx-auto">

      {/* หัวข้อหน้า */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Check-in</h1>
        <p className="text-sm text-gray-400 mt-1">บันทึกการเข้าใช้ฟิตเนส</p>
      </div>

      {/* Hero Card — แสดงแตกต่างกันตามว่า check-in วันนี้แล้วหรือยัง */}
      {checkedInToday ? (
        // กรณี: check-in แล้ว — แสดง card สีเขียว
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-500 via-green-600 to-emerald-700 p-8 text-white text-center mb-6 shadow-lg">
          <div className="relative z-10">
            <div className="w-20 h-20 mx-auto rounded-full bg-white/20 flex items-center justify-center mb-4">
              <CheckCircle2 size={40} className="text-white" />
            </div>
            <h2 className="text-xl font-bold mb-1">Check-in แล้ววันนี้</h2>
            <p className="text-green-100 text-sm">
              เข้ามา {todayCheckins.length} ครั้ง • ครั้งแรกเวลา {firstCheckinTime}
            </p>
            {/* แสดง feedback ชั่วคราวหลัง check-in ซ้ำ */}
            {success && (
              <div className="mt-4 inline-flex items-center gap-2 bg-white/20 rounded-xl px-4 py-2">
                <CheckCircle2 size={14} />
                <span className="text-sm font-medium">Check-in เรียบร้อย!</span>
              </div>
            )}
            {/* ปุ่ม check-in อีกครั้ง (ถ้าเข้ามาหลายรอบ) */}
            <button
              onClick={handleCheckin}
              disabled={checking}
              className="mt-5 px-6 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-sm font-medium transition border border-white/30 active:scale-95"
            >
              {checking ? 'กำลังบันทึก...' : 'Check-in อีกครั้ง'}
            </button>
          </div>
          {/* วงกลมตกแต่งพื้นหลัง */}
          <div className="absolute -right-6 -top-6 w-32 h-32 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute -left-4 -bottom-6 w-24 h-24 rounded-full bg-white/5 pointer-events-none" />
          <CalendarCheck size={90} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/10 pointer-events-none" />
        </div>
      ) : (
        // กรณี: ยังไม่ได้ check-in — แสดง card สีน้ำเงิน พร้อมปุ่มหลัก
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 p-8 text-white text-center mb-6 shadow-lg">
          <div className="relative z-10">
            <div className="w-20 h-20 mx-auto rounded-full bg-white/15 flex items-center justify-center mb-4">
              <Dumbbell size={40} className="text-white" />
            </div>
            <h2 className="text-xl font-bold mb-1">ยังไม่ได้ Check-in วันนี้</h2>
            <p className="text-blue-200 text-sm mb-6">กด Check-in เมื่อถึงฟิตเนส</p>
            {/* ปุ่มหลัก — เปลี่ยน style ตามสถานะ loading */}
            <button
              onClick={handleCheckin}
              disabled={checking}
              className={`inline-flex items-center gap-2.5 px-8 py-3.5 rounded-2xl font-semibold text-base transition active:scale-95 shadow-lg
                ${checking ? 'bg-white/30 cursor-not-allowed' : 'bg-white text-blue-700 hover:bg-blue-50'}`}
            >
              <MapPin size={20} />
              {checking ? 'กำลังบันทึก...' : 'Check-in เดี๋ยวนี้'}
            </button>
            {/* แสดง feedback ชั่วคราวหลัง check-in สำเร็จ */}
            {success && (
              <div className="mt-4 inline-flex items-center gap-2 bg-green-500/30 border border-green-400/30 rounded-xl px-4 py-2">
                <CheckCircle2 size={14} className="text-green-300" />
                <span className="text-sm font-medium text-green-100">Check-in เรียบร้อยแล้ว</span>
              </div>
            )}
          </div>
          {/* วงกลมตกแต่งพื้นหลัง */}
          <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute right-8 -bottom-10 w-24 h-24 rounded-full bg-white/5 pointer-events-none" />
          <MapPin size={90} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/10 pointer-events-none" />
        </div>
      )}

      {/* การ์ดสถิติ 3 ช่อง: สัปดาห์นี้ / เดือนนี้ / ทั้งหมด */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          {
            icon:       <Flame size={16} />,
            iconBg:     'bg-green-50 dark:bg-green-900/30',
            iconColor:  'text-green-500',
            value:      totalThisWeek,
            label:      'สัปดาห์นี้',
            valueColor: 'text-green-500',
          },
          {
            icon:       <CalendarCheck size={16} />,
            iconBg:     'bg-blue-50 dark:bg-blue-900/30',
            iconColor:  'text-blue-500',
            value:      totalThisMonth,
            label:      'เดือนนี้',
            valueColor: 'text-blue-500',
          },
          {
            icon:       <ClipboardList size={16} />,
            iconBg:     'bg-gray-100 dark:bg-gray-700',
            iconColor:  'text-gray-500',
            value:      checkins.length,
            label:      'ทั้งหมด',
            valueColor: 'text-gray-700 dark:text-gray-300',
          },
        ].map(item => (
          <StatCard key={item.label} {...item} />
        ))}
      </div>

      {/* รายการประวัติ check-in — แสดงล่าสุด 30 รายการ */}
      <h2 className="text-sm font-semibold text-gray-600 dark:text-gray-400 mb-3">ประวัติ Check-in</h2>

      {checkins.length === 0 ? (
        // กรณียังไม่มีประวัติ
        <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700 text-gray-400">
          <ClipboardList size={32} className="mx-auto mb-2 opacity-40" />
          <p className="text-sm">ยังไม่มีประวัติ</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {checkins.slice(0, 30).map(c => {
            // เตรียมข้อมูลแต่ละแถวก่อน render
            const isGym       = c.type === 'gym'
            const iconBg      = isGym ? 'bg-blue-50 dark:bg-blue-900/30' : 'bg-purple-50 dark:bg-purple-900/30'
            const icon        = isGym
              ? <Dumbbell size={16} className="text-blue-500" />
              : <BookOpen  size={16} className="text-purple-500" />

            return (
              <div
                key={c.id}
                className="bg-white dark:bg-gray-800 rounded-2xl px-4 py-3 border border-gray-100 dark:border-gray-700 flex items-center gap-3 hover:shadow-sm transition"
              >
                {/* ไอคอนประเภท check-in */}
                <div className={`w-9 h-9 rounded-2xl flex items-center justify-center flex-shrink-0 ${iconBg}`}>
                  {icon}
                </div>

                {/* วันที่และเวลา */}
                <div className="flex-1">
                  <p className="text-sm font-semibold text-gray-800 dark:text-white">{formatDate(c.checked_in_at)}</p>
                  <p className="text-xs text-gray-400">{formatTime(c.checked_in_at)} น.</p>
                </div>

                {/* badge ประเภท check-in */}
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${typeColor[c.type]}`}>
                  {typeLabel[c.type]}
                </span>
              </div>
            )
          })}
        </div>
      )}

    </div>
  )
}
