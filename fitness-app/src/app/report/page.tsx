'use client'
import { useEffect, useState, Fragment } from 'react'
import { supabase } from '../lib/supabase'
import { useMemberPackages } from '../hooks/usePackages'
import { useCheckins } from '../hooks/useCheckins'
import { usePayments } from '../hooks/usePayments'
import { useWorkoutLogs } from '../hooks/useWorkoutLogs'
import { useGoals } from '../hooks/useGoals'
import { Download, Dumbbell, Target, Package, Receipt, CalendarCheck, TrendingUp, CheckCircle2, UserCheck } from 'lucide-react'

type Profile = {
  full_name: string | null
  email: string | null
  phone: string | null
  avatar_url: string | null
}

const formatDate = (str: string) =>
  new Date(str).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })

const toLocalEndOfDay = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setHours(23, 59, 59, 999)
  return dt
}

export default function ReportPage() {
  const { memberPackages, loading: mpLoading } = useMemberPackages()
  const { checkins, totalThisMonth, loading: ciLoading } = useCheckins()
  const { payments, totalPaid, loading: pyLoading } = usePayments()
  const { logs, loading: wlLoading } = useWorkoutLogs()
  const { goals, loading: goLoading } = useGoals()

  const [profile,  setProfile]  = useState<Profile | null>(null)
  const [email,    setEmail]    = useState('')
  const [userId,   setUserId]   = useState('')
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    const fetchProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      setEmail(user.email ?? '')
      setUserId(user.id)

      const { data } = await supabase
        .from('profiles')
        .select('full_name,email,phone,avatar_url')
        .eq('id', user.id)
        .single()

      if (data) {
        const { data: files } = await supabase.storage.from('avatars').list(user.id)
        if (files && files.length > 0) {
          const { data: { publicUrl } } = supabase.storage
            .from('avatars')
            .getPublicUrl(`${user.id}/${files[0].name}`)
          data.avatar_url = `${publicUrl}?t=${Date.now()}`
        }
        setProfile(data as Profile)
      }
    }
    fetchProfile()
  }, [])

  useEffect(() => {
    const style = document.createElement('style')
    style.id = 'print-report-style'
    style.innerHTML = `
      @page {
        size: A4 portrait;
        margin: 12mm 14mm 20mm;
        @bottom-right {
          content: "หน้า " counter(page) " / " counter(pages);
          font-family: 'Segoe UI', Arial, sans-serif;
          font-size: 7pt;
          color: #9ca3af;
        }
        @bottom-left {
          content: "FitPro Fitness Management System — เอกสารลับ";
          font-family: 'Segoe UI', Arial, sans-serif;
          font-size: 7pt;
          color: #9ca3af;
        }
      }

      @media print {
        aside, header, nav, .no-print,
        [class*="sidebar"], [class*="Sidebar"],
        [class*="navbar"], [class*="Navbar"] {
          display: none !important;
        }

        html, body {
          background: #ffffff !important;
          color: #111827 !important;
          font-size: 8pt !important;
          font-family: 'Segoe UI', Arial, sans-serif !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          margin: 0 !important;
          padding: 0 !important;
          width: 210mm !important;
        }

        main, #__next, [data-nextjs-scroll-focus-boundary] {
          padding: 0 !important;
          margin: 0 !important;
          background: white !important;
        }

        .report-wrapper {
          padding: 0 !important;
          max-width: 100% !important;
          margin: 0 !important;
          width: 100% !important;
          background: white !important;
          box-shadow: none !important;
          border-radius: 0 !important;
          border: none !important;
        }

        .report-wrapper > div {
          border-radius: 0 !important;
          border: none !important;
          box-shadow: none !important;
        }

        /* ── Document header ── */
        .report-header {
          background: #1e3a5f !important;
          color: white !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }

        .report-header-top {
          display: flex !important;
          justify-content: space-between !important;
          align-items: flex-start !important;
          padding: 10px 14px 8px !important;
          border-bottom: 1px solid rgba(255,255,255,0.2) !important;
        }

        .report-header-logo { font-size: 11pt !important; font-weight: 800 !important; color: white !important; }
        .report-header-sub  { font-size: 7pt  !important; color: #93c5fd !important; }
        .report-doc-meta    { text-align: right !important; font-size: 7pt !important; color: #bfdbfe !important; line-height: 1.7 !important; }
        .report-doc-meta strong { color: white !important; font-size: 8.5pt !important; }

        .report-header-title {
          padding: 6px 14px 8px !important;
        }
        .report-header-title h3 { font-size: 11pt !important; font-weight: 800 !important; color: white !important; margin: 0 0 2px !important; }
        .report-header-title p  { font-size: 7pt  !important; color: #93c5fd !important; margin: 0 !important; }

        /* ── Member info bar ── */
        .report-member-bar {
          background: #f0f4ff !important;
          padding: 5px 14px !important;
          display: flex !important;
          flex-wrap: wrap !important;
          gap: 16px !important;
          font-size: 7.5pt !important;
          border-bottom: 2px solid #1e3a5f !important;
        }
        .report-member-bar span { color: #374151 !important; }
        .report-member-bar strong { color: #111827 !important; }

        /* ── Content ── */
        .print-content { padding: 10px 14px 8px !important; }

        /* ── Section ── */
        .print-section {
          margin-bottom: 12px !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }

        .section-title-bar {
          background: #1e3a5f !important;
          color: white !important;
          padding: 4px 10px !important;
          font-size: 8pt !important;
          font-weight: 700 !important;
          display: flex !important;
          justify-content: space-between !important;
          align-items: center !important;
        }
        .section-title-bar span.sub { font-size: 7pt !important; color: #93c5fd !important; font-weight: 400 !important; }

        /* ── Stats ── */
        .print-grid-4 {
          display: grid !important;
          grid-template-columns: repeat(4, 1fr) !important;
          gap: 6px !important;
          padding: 8px !important;
          border: 1px solid #d1d5db !important;
          border-top: none !important;
        }

        .stat-card {
          padding: 6px 4px !important;
          border: 1px solid #e5e7eb !important;
          border-radius: 4px !important;
          text-align: center !important;
          background: white !important;
        }

        .stat-card .stat-value { font-size: 14pt !important; font-weight: 800 !important; color: #111827 !important; margin: 2px 0 0 !important; }
        .stat-card .stat-label { font-size: 6.5pt !important; color: #6b7280 !important; margin: 2px 0 0 !important; }
        .stat-card p { font-size: 6pt !important; color: #9ca3af !important; margin: 0 !important; }

        /* ── Tables ── */
        table {
          font-size: 7.5pt !important;
          width: 100% !important;
          border-collapse: collapse !important;
          border: 1px solid #d1d5db !important;
          border-top: none !important;
        }

        table th {
          font-size: 7pt !important;
          font-weight: 700 !important;
          color: white !important;
          padding: 4px 8px !important;
          background-color: #2d4e7a !important;
          text-align: left !important;
        }

        table td {
          padding: 3.5px 8px !important;
          line-height: 1.3 !important;
          color: #374151 !important;
          border-bottom: 1px solid #e5e7eb !important;
          vertical-align: top !important;
        }

        table tbody tr:nth-child(even) td { background-color: #f8fafc !important; }
        table tbody tr:last-child td { border-bottom: none !important; }

        .tfoot-row td {
          padding: 5px 8px !important;
          font-size: 7.5pt !important;
          font-weight: 700 !important;
          background-color: #e8f0fe !important;
          border-top: 2px solid #1e3a5f !important;
          color: #111827 !important;
        }

        /* ── Badges ── */
        .rounded-full.bg-green-100  { background-color: #dcfce7 !important; color: #16a34a !important; }
        .rounded-full.bg-yellow-100 { background-color: #fef9c3 !important; color: #ca8a04 !important; }
        .rounded-full.bg-red-100    { background-color: #fee2e2 !important; color: #dc2626 !important; }
        .rounded-full.bg-blue-100   { background-color: #dbeafe !important; color: #2563eb !important; }
        .rounded-full.bg-purple-100 { background-color: #ede9fe !important; color: #7c3aed !important; }
        .rounded-full.bg-orange-100 { background-color: #ffedd5 !important; color: #ea580c !important; }

        /* ── Workout row indent ── */
        .pl-8 { padding-left: 16px !important; }
        .w-4.h-4 { width: 12px !important; height: 12px !important; font-size: 6pt !important; flex-shrink: 0 !important; }

        /* ── Signature block ── */
        .signature-block {
          margin-top: 14px !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
          border: 1px solid #d1d5db !important;
        }

        .signature-title {
          background: #1e3a5f !important;
          color: white !important;
          padding: 4px 10px !important;
          font-size: 8pt !important;
          font-weight: 700 !important;
        }

        .signature-row {
          display: grid !important;
          grid-template-columns: 1fr 1fr !important;
        }

        .sig-col {
          padding: 12px 16px 10px !important;
          text-align: center !important;
          border-right: 1px solid #e5e7eb !important;
        }
        .sig-col:last-child { border-right: none !important; }

        .sig-line {
          border-top: 1px solid #374151 !important;
          width: 70% !important;
          margin: 22px auto 5px !important;
        }

        .sig-label { font-size: 7.5pt !important; font-weight: 600 !important; color: #374151 !important; }
        .sig-sub   { font-size: 7pt  !important; color: #6b7280 !important; margin-top: 2px !important; }
        .sig-date  { font-size: 7pt  !important; color: #9ca3af !important; margin-top: 6px !important; }

        /* ── Dark mode overrides ── */
        [class*="dark:bg-gray-900"]     { background-color: #ffffff !important; }
        [class*="dark:bg-gray-800"]     { background-color: #f8fafc !important; }
        [class*="dark:border-gray-700"] { border-color: #e5e7eb !important; }
        [class*="dark:text-white"]      { color: #111827 !important; }
        [class*="dark:text-gray-200"]   { color: #1f2937 !important; }
        [class*="dark:text-gray-300"]   { color: #374151 !important; }
        [class*="dark:text-gray-400"]   { color: #6b7280 !important; }
      }
    `
    document.head.appendChild(style)
    return () => { document.getElementById('print-report-style')?.remove() }
  }, [])

  const handlePrint = () => {
    setPrinting(true)
    setTimeout(() => { window.print(); setPrinting(false) }, 100)
  }

  const nowDate         = new Date()
  const activePackages  = memberPackages.filter(mp => toLocalEndOfDay(mp.expires_at) >= nowDate && mp.sessions_remaining > 0)
  const expiredPackages = memberPackages.filter(mp => toLocalEndOfDay(mp.expires_at) < nowDate  || mp.sessions_remaining <= 0)

  const startOfWeek = (() => {
    const d = new Date()
    d.setDate(d.getDate() - d.getDay())
    d.setHours(0, 0, 0, 0)
    return d
  })()
  const totalThisWeek = checkins.filter(c => new Date(c.checked_in_at) >= startOfWeek).length

  const completedGoals = goals.filter(g => g.is_completed).length
  const trainerLogs    = logs.filter(l => !!l.trainer_id)
  const selfLogs       = logs.filter(l => !l.trainer_id)
  const selfTotalEx    = selfLogs.reduce((s, l)    => s + (l.workout_exercises?.length ?? 0), 0)
  const trainerTotalEx = trainerLogs.reduce((s, l) => s + (l.workout_exercises?.length ?? 0), 0)

  const loading = mpLoading || ciLoading || pyLoading || wlLoading || goLoading
  if (loading) return (
    <div className="flex items-center justify-center h-64 text-gray-400">กำลังโหลด...</div>
  )

  const now         = new Date()
  const today       = now.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })
  const generatedAt = now.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })
  const docId       = `RPT-${(userId || '00000000').slice(0, 8).toUpperCase()}-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`

  return (
    <div className="p-6 max-w-4xl mx-auto report-wrapper">

      {/* ── Screen-only header ── */}
      <div className="flex items-center justify-between mb-6 no-print">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">รายงาน</h1>
          <p className="text-sm text-gray-400 mt-1">สรุปข้อมูลฟิตเนสของคุณ · พิมพ์เป็น PDF</p>
        </div>
        <button
          onClick={handlePrint}
          disabled={printing}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition active:scale-95 shadow-sm
            ${printing ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}
        >
          <Download size={16} />
          {printing ? 'กำลังเตรียม...' : 'Export PDF'}
        </button>
      </div>

      {/* ── Report Document ── */}
      <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 dark:bg-gray-900 dark:border-gray-800">

        {/* ── Document Header ── */}
        <div className="report-header bg-[#1e3a5f]">
          {/* Top: logo + doc meta */}
          <div className="report-header-top flex justify-between items-start px-8 pt-7 pb-5 border-b border-white/20">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                <Dumbbell size={20} className="text-white" />
              </div>
              <div>
                <div className="text-[10px] text-blue-300 font-semibold tracking-widest uppercase mb-1">Fitness Management System</div>
                <div className="report-header-logo text-xl font-extrabold text-white">FitPro</div>
                <div className="report-header-sub text-blue-300 text-xs mt-0.5">ระบบจัดการฟิตเนส · 123 ถ.ฟิตเนส กรุงเทพฯ 10110 · Tel. 02-000-0000</div>
              </div>
            </div>
            <div className="report-doc-meta text-right">
              <div className="text-[10px] text-blue-300 uppercase tracking-wider mb-1">เอกสารรายงาน</div>
              <div className="text-white font-bold text-sm">{docId}</div>
              <div className="text-blue-200 text-xs mt-1">ออกรายงาน: {generatedAt}</div>
              <div className="text-blue-200 text-xs">ระบบ: FitPro CRM v2.0</div>
            </div>
          </div>
          {/* Title */}
          <div className="report-header-title px-8 py-5">
            <h3 className="text-xl font-extrabold text-white">รายงานสุขภาพและฟิตเนสส่วนบุคคล</h3>
            <p className="text-blue-300 text-xs mt-1">Personal Health &amp; Fitness Report · วันที่ออกรายงาน: {today}</p>
          </div>
        </div>

        {/* ── Member Info Bar ── */}
        <div className="report-member-bar flex flex-wrap gap-6 px-8 py-3 bg-blue-50 dark:bg-gray-800 border-b-2 border-[#1e3a5f] dark:border-blue-700 text-sm">
          <div>
            <span className="text-gray-400 text-xs">ชื่อ-นามสกุล: </span>
            <span className="font-semibold text-gray-800 dark:text-white">{profile?.full_name ?? '—'}</span>
          </div>
          <div>
            <span className="text-gray-400 text-xs">อีเมล: </span>
            <span className="font-semibold text-gray-800 dark:text-white">{email}</span>
          </div>
          {profile?.phone && (
            <div>
              <span className="text-gray-400 text-xs">โทร: </span>
              <span className="font-semibold text-gray-800 dark:text-white">{profile.phone}</span>
            </div>
          )}
          <div className="ml-auto">
            <span className="text-gray-400 text-xs">รหัสเอกสาร: </span>
            <span className="font-semibold text-gray-700 dark:text-gray-300 font-mono text-xs">{docId}</span>
          </div>
        </div>

        <div className="print-content p-8">

          {/* ── สรุปภาพรวม ── */}
          <div className="print-section mb-8">
            <div className="section-title-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
              <span>สรุปภาพรวม</span>
              <span className="sub text-blue-300 text-xs font-normal">Overview Summary</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print-grid-4 border border-gray-100 dark:border-gray-700 border-t-0 p-4">
              {[
                { icon: <CalendarCheck size={18} className="text-green-500" />,  bg: 'bg-green-50 dark:bg-green-900/20',   label: 'Check-in สัปดาห์นี้', value: totalThisWeek,  unit: 'ครั้ง' },
                { icon: <CalendarCheck size={18} className="text-blue-500" />,   bg: 'bg-blue-50 dark:bg-blue-900/20',    label: 'Check-in เดือนนี้',   value: totalThisMonth, unit: 'ครั้ง' },
                { icon: <Dumbbell size={18} className="text-orange-500" />,      bg: 'bg-orange-50 dark:bg-orange-900/20', label: 'เทรนทั้งหมด',         value: logs.length,    unit: 'session' },
                { icon: <Target size={18} className="text-purple-500" />,        bg: 'bg-purple-50 dark:bg-purple-900/20', label: 'เป้าหมายสำเร็จ',      value: `${completedGoals}/${goals.length}`, unit: 'เป้าหมาย' },
              ].map(({ icon, bg, label, value, unit }) => (
                <div key={label} className="stat-card rounded-xl border border-gray-100 dark:border-gray-700 p-4 text-center">
                  <div className={`icon-box w-9 h-9 rounded-xl ${bg} flex items-center justify-center mx-auto mb-2`}>
                    {icon}
                  </div>
                  <p className="stat-value text-2xl font-bold text-gray-800 dark:text-white">{value}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{unit}</p>
                  <p className="stat-label text-xs text-gray-500 dark:text-gray-400 mt-1">{label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── แพ็กเกจที่ใช้งานอยู่ ── */}
          <div className="print-section mb-8">
            <div className="section-title-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
              <span className="flex items-center gap-2"><Package size={13} /> แพ็กเกจที่ใช้งานอยู่</span>
              <span className="sub text-blue-300 text-xs font-normal">{activePackages.length} แพ็กเกจ</span>
            </div>
            {activePackages.length === 0 ? (
              <div className="border border-t-0 border-gray-200 dark:border-gray-700 p-5 text-center text-sm text-gray-400">
                ไม่มีแพ็กเกจที่ใช้งานอยู่
              </div>
            ) : (
              <div className="overflow-hidden border border-t-0 border-gray-100 dark:border-gray-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">แพ็กเกจ</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ครั้งคงเหลือ</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">วันหมดอายุ</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activePackages.map((mp, i) => {
                      const [y, mo, d] = mp.expires_at.split('-').map(Number)
                      const expiryDate = new Date(y, mo - 1, d)
                      const todayMidnight = new Date(nowDate); todayMidnight.setHours(0, 0, 0, 0)
                      const daysLeft   = Math.round((expiryDate.getTime() - todayMidnight.getTime()) / 86400000)
                      const statusColor = daysLeft <= 0 ? 'text-red-500' : daysLeft <= 7 ? 'text-yellow-500' : 'text-green-600 dark:text-green-400'
                      return (
                        <tr key={mp.id} className={`border-b border-gray-50 dark:border-gray-800 ${i % 2 === 1 ? 'bg-gray-50/50 dark:bg-gray-800/30' : ''}`}>
                          <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">{mp.packages?.name ?? '—'}</td>
                          <td className="px-4 py-3 text-center text-gray-600 dark:text-gray-300">{mp.sessions_remaining} / {mp.packages?.session_count ?? '?'} ครั้ง</td>
                          <td className="px-4 py-3 text-center text-gray-600 dark:text-gray-300">{formatDate(mp.expires_at)}</td>
                          <td className={`px-4 py-3 text-right font-medium ${statusColor}`}>
                            {daysLeft <= 0 ? 'หมดอายุ' : `เหลือ ${daysLeft} วัน`}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {expiredPackages.length > 0 && (
              <p className="text-xs text-gray-400 mt-2 text-right">แพ็กเกจหมดอายุ/ใช้หมดแล้ว: {expiredPackages.length} แพ็กเกจ</p>
            )}
          </div>

          {/* ── ประวัติ Check-in ทั้งหมด ── */}
          <div className="print-section mb-8">
            <div className="section-title-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
              <span className="flex items-center gap-2"><CalendarCheck size={13} /> ประวัติ Check-in ทั้งหมด</span>
              <span className="sub text-blue-300 text-xs font-normal">ทั้งหมด {checkins.length} ครั้ง · เดือนนี้ {totalThisMonth} ครั้ง</span>
            </div>
            {checkins.length === 0 ? (
              <div className="border border-t-0 border-gray-200 dark:border-gray-700 p-5 text-center text-sm text-gray-400">ยังไม่มีประวัติ Check-in</div>
            ) : (
              <div className="overflow-hidden border border-t-0 border-gray-100 dark:border-gray-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800">
                      <th className="text-center px-3 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 w-10">#</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">วันที่ · เวลา</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ประเภท</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">หมายเหตุ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {checkins.map((c, i) => (
                      <tr key={c.id} className={`border-b border-gray-50 dark:border-gray-800 ${i % 2 === 1 ? 'bg-gray-50/50 dark:bg-gray-800/30' : ''}`}>
                        <td className="px-3 py-2.5 text-center text-gray-400 text-xs">{i + 1}</td>
                        <td className="px-4 py-2.5 text-gray-700 dark:text-gray-300 whitespace-nowrap">
                          {new Date(c.checked_in_at).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.type === 'gym' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300' : 'bg-purple-100 text-purple-600 dark:bg-purple-900/40 dark:text-purple-300'}`}>
                            {c.type === 'gym' ? 'ฟิตเนส' : 'คลาส'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-gray-400 dark:text-gray-500 text-xs">{c.notes ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="tfoot-row border-t-2 border-[#1e3a5f] bg-blue-50 dark:bg-gray-800">
                      <td colSpan={3} className="px-4 py-3 text-sm font-semibold text-gray-600 dark:text-gray-300">รวม Check-in ทั้งหมด</td>
                      <td className="px-4 py-3 text-right font-bold text-[#1e3a5f] dark:text-blue-400">{checkins.length} ครั้ง</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          {/* ── ประวัติการเทรนจากเทรนเนอร์ (ทั้งหมด) ── */}
          <div className="print-section mb-8">
            <div className="section-title-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
              <span className="flex items-center gap-2"><UserCheck size={13} /> ประวัติการเทรน (เทรนเนอร์)</span>
              <span className="sub text-blue-300 text-xs font-normal">{trainerLogs.length} session · {trainerTotalEx} ท่า</span>
            </div>
            {trainerLogs.length === 0 ? (
              <div className="border border-t-0 border-gray-200 dark:border-gray-700 p-5 text-center text-sm text-gray-400">ยังไม่มีโปรแกรมจากเทรนเนอร์</div>
            ) : (
              <div className="overflow-hidden border border-t-0 border-gray-100 dark:border-gray-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">วันที่</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">Session</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ท่าออกกำลังกาย</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">เซต × ครั้ง × น้ำหนัก</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trainerLogs.map(log => {
                      const exercises   = log.workout_exercises ?? []
                      const trainerName = (log.trainers as { full_name: string | null } | null)?.full_name
                      return (
                        <Fragment key={log.id}>
                          <tr className="border-b border-gray-200 dark:border-gray-600 bg-purple-50/40 dark:bg-purple-900/10">
                            <td className="px-4 py-2.5 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap align-top">{formatDate(log.logged_at)}</td>
                            <td className="px-4 py-2.5" colSpan={2}>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-semibold text-gray-800 dark:text-white">{log.title ?? 'Workout'}</span>
                                {trainerName && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-300 font-medium">
                                    {trainerName}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-right text-xs text-gray-400">{exercises.length} ท่า</td>
                          </tr>
                          {exercises.map((ex, ei) => (
                            <tr key={ex.id} className="border-b border-gray-50 dark:border-gray-800">
                              <td className="px-4 py-1.5" />
                              <td className="px-4 py-1.5 text-xs text-gray-400">ท่าที่ {ei + 1}</td>
                              <td className="px-4 py-1.5 pl-8">
                                <div className="flex items-center gap-1.5">
                                  <span className="w-4 h-4 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400 text-[9px] font-bold flex items-center justify-center flex-shrink-0">
                                    {ei + 1}
                                  </span>
                                  <span className="text-xs text-gray-700 dark:text-gray-300">{ex.exercise_name}</span>
                                </div>
                              </td>
                              <td className="px-4 py-1.5 text-right">
                                {ex.sets != null && ex.reps != null ? (
                                  <span className="text-[11px] text-gray-500 dark:text-gray-400">
                                    {ex.sets} เซต × {ex.reps} ครั้ง
                                    {ex.weight_kg != null && <> × <span className="font-semibold text-purple-500">{ex.weight_kg} kg</span></>}
                                  </span>
                                ) : <span className="text-[11px] text-gray-400">—</span>}
                              </td>
                            </tr>
                          ))}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ── ประวัติการเทรนที่บันทึกเอง (ทั้งหมด) ── */}
          <div className="print-section mb-8">
            <div className="section-title-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
              <span className="flex items-center gap-2"><Dumbbell size={13} /> ประวัติการเทรน (บันทึกเอง)</span>
              <span className="sub text-blue-300 text-xs font-normal">{selfLogs.length} session · {selfTotalEx} ท่า</span>
            </div>
            {selfLogs.length === 0 ? (
              <div className="border border-t-0 border-gray-200 dark:border-gray-700 p-5 text-center text-sm text-gray-400">ยังไม่มีประวัติการเทรนที่บันทึกเอง</div>
            ) : (
              <div className="overflow-hidden border border-t-0 border-gray-100 dark:border-gray-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">วันที่</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">Session</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ท่าออกกำลังกาย</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">เซต × ครั้ง × น้ำหนัก</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selfLogs.map(log => {
                      const exercises = log.workout_exercises ?? []
                      return (
                        <Fragment key={log.id}>
                          <tr className="border-b border-gray-200 dark:border-gray-600 bg-orange-50/40 dark:bg-orange-900/10">
                            <td className="px-4 py-2.5 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap align-top">{formatDate(log.logged_at)}</td>
                            <td className="px-4 py-2.5" colSpan={2}>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-gray-800 dark:text-white">{log.title ?? 'Workout'}</span>
                                <span className="text-[10px] text-gray-400 ml-auto">{exercises.length} ท่า</span>
                              </div>
                            </td>
                            <td />
                          </tr>
                          {exercises.map((ex, ei) => (
                            <tr key={ex.id} className="border-b border-gray-50 dark:border-gray-800">
                              <td className="px-4 py-1.5" />
                              <td className="px-4 py-1.5 text-xs text-gray-400">ท่าที่ {ei + 1}</td>
                              <td className="px-4 py-1.5 pl-8">
                                <div className="flex items-center gap-1.5">
                                  <span className="w-4 h-4 rounded-full bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400 text-[9px] font-bold flex items-center justify-center flex-shrink-0">
                                    {ei + 1}
                                  </span>
                                  <span className="text-xs text-gray-700 dark:text-gray-300">{ex.exercise_name}</span>
                                </div>
                              </td>
                              <td className="px-4 py-1.5 text-right">
                                {ex.sets != null && ex.reps != null ? (
                                  <span className="text-[11px] text-gray-500 dark:text-gray-400">
                                    {ex.sets} เซต × {ex.reps} ครั้ง
                                    {ex.weight_kg != null && <> × <span className="font-semibold text-orange-500">{ex.weight_kg} kg</span></>}
                                  </span>
                                ) : <span className="text-[11px] text-gray-400">—</span>}
                              </td>
                            </tr>
                          ))}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ── เป้าหมายทั้งหมด ── */}
          <div className="print-section mb-8">
            <div className="section-title-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
              <span className="flex items-center gap-2"><Target size={13} /> เป้าหมาย</span>
              <span className="sub text-blue-300 text-xs font-normal">{completedGoals}/{goals.length} สำเร็จ</span>
            </div>
            {goals.length === 0 ? (
              <div className="border border-t-0 border-gray-200 dark:border-gray-700 p-5 text-center text-sm text-gray-400">ยังไม่มีเป้าหมาย</div>
            ) : (
              <div className="overflow-hidden border border-t-0 border-gray-100 dark:border-gray-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">เป้าหมาย</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ปัจจุบัน</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">เป้า</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ความคืบหน้า</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {goals.map((goal, i) => {
                      const pct = goal.target_value > 0
                        ? Math.min(100, Math.round(((goal.current_value ?? 0) / goal.target_value) * 100))
                        : 0
                      return (
                        <tr key={goal.id} className={`border-b border-gray-50 dark:border-gray-800 ${i % 2 === 1 ? 'bg-gray-50/50 dark:bg-gray-800/30' : ''}`}>
                          <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">
                            <div className="flex items-center gap-2">
                              {goal.is_completed && <CheckCircle2 size={13} className="text-green-500 flex-shrink-0" />}
                              {goal.title}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center text-gray-600 dark:text-gray-300">{goal.current_value ?? 0} {goal.unit ?? ''}</td>
                          <td className="px-4 py-3 text-center text-gray-600 dark:text-gray-300">{goal.target_value} {goal.unit ?? ''}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-gray-100 dark:bg-gray-700 rounded-full h-1.5 overflow-hidden">
                                <div className={`h-1.5 rounded-full ${goal.is_completed ? 'bg-green-500' : 'bg-blue-500'}`} style={{ width: `${pct}%` }} />
                              </div>
                              <span className="text-xs text-gray-500 w-9 text-right">{pct}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${goal.is_completed ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400' : 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400'}`}>
                              {goal.is_completed ? 'สำเร็จ' : 'ดำเนินการ'}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ── ประวัติการชำระเงิน (ทั้งหมด) ── */}
          <div className="print-section mb-8">
            <div className="section-title-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
              <span className="flex items-center gap-2"><Receipt size={13} /> ประวัติการชำระเงิน</span>
              <span className="sub text-blue-300 text-xs font-normal">ยอดรวม ฿{totalPaid.toLocaleString()}</span>
            </div>
            {payments.length === 0 ? (
              <div className="border border-t-0 border-gray-200 dark:border-gray-700 p-5 text-center text-sm text-gray-400">ยังไม่มีประวัติการชำระเงิน</div>
            ) : (
              <div className="overflow-hidden border border-t-0 border-gray-100 dark:border-gray-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800">
                      <th className="text-center px-3 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 w-10">#</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">วันที่</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">รายการ</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">สถานะ</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">จำนวนเงิน (฿)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p, i) => (
                      <tr key={p.id} className={`border-b border-gray-50 dark:border-gray-800 ${i % 2 === 1 ? 'bg-gray-50/50 dark:bg-gray-800/30' : ''}`}>
                        <td className="px-3 py-3 text-center text-gray-400 text-xs">{i + 1}</td>
                        <td className="px-4 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap">{formatDate(p.created_at)}</td>
                        <td className="px-4 py-3 text-gray-700 dark:text-gray-200">{p.description ?? '—'}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                            ${p.status === 'paid'    ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400'
                            : p.status === 'pending' ? 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400'
                            :                          'bg-red-100 text-red-500 dark:bg-red-900/30 dark:text-red-400'}`}>
                            {p.status === 'paid' ? 'ชำระแล้ว' : p.status === 'pending' ? 'รอชำระ' : 'ยกเลิก'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-gray-800 dark:text-white">
                          {p.amount.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="tfoot-row border-t-2 border-[#1e3a5f] bg-blue-50 dark:bg-gray-800">
                      <td colSpan={4} className="px-4 py-3 text-sm font-semibold text-gray-600 dark:text-gray-300">ยอดรวมที่ชำระแล้ว</td>
                      <td className="px-4 py-3 text-right text-base font-bold text-[#1e3a5f] dark:text-blue-400">
                        {totalPaid.toLocaleString()}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          {/* ── Signature Block ── */}
          <div className="signature-block mt-8 border border-gray-200 dark:border-gray-700 overflow-hidden rounded-xl">
            <div className="signature-title bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
              ลายมือชื่อผู้รับรอง / Authorized Signatures
            </div>
            <div className="signature-row grid grid-cols-2">
              <div className="sig-col p-8 text-center border-r border-gray-200 dark:border-gray-700">
                <div className="sig-line border-t border-gray-500 dark:border-gray-400 w-3/4 mx-auto mt-14 mb-3" />
                <p className="sig-label text-sm font-semibold text-gray-700 dark:text-gray-200">ลายมือชื่อสมาชิก</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">( Member Signature )</p>
                <p className="sig-date text-xs text-gray-400 mt-4">วันที่ _____ / _____ / _____</p>
              </div>
              <div className="sig-col p-8 text-center">
                <div className="sig-line border-t border-gray-500 dark:border-gray-400 w-3/4 mx-auto mt-14 mb-3" />
                <p className="sig-label text-sm font-semibold text-gray-700 dark:text-gray-200">เจ้าหน้าที่ผู้รับรอง</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">( Authorized Officer )</p>
                <p className="sig-date text-xs text-gray-400 mt-4">วันที่ _____ / _____ / _____</p>
              </div>
            </div>
          </div>

          {/* ── Screen-only footer ── */}
          <div className="no-print mt-8 pt-5 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between text-xs text-gray-400">
            <span>FitPro Fitness Management System — เอกสารลับ</span>
            <span className="flex items-center gap-1.5">
              <TrendingUp size={11} />
              {generatedAt} · {docId}
            </span>
          </div>

        </div>
      </div>
    </div>
  )
}
