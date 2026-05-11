'use client'

// นำเข้า hook และ library ที่จำเป็น
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Users, CalendarDays, Package, Dumbbell, MapPin, CreditCard, Lock, Star, Download, TrendingUp, ShieldCheck, X, ClipboardList, Plus, Minus } from 'lucide-react'

// ===== Sub-component: ReportsTab — แสดงรายงาน PDF =====
type ReportBooking = {
  id: string
  scheduled_at: string | null
  status: string
  profiles: { full_name: string | null } | null
  trainers:  { full_name: string } | null
}
type ReportPayment = {
  id: string
  amount: number
  description: string | null
  status: string
  payment_method: string
  created_at: string
  profiles: { full_name: string | null } | null
}
type ReportCheckin = {
  id: string
  type: string
  checked_in_at: string
  profiles: { full_name: string | null } | null
}

function ReportsTab({
  members,
  packages,
  trainers,
  stats,
}: {
  members:  { id: string; full_name: string | null; phone: string | null; role: string; created_at: string }[]
  packages: { id: string; name: string; description: string | null; price: number; session_count: number; validity_days: number; is_active: boolean }[]
  trainers: { id: string; full_name: string; specialty: string | null; experience_years: number; is_active: boolean }[]
  stats: { totalMembers: number; totalTrainers: number; totalBookings: number; totalPackages: number; activePackages: number }
}) {
  const [bookings,  setBookings]  = useState<ReportBooking[]>([])
  const [payments,  setPayments]  = useState<ReportPayment[]>([])
  const [checkins,  setCheckins]  = useState<ReportCheckin[]>([])
  const [totalPaid, setTotalPaid] = useState(0)
  const [loading,   setLoading]   = useState(true)
  const [printing,  setPrinting]  = useState(false)
  const [docId]  = useState(() => {
    const n   = new Date()
    const pad = (x: number) => String(x).padStart(2, '0')
    return `ADM-${n.getFullYear()}${pad(n.getMonth()+1)}${pad(n.getDate())}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
  })

  // ดึงข้อมูลรายงานทั้ง 3 ชุด (การจอง, การชำระเงิน, check-in) พร้อมกัน
  useEffect(() => {
    const fetch = async () => {
      const [{ data: b }, { data: p }, { data: c }] = await Promise.all([
        supabase.from('bookings').select('id,scheduled_at,status,profiles(full_name),trainers(full_name)')
          .order('scheduled_at', { ascending: false }),
        supabase.from('payments').select('id,amount,description,status,payment_method,created_at,profiles(full_name)')
          .order('created_at', { ascending: false }),
        supabase.from('checkins').select('id,type,checked_in_at,profiles(full_name)')
          .order('checked_in_at', { ascending: false }),
      ])
      if (b) setBookings(b.map(x => ({
        ...x,
        profiles: Array.isArray(x.profiles) ? x.profiles[0] : x.profiles,
        trainers: Array.isArray(x.trainers) ? x.trainers[0] : x.trainers,
      })) as ReportBooking[])
      if (p) {
        const mapped = p.map(x => ({
          ...x,
          profiles: Array.isArray(x.profiles) ? x.profiles[0] : x.profiles,
        })) as ReportPayment[]
        setPayments(mapped)
        setTotalPaid(mapped.filter(x => x.status === 'paid').reduce((s, x) => s + x.amount, 0))
      }
      if (c) setCheckins(c.map(x => ({
        ...x,
        profiles: Array.isArray(x.profiles) ? x.profiles[0] : x.profiles,
      })) as ReportCheckin[])
      setLoading(false)
    }
    fetch()
  }, [])

  useEffect(() => {
    const style = document.createElement('style')
    style.id = 'admin-print-style'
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
          content: "FitPro Admin Report — เอกสารลับ";
          font-family: 'Segoe UI', Arial, sans-serif;
          font-size: 7pt;
          color: #9ca3af;
        }
      }

      @media print {
        aside, header, .admin-no-print { display: none !important; }
        main { padding: 0 !important; }
        body {
          background: white !important;
          font-size: 8pt !important;
          font-family: 'Segoe UI', Arial, sans-serif !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          width: 210mm !important;
        }

        .admin-report-doc {
          border-radius: 0 !important;
          border: none !important;
          box-shadow: none !important;
        }

        .admin-report-header {
          background: #1e3a5f !important;
          color: white !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }

        .admin-header-top { padding: 10px 20px 8px !important; }
        .admin-header-bottom { padding: 6px 20px 8px !important; }

        .admin-report-header h2 { font-size: 11pt !important; font-weight: 800 !important; color: white !important; }
        .admin-report-header p  { font-size: 7pt !important; color: #93c5fd !important; }
        .admin-doc-meta { text-align: right !important; font-size: 7pt !important; color: #bfdbfe !important; line-height: 1.7 !important; }
        .admin-doc-meta strong { color: white !important; }

        .admin-member-bar {
          background: #f0f4ff !important;
          border-bottom: 2px solid #1e3a5f !important;
          page-break-inside: avoid !important;
          padding: 5px 20px !important;
          font-size: 7pt !important;
        }

        .admin-content-body { padding: 12px !important; }

        .admin-stats-grid {
          grid-template-columns: repeat(4, 1fr) !important;
          gap: 5px !important;
          padding: 6px !important;
        }

        .admin-stats-grid > div { padding: 8px !important; }

        .admin-print-section {
          margin-bottom: 8px !important;
        }

        .admin-section-bar {
          background: #1e3a5f !important;
          color: white !important;
          padding: 3px 10px !important;
          font-size: 8pt !important;
          font-weight: 700 !important;
          page-break-after: avoid !important;
          break-after: avoid !important;
        }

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
          color: #374151 !important;
          border-bottom: 1px solid #e5e7eb !important;
          vertical-align: top !important;
        }

        table tbody tr:nth-child(even) td { background-color: #f8fafc !important; }
        table tbody tr:last-child td { border-bottom: none !important; }

        .admin-tfoot td {
          padding: 5px 8px !important;
          font-weight: 700 !important;
          background-color: #e8f0fe !important;
          border-top: 2px solid #1e3a5f !important;
        }

        .admin-sig-block {
          border: 1px solid #d1d5db !important;
          margin-top: 14px !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }

        .admin-sig-title {
          background: #1e3a5f !important;
          color: white !important;
          padding: 4px 10px !important;
          font-size: 8pt !important;
          font-weight: 700 !important;
        }

        .admin-sig-row {
          display: grid !important;
          grid-template-columns: 1fr 1fr 1fr !important;
        }

        .admin-sig-col {
          padding: 12px 16px 10px !important;
          text-align: center !important;
          border-right: 1px solid #e5e7eb !important;
        }
        .admin-sig-col:last-child { border-right: none !important; }

        .admin-sig-line {
          border-top: 1px solid #374151 !important;
          width: 70% !important;
          margin: 22px auto 5px !important;
        }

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
    return () => { document.getElementById('admin-print-style')?.remove() }
  }, [])

  // เปิด print dialog — setTimeout 100ms ให้ React render ก่อนค่อยพิมพ์
  const handlePrint = () => {
    setPrinting(true)
    setTimeout(() => { window.print(); setPrinting(false) }, 100)
  }

  const fmt = (str: string) =>
    new Date(str).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })
  const fmtShort = (str: string) =>
    new Date(str).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })

  const statusLabel: Record<string, string> = { pending: 'รอ', confirmed: 'ยืนยัน', completed: 'เสร็จ', cancelled: 'ยกเลิก' }
  const statusColor: Record<string, string> = {
    pending: 'bg-gray-100 text-gray-500', confirmed: 'bg-green-100 text-green-600',
    completed: 'bg-blue-100 text-blue-600', cancelled: 'bg-red-100 text-red-500',
  }

  const now         = new Date()
  const today       = now.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })
  const generatedAt = now.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })

  const roleCount    = (r: string) => members.filter(m => m.role === r).length
  const memberCount  = roleCount('member')
  const trainerCount = roleCount('trainer')
  const adminCount   = roleCount('admin')

  return (
    <div className="max-w-4xl mx-auto">
      {/* Export button — screen only */}
      <div className="flex items-center justify-between mb-5 admin-no-print">
        <p className="text-sm text-gray-500 dark:text-gray-400">ดูตัวอย่างรายงานและกด Export PDF เพื่อบันทึก</p>
        <button
          onClick={handlePrint}
          disabled={printing || loading}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition active:scale-95 shadow-sm
            ${printing || loading ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-red-500 hover:bg-red-600 text-white'}`}
        >
          <Download size={15} />
          {printing ? 'กำลังเตรียม...' : 'Export PDF'}
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="flex items-center gap-2 text-gray-400">
            <div className="w-4 h-4 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin" />
            กำลังโหลดข้อมูล...
          </div>
        </div>
      ) : (
        <div className="admin-report-doc bg-white dark:bg-gray-900 rounded-2xl overflow-hidden border border-gray-100 dark:border-gray-800 shadow-sm">

          {/* ── Document Header ── */}
          <div className="admin-report-header bg-[#1e3a5f]">
            <div className="admin-header-top flex justify-between items-start px-8 pt-7 pb-5 border-b border-white/20">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                  <Dumbbell size={20} className="text-white" />
                </div>
                <div>
                  <div className="text-[10px] text-blue-300 font-semibold tracking-widest uppercase mb-1">Fitness Management System</div>
                  <div className="text-xl font-extrabold text-white">FitPro</div>
                  <div className="text-blue-300 text-xs mt-0.5">ระบบจัดการฟิตเนส · 123 ถ.ฟิตเนส กรุงเทพฯ 10110 · Tel. 02-000-0000</div>
                </div>
              </div>
              <div className="admin-doc-meta text-right">
                <div className="text-[10px] text-blue-300 uppercase tracking-wider mb-1">เอกสารรายงานผู้ดูแลระบบ</div>
                <div className="text-white font-bold text-sm">{docId}</div>
                <div className="text-blue-200 text-xs mt-1">ออกรายงาน: {generatedAt}</div>
                <div className="text-blue-200 text-xs">ระบบ: FitPro CRM v2.0</div>
              </div>
            </div>
            <div className="admin-header-bottom px-8 py-5">
              <h2 className="text-xl font-extrabold text-white">รายงานสรุประบบ Admin</h2>
              <p className="text-blue-300 text-xs mt-1">System Administration Report · วันที่ออกรายงาน: {today}</p>
            </div>
          </div>

          {/* ── System Stats Bar ── */}
          <div className="admin-member-bar flex flex-wrap gap-6 px-8 py-3 bg-blue-50 dark:bg-gray-800 border-b-2 border-[#1e3a5f] dark:border-blue-700 text-sm">
            <div><span className="text-gray-400 text-xs">สมาชิก: </span><span className="font-semibold text-gray-800 dark:text-white">{memberCount} คน</span></div>
            <div><span className="text-gray-400 text-xs">เทรนเนอร์: </span><span className="font-semibold text-gray-800 dark:text-white">{trainerCount} คน</span></div>
            <div><span className="text-gray-400 text-xs">Admin: </span><span className="font-semibold text-gray-800 dark:text-white">{adminCount} คน</span></div>
            <div><span className="text-gray-400 text-xs">การจองทั้งหมด: </span><span className="font-semibold text-gray-800 dark:text-white">{stats.totalBookings} รายการ</span></div>
            <div><span className="text-gray-400 text-xs">แพ็กเกจ Active: </span><span className="font-semibold text-gray-800 dark:text-white">{stats.activePackages} แพ็ก</span></div>
            <div className="ml-auto"><span className="text-gray-400 text-xs">รหัสเอกสาร: </span><span className="font-semibold text-gray-700 dark:text-gray-300 font-mono text-xs">{docId}</span></div>
          </div>

          <div className="p-8 admin-content-body">

            {/* ── สรุปตัวเลขระบบ ── */}
            <div className="admin-print-section mb-8">
              <div className="admin-section-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
                <span>สรุปตัวเลขระบบ</span>
                <span className="text-blue-300 text-xs font-normal">System Overview</span>
              </div>
              <div className="admin-stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 border border-t-0 border-gray-100 dark:border-gray-700 p-3">
                {[
                  { label: 'สมาชิก (Member)',  value: stats.totalMembers,   unit: 'คน',     color: 'text-blue-600 dark:text-blue-400' },
                  { label: 'เทรนเนอร์',        value: stats.totalTrainers,  unit: 'คน',     color: 'text-purple-600 dark:text-purple-400' },
                  { label: 'การจองทั้งหมด',   value: stats.totalBookings,  unit: 'รายการ', color: 'text-green-600 dark:text-green-400' },
                  { label: 'แพ็กเกจ Active',   value: stats.activePackages, unit: 'แพ็ก',  color: 'text-amber-600 dark:text-amber-400' },
                ].map(({ label, value, unit, color }) => (
                  <div key={label} className="rounded-xl border border-gray-100 dark:border-gray-700 p-4 text-center">
                    <p className={`text-2xl font-bold ${color}`}>{value}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{unit}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* ── รายชื่อ User Accounts ── */}
            <div className="admin-print-section mb-8">
              <div className="admin-section-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
                <span className="flex items-center gap-2"><Users size={13} /> รายชื่อ User Accounts</span>
                <span className="text-blue-300 text-xs font-normal">Member {memberCount} · Trainer {trainerCount} · Admin {adminCount}</span>
              </div>
              <div className="overflow-hidden border border-t-0 border-gray-100 dark:border-gray-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800">
                      <th className="text-center px-3 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 w-10">#</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ชื่อ-นามสกุล</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">เบอร์โทร</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">Role</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">วันที่สมัคร</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                    {members.map((m, i) => {
                      const roleCls = m.role === 'admin' ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' : m.role === 'trainer' ? 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400' : 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400'
                      return (
                        <tr key={m.id} className={i % 2 === 1 ? 'bg-gray-50/50 dark:bg-gray-800/30' : ''}>
                          <td className="px-3 py-3 text-center text-gray-400 text-xs">{i + 1}</td>
                          <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">{m.full_name ?? <span className="italic text-gray-400 font-normal">ไม่ระบุชื่อ</span>}</td>
                          <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{m.phone ?? '—'}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${roleCls}`}>{m.role}</span>
                          </td>
                          <td className="px-4 py-3 text-right text-gray-400 text-xs whitespace-nowrap">{m.created_at ? fmt(m.created_at) : '—'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="admin-tfoot border-t-2 border-[#1e3a5f] bg-blue-50 dark:bg-gray-800">
                      <td colSpan={4} className="px-4 py-3 text-sm font-semibold text-gray-600 dark:text-gray-300">รวมผู้ใช้ทั้งหมด</td>
                      <td className="px-4 py-3 text-right font-bold text-[#1e3a5f] dark:text-blue-400">{members.length} บัญชี</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* ── รายชื่อเทรนเนอร์ ── */}
            <div className="admin-print-section mb-8">
              <div className="admin-section-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
                <span className="flex items-center gap-2"><Dumbbell size={13} /> รายชื่อเทรนเนอร์</span>
                <span className="text-blue-300 text-xs font-normal">{trainers.length} คน</span>
              </div>
              {trainers.length === 0 ? (
                <div className="border border-t-0 border-gray-200 dark:border-gray-700 p-5 text-center text-sm text-gray-400">ยังไม่มีข้อมูลเทรนเนอร์</div>
              ) : (
                <div className="overflow-hidden border border-t-0 border-gray-100 dark:border-gray-700">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-800">
                        <th className="text-center px-3 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 w-10">#</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ชื่อ-นามสกุล</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ความเชี่ยวชาญ</th>
                        <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ประสบการณ์</th>
                        <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">สถานะ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                      {trainers.map((t, i) => (
                        <tr key={t.id} className={i % 2 === 1 ? 'bg-gray-50/50 dark:bg-gray-800/30' : ''}>
                          <td className="px-3 py-3 text-center text-gray-400 text-xs">{i + 1}</td>
                          <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">{t.full_name}</td>
                          <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{t.specialty ?? '—'}</td>
                          <td className="px-4 py-3 text-center text-gray-500 dark:text-gray-400">{t.experience_years} ปี</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${t.is_active ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                              {t.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="admin-tfoot border-t-2 border-[#1e3a5f] bg-blue-50 dark:bg-gray-800">
                        <td colSpan={4} className="px-4 py-3 text-sm font-semibold text-gray-600 dark:text-gray-300">รวมเทรนเนอร์ทั้งหมด</td>
                        <td className="px-4 py-3 text-right font-bold text-[#1e3a5f] dark:text-blue-400">{trainers.length} คน</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* ── แพ็กเกจทั้งหมด ── */}
            <div className="admin-print-section mb-8">
              <div className="admin-section-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
                <span className="flex items-center gap-2"><Package size={13} /> แพ็กเกจทั้งหมด</span>
                <span className="text-blue-300 text-xs font-normal">{packages.length} รายการ · Active {packages.filter(p => p.is_active).length}</span>
              </div>
              {packages.length === 0 ? (
                <div className="border border-t-0 border-gray-200 dark:border-gray-700 p-5 text-center text-sm text-gray-400">ยังไม่มีข้อมูลแพ็กเกจ</div>
              ) : (
                <div className="overflow-hidden border border-t-0 border-gray-100 dark:border-gray-700">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-800">
                        <th className="text-center px-3 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 w-10">#</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ชื่อแพ็กเกจ</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ราคา (฿)</th>
                        <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">เซสชัน</th>
                        <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">อายุ (วัน)</th>
                        <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">สถานะ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                      {packages.map((p, i) => (
                        <tr key={p.id} className={i % 2 === 1 ? 'bg-gray-50/50 dark:bg-gray-800/30' : ''}>
                          <td className="px-3 py-3 text-center text-gray-400 text-xs">{i + 1}</td>
                          <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">
                            {p.name}
                            {p.description && <span className="block text-[11px] text-gray-400 font-normal">{p.description}</span>}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-gray-800 dark:text-white">{p.price.toLocaleString()}</td>
                          <td className="px-4 py-3 text-center text-gray-500 dark:text-gray-400">{p.session_count}</td>
                          <td className="px-4 py-3 text-center text-gray-500 dark:text-gray-400">{p.validity_days}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${p.is_active ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                              {p.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="admin-tfoot border-t-2 border-[#1e3a5f] bg-blue-50 dark:bg-gray-800">
                        <td colSpan={5} className="px-4 py-3 text-sm font-semibold text-gray-600 dark:text-gray-300">รวมแพ็กเกจทั้งหมด</td>
                        <td className="px-4 py-3 text-right font-bold text-[#1e3a5f] dark:text-blue-400">{packages.length} รายการ</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* ── การจองทั้งหมด ── */}
            <div className="admin-print-section mb-8">
              <div className="admin-section-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
                <span className="flex items-center gap-2"><CalendarDays size={13} /> การจองทั้งหมด</span>
                <span className="text-blue-300 text-xs font-normal">{bookings.length} รายการ</span>
              </div>
              {bookings.length === 0 ? (
                <div className="border border-t-0 border-gray-200 dark:border-gray-700 p-5 text-center text-sm text-gray-400">ยังไม่มีข้อมูลการจอง</div>
              ) : (
                <div className="overflow-hidden border border-t-0 border-gray-100 dark:border-gray-700">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-800">
                        <th className="text-center px-3 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 w-10">#</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">สมาชิก</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">เทรนเนอร์</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">วันที่นัด</th>
                        <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">สถานะ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                      {bookings.map((b, i) => (
                        <tr key={b.id} className={i % 2 === 1 ? 'bg-gray-50/50 dark:bg-gray-800/30' : ''}>
                          <td className="px-3 py-3 text-center text-gray-400 text-xs">{i + 1}</td>
                          <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">{b.profiles?.full_name ?? '—'}</td>
                          <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{b.trainers?.full_name ?? '—'}</td>
                          <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">{b.scheduled_at ? fmt(b.scheduled_at) : '—'}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${statusColor[b.status] ?? 'bg-gray-100 text-gray-500'}`}>
                              {statusLabel[b.status] ?? b.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ── การชำระเงินทั้งหมด ── */}
            <div className="admin-print-section mb-8">
              <div className="admin-section-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
                <span className="flex items-center gap-2"><CreditCard size={13} /> การชำระเงินทั้งหมด</span>
                <span className="text-blue-300 text-xs font-normal">ยอดรวม ฿{totalPaid.toLocaleString()}</span>
              </div>
              {payments.length === 0 ? (
                <div className="border border-t-0 border-gray-200 dark:border-gray-700 p-5 text-center text-sm text-gray-400">ยังไม่มีข้อมูลการชำระเงิน</div>
              ) : (
                <div className="overflow-hidden border border-t-0 border-gray-100 dark:border-gray-700">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-800">
                        <th className="text-center px-3 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 w-10">#</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">สมาชิก</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">รายการ</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">วันที่</th>
                        <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">สถานะ</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">จำนวนเงิน (฿)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                      {payments.map((p, i) => (
                        <tr key={p.id} className={i % 2 === 1 ? 'bg-gray-50/50 dark:bg-gray-800/30' : ''}>
                          <td className="px-3 py-3 text-center text-gray-400 text-xs">{i + 1}</td>
                          <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">{p.profiles?.full_name ?? '—'}</td>
                          <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{p.description ?? '—'}</td>
                          <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">{fmtShort(p.created_at)}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold
                              ${p.status === 'paid' ? 'bg-green-100 text-green-600' : p.status === 'pending' ? 'bg-yellow-100 text-yellow-600' : 'bg-red-100 text-red-500'}`}>
                              {p.status === 'paid' ? 'ชำระแล้ว' : p.status === 'pending' ? 'รอชำระ' : 'ยกเลิก'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-gray-800 dark:text-white">{p.amount.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="admin-tfoot border-t-2 border-[#1e3a5f] bg-blue-50 dark:bg-gray-800">
                        <td colSpan={5} className="px-4 py-3 text-sm font-semibold text-gray-600 dark:text-gray-300">ยอดรวมที่ชำระแล้ว</td>
                        <td className="px-4 py-3 text-right text-base font-bold text-[#1e3a5f] dark:text-blue-400">{totalPaid.toLocaleString()}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* ── Check-in ทั้งหมด ── */}
            <div className="admin-print-section mb-8">
              <div className="admin-section-bar flex justify-between items-center bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
                <span className="flex items-center gap-2"><MapPin size={13} /> Check-in ทั้งหมด</span>
                <span className="text-blue-300 text-xs font-normal">{checkins.length} รายการ</span>
              </div>
              {checkins.length === 0 ? (
                <div className="border border-t-0 border-gray-200 dark:border-gray-700 p-5 text-center text-sm text-gray-400">ยังไม่มีข้อมูล Check-in</div>
              ) : (
                <div className="overflow-hidden border border-t-0 border-gray-100 dark:border-gray-700">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-800">
                        <th className="text-center px-3 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 w-10">#</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">สมาชิก</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">วันที่ · เวลา</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400">ประเภท</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                      {checkins.map((c, i) => (
                        <tr key={c.id} className={i % 2 === 1 ? 'bg-gray-50/50 dark:bg-gray-800/30' : ''}>
                          <td className="px-3 py-2.5 text-center text-gray-400 text-xs">{i + 1}</td>
                          <td className="px-4 py-2.5 font-medium text-gray-800 dark:text-white">{c.profiles?.full_name ?? '—'}</td>
                          <td className="px-4 py-2.5 text-gray-400 text-xs whitespace-nowrap">
                            {new Date(c.checked_in_at).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="px-4 py-2.5">
                            <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${c.type === 'gym' ? 'bg-blue-100 text-blue-600' : 'bg-purple-100 text-purple-600'}`}>
                              {c.type === 'gym' ? 'ฟิตเนส' : 'คลาส'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="admin-tfoot border-t-2 border-[#1e3a5f] bg-blue-50 dark:bg-gray-800">
                        <td colSpan={3} className="px-4 py-3 text-sm font-semibold text-gray-600 dark:text-gray-300">รวม Check-in ทั้งหมด</td>
                        <td className="px-4 py-3 text-right font-bold text-[#1e3a5f] dark:text-blue-400">{checkins.length} ครั้ง</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* ── Signature Block ── */}
            <div className="admin-sig-block mt-8 border border-gray-200 dark:border-gray-700 overflow-hidden rounded-xl">
              <div className="admin-sig-title bg-[#1e3a5f] text-white px-4 py-2 text-sm font-bold">
                ลายมือชื่อผู้รับรอง / Authorized Signatures
              </div>
              <div className="admin-sig-row grid grid-cols-3">
                {[
                  { label: 'ผู้จัดทำรายงาน', sub: '( Report Prepared By )' },
                  { label: 'ผู้ตรวจสอบ',     sub: '( Reviewed By )' },
                  { label: 'ผู้อนุมัติ',      sub: '( Authorized By )' },
                ].map(({ label, sub }) => (
                  <div key={label} className="admin-sig-col p-8 text-center border-r border-gray-200 dark:border-gray-700 last:border-r-0">
                    <div className="admin-sig-line border-t border-gray-500 dark:border-gray-400 w-3/4 mx-auto mt-14 mb-3" />
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">{label}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{sub}</p>
                    <p className="text-xs text-gray-400 mt-4">วันที่ _____ / _____ / _____</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Screen-only footer */}
            <div className="admin-no-print mt-8 pt-5 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between text-xs text-gray-400">
              <span className="flex items-center gap-1.5"><Dumbbell size={11} /> FitPro Admin Report — เอกสารลับ</span>
              <span className="flex items-center gap-1.5"><TrendingUp size={11} />{generatedAt} · {docId}</span>
            </div>

          </div>
        </div>
      )}
    </div>
  )
}

// ===== Sub-component: MonthlyRevenueChart — กราฟแท่งรายได้รายเดือน (6 เดือน) =====
type MonthlyRevenue = { month: string; label: string; revenue: number }

function MonthlyRevenueChart({ data }: { data: MonthlyRevenue[] }) {
  const maxRevenue = Math.max(...data.map(d => d.revenue), 1)
  const totalRevenue = data.reduce((sum, d) => sum + d.revenue, 0)
  const avgRevenue = Math.round(totalRevenue / (data.filter(d => d.revenue > 0).length || 1))

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-gray-100 dark:border-gray-700 col-span-2">
      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h3 className="font-medium text-gray-800 dark:text-white">รายได้รายเดือน</h3>
          <p className="text-xs text-gray-400 mt-0.5">6 เดือนล่าสุด (เฉพาะ payments ที่ชำระแล้ว)</p>
        </div>
        <div className="flex gap-4 text-right">
          <div>
            <p className="text-xs text-gray-400">รวม 6 เดือน</p>
            <p className="text-base font-bold text-emerald-500">฿{totalRevenue.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400">เฉลี่ย/เดือน</p>
            <p className="text-base font-bold text-blue-500">฿{avgRevenue.toLocaleString()}</p>
          </div>
        </div>
      </div>

      {/* Bars */}
      <div className="flex items-end gap-3" style={{ height: 160 }}>
        {data.map(d => {
          const pct    = maxRevenue > 0 ? (d.revenue / maxRevenue) * 100 : 0
          const isMax  = d.revenue > 0 && d.revenue === Math.max(...data.map(x => x.revenue))
          const barH   = Math.max(pct, d.revenue > 0 ? 3 : 0)
          return (
            <div key={d.month} className="flex-1 flex flex-col items-center justify-end gap-1" style={{ height: '100%' }}>
              {/* Amount above bar */}
              <p className={`text-[9px] font-medium leading-none mb-1 ${d.revenue > 0 ? (isMax ? 'text-emerald-500' : 'text-gray-400') : 'text-transparent'}`}>
                {d.revenue >= 1000 ? `${(d.revenue / 1000).toFixed(1)}k` : d.revenue > 0 ? d.revenue : '0'}
              </p>
              {/* Bar */}
              <div
                className={`w-full rounded-t-lg transition-all duration-700 ${
                  isMax
                    ? 'bg-gradient-to-t from-emerald-600 to-emerald-400'
                    : d.revenue > 0
                      ? 'bg-emerald-200 dark:bg-emerald-800/60'
                      : 'bg-gray-100 dark:bg-gray-700/40'
                }`}
                style={{ height: `${barH}%` }}
              />
            </div>
          )
        })}
      </div>

      {/* Month labels */}
      <div className="flex gap-3 mt-2">
        {data.map(d => (
          <div key={d.month} className="flex-1 text-center">
            <p className="text-[10px] text-gray-400">{d.label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// ===== Type Definitions (นิยามโครงสร้างข้อมูลหลัก) =====

type Member = {
  id: string
  full_name: string | null
  phone: string | null
  weight_kg: number | null
  role: string
  created_at: string
}

type Package = {
  id: string
  name: string
  description: string | null
  price: number
  session_count: number
  validity_days: number
  is_active: boolean
}

type Trainer = {
  id: string
  user_id: string
  full_name: string
  specialty: string | null
  bio: string | null
  experience_years: number
  is_active: boolean
}

type MemberDetail = {
  bookings: {
    id: string
    scheduled_at: string | null
    status: string
    trainers?: { full_name: string } | null
  }[]
  packages: {
    id: string
    sessions_remaining: number
    expires_at: string
    packages?: { name: string } | null
  }[]
  workoutLogs: {
    id: string
    title: string | null
    logged_at: string
    trainer_id: string | null
    exercise_count: number
  }[]
}

type ProgramEx = { exercise_name: string; sets: string; reps: string; weight_kg: string }

const SESSION_TYPES_ADMIN = ['วันดันหน้าอก', 'วันดึงหลัง', 'วันขา', 'แกนกลางลำตัว', 'คาร์ดิโอ', 'ยืดเหยียด']
const blankPEx = (): ProgramEx => ({ exercise_name: '', sets: '3', reps: '10', weight_kg: '' })

const statusLabel: Record<string, string> = {
  pending:   'รอยืนยัน',
  confirmed: 'ยืนยันแล้ว',
  completed: 'เสร็จแล้ว',
  cancelled: 'ยกเลิก',
}

const statusColor: Record<string, string> = {
  pending:   'bg-gray-100 text-gray-500',
  confirmed: 'bg-green-100 text-green-600',
  completed: 'bg-blue-100 text-blue-600',
  cancelled: 'bg-red-100 text-red-500',
}

// ===== หน้าหลัก Admin Dashboard =====
export default function AdminDashboard() {
  // tab ที่กำลังแสดงอยู่ — overview / members / packages / trainers / reports
  const [tab, setTab]           = useState<'overview' | 'members' | 'packages' | 'trainers' | 'reports'>('overview')
  const [members, setMembers]   = useState<Member[]>([])
  const [packages, setPackages] = useState<Package[]>([])
  const [trainers, setTrainers] = useState<Trainer[]>([])
  const [loading, setLoading]   = useState(true)
  const [isAdmin, setIsAdmin]   = useState(false)
  const [currentUserId, setCurrentUserId] = useState<string>('')

  const [stats, setStats] = useState({
    totalMembers:   0,
    totalTrainers:  0,
    totalBookings:  0,
    totalPackages:  0,
    activePackages: 0,
  })
  const [monthlyRevenue, setMonthlyRevenue] = useState<MonthlyRevenue[]>([])

  const [selectedMember, setSelectedMember] = useState<Member | null>(null)
  const [memberDetail, setMemberDetail]     = useState<MemberDetail | null>(null)
  const [detailLoading, setDetailLoading]   = useState(false)

  // state สำหรับ form กำหนดโปรแกรมออกกำลังกายให้สมาชิก
  const [showProgramForm, setShowProgramForm] = useState(false)
  const [programTitle, setProgramTitle] = useState('')
  const [programNote, setProgramNote] = useState('')
  const [programTrainerId, setProgramTrainerId] = useState('')
  const [programExercises, setProgramExercises] = useState<ProgramEx[]>([blankPEx()])
  const [savingProgram, setSavingProgram] = useState(false)

  // state สำหรับ form เพิ่ม/แก้ไขแพ็กเกจ
  const [showPkgForm, setShowPkgForm] = useState(false)
  const [editingPkg, setEditingPkg]   = useState<Package | null>(null)
  const [pkgForm, setPkgForm] = useState({
    name: '', description: '', price: '', session_count: '', validity_days: ''
  })
  const [saving, setSaving] = useState(false)

  // state สำหรับ form เพิ่ม/แก้ไขเทรนเนอร์
  const [showTrainerForm, setShowTrainerForm] = useState(false)
  const [editingTrainer, setEditingTrainer]   = useState<Trainer | null>(null)
  const [trainerForm, setTrainerForm] = useState({
    full_name: '', specialty: '', bio: '', experience_years: ''
  })
  const [savingTrainer, setSavingTrainer] = useState(false)
  const [trainerError, setTrainerError]   = useState<string | null>(null)
  const [roleFilter, setRoleFilter] = useState<'all' | 'member' | 'trainer' | 'admin'>('all')

  type BookingToast = {
    id: string
    memberName: string
    trainerName: string
    scheduledAt: string | null
    createdAt: number
  }
  const [bookingToasts, setBookingToasts] = useState<BookingToast[]>([])

  // โหลดข้อมูลทั้งหมดเมื่อหน้าเปิด — ตรวจสิทธิ์ admin ก่อน จากนั้นดึงข้อมูลทุกตาราง
  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      setCurrentUserId(user.id)

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

      if (profile?.role !== 'admin') {
        setIsAdmin(false)
        setLoading(false)
        return
      }
      setIsAdmin(true)

      const [
        { data: membersData },
        { data: packagesData },
        { data: trainersData },
        { count: bookingCount },
        { count: activePkgCount },
        { data: paymentsData },
      ] = await Promise.all([
        supabase.from('profiles').select('*'),
        supabase.from('packages').select('*').order('price'),
        supabase.from('trainers').select('*').order('full_name'),
        supabase.from('bookings').select('*', { count: 'exact', head: true }),
        supabase.from('member_packages').select('*', { count: 'exact', head: true })
          .gte('expires_at', new Date().toISOString().split('T')[0])
          .gt('sessions_remaining', 0),
        supabase.from('payments').select('amount, created_at').eq('status', 'paid'),
      ])

      if (membersData) setMembers(membersData)
      if (packagesData) setPackages(packagesData)
      if (trainersData) setTrainers(trainersData)
      setStats({
        totalMembers:   membersData?.filter(m => m.role === 'member').length ?? 0,
        totalTrainers:  trainersData?.length ?? 0,
        totalBookings:  bookingCount ?? 0,
        totalPackages:  packagesData?.length ?? 0,
        activePackages: activePkgCount ?? 0,
      })

      // สร้างกราฟรายได้ 6 เดือนล่าสุด
      if (paymentsData) {
        const byMonth: Record<string, number> = {}
        paymentsData.forEach(p => {
          const d = new Date(p.created_at)
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
          byMonth[key] = (byMonth[key] ?? 0) + p.amount
        })
        const months: MonthlyRevenue[] = []
        for (let i = 5; i >= 0; i--) {
          const d = new Date()
          d.setDate(1)
          d.setMonth(d.getMonth() - i)
          const key   = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
          const label = d.toLocaleDateString('th-TH', { month: 'short', year: '2-digit' })
          months.push({ month: key, label, revenue: byMonth[key] ?? 0 })
        }
        setMonthlyRevenue(months)
      }

      setLoading(false)
    }
    init()
  }, [])

  // Realtime: ดักจับการจองใหม่จาก user
  useEffect(() => {
    if (!isAdmin) return
    const channel = supabase
      .channel('admin-new-bookings')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bookings' }, async (payload) => {
        const bookingId = (payload.new as { id: string }).id
        const { data } = await supabase
          .from('bookings')
          .select('id, scheduled_at, profiles(full_name), trainers(full_name)')
          .eq('id', bookingId)
          .single()
        if (!data) return
        const memberName  = (Array.isArray(data.profiles) ? data.profiles[0] : data.profiles)?.full_name ?? 'สมาชิก'
        const trainerName = (Array.isArray(data.trainers) ? data.trainers[0] : data.trainers)?.full_name ?? 'โค้ช'
        const toast: BookingToast = { id: bookingId, memberName, trainerName, scheduledAt: data.scheduled_at, createdAt: Date.now() }
        setBookingToasts(prev => [toast, ...prev.slice(0, 4)])
        setTimeout(() => setBookingToasts(prev => prev.filter(t => t.id !== bookingId)), 10000)
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [isAdmin])

  // เปิด modal ดูรายละเอียดสมาชิก — ดึงการจอง, แพ็กเกจ, และ workout logs พร้อมกัน
  const openMemberDetail = async (member: Member) => {
    setSelectedMember(member)
    setDetailLoading(true)
    setMemberDetail(null)

    const [{ data: bookings }, { data: pkgs }, { data: logs }] = await Promise.all([
      supabase.from('bookings')
        .select('id, scheduled_at, status, trainers(full_name)')
        .eq('user_id', member.id)
        .order('scheduled_at', { ascending: false })
        .limit(10),
      supabase.from('member_packages')
        .select('id, sessions_remaining, expires_at, packages(name)')
        .eq('user_id', member.id)
        .order('expires_at', { ascending: false }),
      supabase.from('workout_logs')
        .select('id, title, logged_at, trainer_id, workout_exercises(id)')
        .eq('user_id', member.id)
        .order('logged_at', { ascending: false })
        .limit(20),
    ])

    setMemberDetail({
      bookings: (bookings ?? []).map(b => ({
        id:           b.id,
        scheduled_at: b.scheduled_at,
        status:       b.status,
        trainers:     Array.isArray(b.trainers) ? b.trainers[0] : b.trainers,
      })),
      packages: (pkgs ?? []).map(p => ({
        id:                 p.id,
        sessions_remaining: p.sessions_remaining,
        expires_at:         p.expires_at,
        packages:           Array.isArray(p.packages) ? p.packages[0] : p.packages,
      })),
      workoutLogs: (logs ?? []).map(l => ({
        id:             l.id,
        title:          l.title,
        logged_at:      l.logged_at,
        trainer_id:     l.trainer_id,
        exercise_count: Array.isArray(l.workout_exercises) ? l.workout_exercises.length : 0,
      })),
    })
    setDetailLoading(false)
  }

  // บันทึกโปรแกรมออกกำลังกายให้สมาชิก — สร้าง workout_log แล้วเพิ่ม exercises
  const assignProgram = async () => {
    if (!selectedMember) return
    const validEx = programExercises.filter(e => e.exercise_name.trim())
    if (!programTitle || !validEx.length) return
    setSavingProgram(true)

    const { data: logData } = await supabase
      .from('workout_logs')
      .insert({
        user_id:    selectedMember.id,
        trainer_id: programTrainerId || null,
        title:      programTitle,
        notes:      programNote || null,
      })
      .select()
      .single()

    if (logData) {
      await supabase.from('workout_exercises').insert(
        validEx.map(e => ({
          workout_log_id: logData.id,
          exercise_name:  e.exercise_name.trim(),
          sets:           e.sets      ? parseInt(e.sets)        : null,
          reps:           e.reps      ? parseInt(e.reps)        : null,
          weight_kg:      e.weight_kg ? parseFloat(e.weight_kg) : null,
        }))
      )
      await openMemberDetail(selectedMember)
    }

    setShowProgramForm(false)
    setSavingProgram(false)
  }

  // เปลี่ยน role สมาชิก — ถามยืนยันก่อนทุกครั้ง เพราะ admin มีสิทธิ์สูงสุด
  const updateMemberRole = async (memberId: string, role: string) => {
    const member = members.find(m => m.id === memberId)
    const name = member?.full_name ?? 'สมาชิกนี้'
    const roleLabel: Record<string, string> = { admin: 'Admin', trainer: 'Trainer', member: 'Member' }
    if (!confirm(`เปลี่ยน Role ของ "${name}" เป็น ${roleLabel[role] ?? role}?\n\n${role === 'admin' ? '⚠️ Admin สามารถจัดการระบบและลบข้อมูลได้ทั้งหมด' : ''}`)) return
    await supabase.from('profiles').update({ role }).eq('id', memberId)
    setMembers(prev => prev.map(m => m.id === memberId ? { ...m, role } : m))
    if (selectedMember?.id === memberId) {
      setSelectedMember(prev => prev ? { ...prev, role } : null)
    }
  }

  // ✅ ลบสมาชิก
  const deleteMember = async (memberId: string) => {
    if (memberId === currentUserId) {
      alert('ไม่สามารถลบตัวเองได้ครับ')
      return
    }
    if (!confirm('ลบสมาชิกนี้? ข้อมูลจะหายถาวร')) return
    await supabase.from('profiles').delete().eq('id', memberId)
    setMembers(prev => prev.filter(m => m.id !== memberId))
    setStats(prev => ({ ...prev, totalMembers: prev.totalMembers - 1 }))
  }

  // เปิด form เพิ่มแพ็กเกจใหม่ — ล้างค่า form ก่อนแสดง
  const openAddPackage = () => {
    setEditingPkg(null)
    setPkgForm({ name: '', description: '', price: '', session_count: '', validity_days: '' })
    setShowPkgForm(true)
  }

  const openEditPackage = (pkg: Package) => {
    setEditingPkg(pkg)
    setPkgForm({
      name:          pkg.name,
      description:   pkg.description ?? '',
      price:         String(pkg.price),
      session_count: String(pkg.session_count),
      validity_days: String(pkg.validity_days),
    })
    setShowPkgForm(true)
  }

  // บันทึกแพ็กเกจ — ถ้า editingPkg มีค่าให้ update ถ้าไม่มีให้ insert ใหม่
  const savePackage = async () => {
    if (!pkgForm.name || !pkgForm.price || !pkgForm.session_count || !pkgForm.validity_days) return
    setSaving(true)
    const payload = {
      name:          pkgForm.name,
      description:   pkgForm.description || null,
      price:         parseFloat(pkgForm.price),
      session_count: parseInt(pkgForm.session_count),
      validity_days: parseInt(pkgForm.validity_days),
    }
    if (editingPkg) {
      await supabase.from('packages').update(payload).eq('id', editingPkg.id)
      setPackages(prev => prev.map(p => p.id === editingPkg.id ? { ...p, ...payload } : p))
    } else {
      const { data } = await supabase.from('packages').insert({ ...payload, is_active: true }).select().single()
      if (data) setPackages(prev => [...prev, data])
    }
    setShowPkgForm(false)
    setSaving(false)
  }

  const togglePackageActive = async (pkg: Package) => {
    await supabase.from('packages').update({ is_active: !pkg.is_active }).eq('id', pkg.id)
    setPackages(prev => prev.map(p => p.id === pkg.id ? { ...p, is_active: !p.is_active } : p))
  }

  const deletePackage = async (pkgId: string) => {
    if (!confirm('ลบแพ็กเกจนี้?')) return
    await supabase.from('packages').delete().eq('id', pkgId)
    setPackages(prev => prev.filter(p => p.id !== pkgId))
  }

  const openAddTrainer = () => {
    setEditingTrainer(null)
    setTrainerForm({ full_name: '', specialty: '', bio: '', experience_years: '' })
    setTrainerError(null)
    setShowTrainerForm(true)
  }

  const openEditTrainer = (trainer: Trainer) => {
    setEditingTrainer(trainer)
    setTrainerForm({
      full_name:        trainer.full_name,
      specialty:        trainer.specialty ?? '',
      bio:              trainer.bio ?? '',
      experience_years: String(trainer.experience_years),
    })
    setTrainerError(null)
    setShowTrainerForm(true)
  }

  // บันทึกเทรนเนอร์ — ถ้า editingTrainer มีค่าให้ update ถ้าไม่มีให้ insert ใหม่
  const saveTrainer = async () => {
    if (!trainerForm.full_name) return
    setSavingTrainer(true)
    setTrainerError(null)
    const payload = {
      full_name:        trainerForm.full_name,
      specialty:        trainerForm.specialty || null,
      bio:              trainerForm.bio || null,
      experience_years: parseInt(trainerForm.experience_years) || 0,
    }
    if (editingTrainer) {
      const { error } = await supabase.from('trainers').update(payload).eq('id', editingTrainer.id)
      if (error) {
        setTrainerError(error.message)
        setSavingTrainer(false)
        return
      }
      setTrainers(prev => prev.map(t => t.id === editingTrainer.id ? { ...t, ...payload } : t))
    } else {
      const { data, error } = await supabase.from('trainers')
        .insert({ ...payload, user_id: null, is_active: true })
        .select().single()
      if (error) {
        setTrainerError(error.message)
        setSavingTrainer(false)
        return
      }
      if (data) setTrainers(prev => [...prev, data])
    }
    setShowTrainerForm(false)
    setSavingTrainer(false)
  }

  const toggleTrainerActive = async (trainer: Trainer) => {
    await supabase.from('trainers').update({ is_active: !trainer.is_active }).eq('id', trainer.id)
    setTrainers(prev => prev.map(t => t.id === trainer.id ? { ...t, is_active: !t.is_active } : t))
  }

  const deleteTrainer = async (trainerId: string) => {
    if (!confirm('ลบเทรนเนอร์นี้?')) return
    await supabase.from('trainers').delete().eq('id', trainerId)
    setTrainers(prev => prev.filter(t => t.id !== trainerId))
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="flex items-center gap-2 text-gray-400">
        <div className="w-4 h-4 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin" />
        กำลังโหลด...
      </div>
    </div>
  )

  if (!isAdmin) return (
    <div className="flex items-center justify-center h-64">
      <div className="text-center">
        <Lock size={40} className="mx-auto mb-3 text-gray-300" />
        <p className="text-gray-500 dark:text-gray-400">คุณไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    </div>
  )

  return (
    <div className="max-w-6xl mx-auto">

      {/* ===== Booking Toast Notifications ===== */}
      <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
        {bookingToasts.map((toast, i) => (
          <div key={toast.id}
            style={{ animationDelay: `${i * 60}ms` }}
            className="pointer-events-auto w-80 bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 overflow-hidden animate-in slide-in-from-right-5 fade-in duration-300">
            {/* Progress bar */}
            <div className="h-1 bg-blue-500 animate-[shrink_10s_linear_forwards]" style={{ transformOrigin: 'left' }} />
            <div className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center flex-shrink-0">
                  <CalendarDays size={18} className="text-blue-600 dark:text-blue-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wide">การจองใหม่</p>
                  <p className="text-sm font-semibold text-gray-800 dark:text-white mt-0.5 truncate">
                    {toast.memberName}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    จอง {toast.trainerName}
                    {toast.scheduledAt && (
                      <> · {new Date(toast.scheduledAt).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} {new Date(toast.scheduledAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</>
                    )}
                  </p>
                </div>
                <button onClick={() => setBookingToasts(prev => prev.filter(t => t.id !== toast.id))}
                  className="w-6 h-6 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center text-gray-400 hover:text-gray-600 flex-shrink-0 transition">
                  <X size={12} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ===== Admin Banner ===== */}
      <div className="admin-no-print relative overflow-hidden bg-gradient-to-r from-red-600 via-red-700 to-rose-800 px-8 py-7 text-white mb-6">
        <div className="relative z-10 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center">
                <ShieldCheck size={15} className="text-white" />
              </div>
              <span className="text-xs font-bold tracking-widest uppercase text-red-200">Admin Panel</span>
            </div>
            <h1 className="text-2xl font-bold">Admin Dashboard</h1>
            <p className="text-red-200 text-sm mt-1">จัดการระบบและข้อมูลทั้งหมด</p>
          </div>
          <div className="hidden md:grid grid-cols-2 gap-3">
            {[
              { label: 'สมาชิก',    value: stats.totalMembers,  icon: <Users size={14} /> },
              { label: 'เทรนเนอร์', value: stats.totalTrainers, icon: <Dumbbell size={14} /> },
              { label: 'การจอง',   value: stats.totalBookings,  icon: <CalendarDays size={14} /> },
              { label: 'แพ็กเกจ',  value: stats.totalPackages,  icon: <Package size={14} /> },
            ].map(({ label, value, icon }) => (
              <div key={label} className="flex items-center gap-2 bg-white/15 rounded-xl px-3 py-2 min-w-[100px]">
                <span className="text-white/70">{icon}</span>
                <div>
                  <p className="text-lg font-bold leading-none">{value}</p>
                  <p className="text-red-200 text-[11px]">{label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute -left-4 -bottom-6 w-28 h-28 rounded-full bg-white/5 pointer-events-none" />
        <ShieldCheck size={110} className="absolute right-6 top-1/2 -translate-y-1/2 text-white/5 pointer-events-none" />
      </div>

      <div className="px-6 pb-6">

      {/* Tab buttons */}
      <div className="flex gap-1.5 mb-5 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl w-fit flex-wrap admin-no-print">
        {[
          { key: 'overview',  label: 'ภาพรวม' },
          { key: 'members',   label: `สมาชิก (${members.length})` },
          { key: 'trainers',  label: `เทรนเนอร์ (${trainers.length})` },
          { key: 'packages',  label: `แพ็กเกจ (${packages.length})` },
          { key: 'reports',   label: 'รายงาน PDF' },
        ].map(({ key, label }) => (
          <button key={key}
            onClick={() => setTab(key as typeof tab)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition
              ${tab === key
                ? 'bg-white dark:bg-gray-700 text-gray-800 dark:text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Revenue Chart — full width */}
          {monthlyRevenue.length > 0 && (
            <MonthlyRevenueChart data={monthlyRevenue} />
          )}

          <div className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-gray-100 dark:border-gray-700">
            <h3 className="font-medium text-gray-800 dark:text-white mb-1">User Accounts แบ่งตาม Role</h3>
            <p className="text-xs text-gray-400 dark:text-gray-500 mb-4">เฉพาะผู้ใช้ที่มีบัญชีในระบบ ({members.length} บัญชี)</p>
            {['member', 'trainer', 'admin'].map(role => {
              const count = members.filter(m => m.role === role).length
              const pct   = members.length ? Math.round((count / members.length) * 100) : 0
              const color = role === 'admin' ? 'bg-red-500' : role === 'trainer' ? 'bg-purple-500' : 'bg-blue-500'
              const label = role === 'member' ? 'Member' : role === 'trainer' ? 'Trainer' : 'Admin'
              return (
                <div key={role} className="mb-3">
                  <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
                    <span>{label}</span>
                    <span className="font-medium">{count} คน ({pct}%)</span>
                  </div>
                  <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2">
                    <div className={`h-2 rounded-full ${color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
            {trainers.length > members.filter(m => m.role === 'trainer').length && (
              <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-700 flex items-start gap-2">
                <span className="text-amber-500 text-xs mt-0.5">⚠</span>
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  เทรนเนอร์ทั้งหมดในระบบ <span className="font-semibold text-gray-600 dark:text-gray-300">{trainers.length} คน</span>
                  {' — '}มี <span className="font-semibold text-amber-500">{trainers.length - members.filter(m => m.role === 'trainer').length} คน</span> ที่ยังไม่มีบัญชี
                  จึงไม่ปรากฏใน role breakdown ด้านบน
                </p>
              </div>
            )}
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-gray-100 dark:border-gray-700">
            <h3 className="font-medium text-gray-800 dark:text-white mb-4">Quick Actions</h3>
            <div className="flex flex-col gap-3">
              <button onClick={() => { setTab('trainers'); openAddTrainer() }}
                className="flex items-center gap-3 p-3 bg-green-50 dark:bg-green-900 rounded-xl border border-green-200 dark:border-green-700 text-left hover:bg-green-100 transition">
                <Dumbbell size={20} className="text-green-600 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-green-800 dark:text-green-200">เพิ่มเทรนเนอร์</p>
                  <p className="text-xs text-green-500">เพิ่มเทรนเนอร์ใหม่เข้าระบบ</p>
                </div>
              </button>
              <button onClick={() => { setTab('packages'); openAddPackage() }}
                className="flex items-center gap-3 p-3 bg-purple-50 dark:bg-purple-900 rounded-xl border border-purple-200 dark:border-purple-700 text-left hover:bg-purple-100 transition">
                <Package size={20} className="text-purple-600 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-purple-800 dark:text-purple-200">เพิ่มแพ็กเกจใหม่</p>
                  <p className="text-xs text-purple-500">สร้าง package master data</p>
                </div>
              </button>
              <button onClick={() => setTab('members')}
                className="flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-900 rounded-xl border border-blue-200 dark:border-blue-700 text-left hover:bg-blue-100 transition">
                <Users size={20} className="text-blue-600 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-blue-800 dark:text-blue-200">จัดการสมาชิก</p>
                  <p className="text-xs text-blue-500">แก้ไข role และข้อมูลสมาชิก</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'members' && (
        <div>
          {/* Role filter buttons */}
          <div className="flex gap-2 mb-4 flex-wrap">
            {([
              { key: 'all',     label: 'ทั้งหมด',  activeClass: 'bg-gray-700 text-white' },
              { key: 'member',  label: 'Member',  activeClass: 'bg-blue-500 text-white' },
              { key: 'trainer', label: 'Trainer', activeClass: 'bg-purple-500 text-white' },
              { key: 'admin',   label: 'Admin',   activeClass: 'bg-red-500 text-white' },
            ] as const).map(({ key, label, activeClass }) => {
              const count = key === 'all' ? members.length : members.filter(m => m.role === key).length
              const active = roleFilter === key
              return (
                <button key={key} onClick={() => setRoleFilter(key)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition
                    ${active ? activeClass : 'bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-500'}`}>
                  {label}
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${active ? 'bg-white/25' : 'bg-gray-100 dark:bg-gray-700 text-gray-500'}`}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/60 border-b border-gray-100 dark:border-gray-600">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">สมาชิก</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">เบอร์โทร</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">น้ำหนัก</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Role</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">วันที่สมัคร</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                {members
                  .filter(m => roleFilter === 'all' || m.role === roleFilter)
                  .map(member => {
                    const avatarBg = member.role === 'admin'
                      ? 'bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400'
                      : member.role === 'trainer'
                      ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400'
                      : 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400'
                    const leftBorder = member.role === 'admin'
                      ? 'border-l-4 border-l-red-400'
                      : member.role === 'trainer'
                      ? 'border-l-4 border-l-purple-400'
                      : 'border-l-4 border-l-blue-400'
                    return (
                      <tr key={member.id} className={`hover:bg-gray-50 dark:hover:bg-gray-700/30 transition ${leftBorder}`}>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${avatarBg}`}>
                              {member.full_name?.charAt(0)?.toUpperCase() ?? '?'}
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-gray-900 dark:text-white leading-tight">
                                {member.full_name ?? <span className="italic text-gray-400 font-normal">ไม่ระบุชื่อ</span>}
                              </p>
                              <p className="text-[11px] text-gray-400 font-mono mt-0.5">{member.id.slice(0, 8)}…</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-sm text-gray-600 dark:text-gray-300">{member.phone ?? '—'}</td>
                        <td className="px-5 py-3.5 text-sm text-gray-600 dark:text-gray-300">
                          {member.weight_kg ? `${member.weight_kg} kg` : '—'}
                        </td>
                        <td className="px-5 py-3.5">
                          <select
                            value={member.role}
                            onChange={e => updateMemberRole(member.id, e.target.value)}
                            className={`text-xs px-2.5 py-1 rounded-full border-0 font-semibold cursor-pointer focus:outline-none focus:ring-2
                              ${member.role === 'admin'   ? 'bg-red-100 dark:bg-red-900/50 text-red-600 focus:ring-red-300'
                              : member.role === 'trainer' ? 'bg-purple-100 dark:bg-purple-900/50 text-purple-600 focus:ring-purple-300'
                              : 'bg-blue-100 dark:bg-blue-900/50 text-blue-600 focus:ring-blue-300'}`}
                          >
                            <option value="member">member</option>
                            <option value="trainer">trainer</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap">
                          {member.created_at
                            ? new Date(member.created_at).toLocaleDateString('th-TH', {
                                day: 'numeric', month: 'short', year: 'numeric'
                              })
                            : '—'}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex gap-2">
                            <button onClick={() => openMemberDetail(member)}
                              className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition font-medium">
                              ดูข้อมูล
                            </button>
                            {member.id !== currentUserId && (
                              <button onClick={() => deleteMember(member.id)}
                                className="text-xs px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-800 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/40 transition font-medium">
                                ลบ
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
            {members.filter(m => roleFilter === 'all' || m.role === roleFilter).length === 0 && (
              <div className="py-12 text-center text-gray-400">
                <Users size={32} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">ไม่มีสมาชิกใน role นี้</p>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'trainers' && (
        <div>
          <div className="flex justify-end mb-4">
            <button onClick={openAddTrainer}
              className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-xl text-sm font-medium transition active:scale-95">
              + เพิ่มเทรนเนอร์
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {trainers.length === 0 ? (
              <div className="col-span-3 text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 text-gray-400">
                <Dumbbell size={36} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">ยังไม่มีเทรนเนอร์ในระบบ</p>
              </div>
            ) : (
              trainers.map(trainer => (
                <div key={trainer.id}
                  className={`bg-white dark:bg-gray-800 rounded-xl p-5 border shadow-sm
                    ${trainer.is_active ? 'border-gray-100 dark:border-gray-700' : 'border-gray-200 dark:border-gray-600 opacity-60'}`}>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900 flex items-center justify-center text-purple-600 font-semibold text-base flex-shrink-0">
                        {trainer.full_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-800 dark:text-white text-sm">{trainer.full_name}</h3>
                        <p className="text-xs text-gray-400 mt-0.5">{trainer.specialty ?? 'General Training'}</p>
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${trainer.is_active ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                      {trainer.is_active ? 'active' : 'inactive'}
                    </span>
                  </div>
                  {trainer.bio && (
                    <p className="text-xs text-gray-400 mb-3 line-clamp-2">{trainer.bio}</p>
                  )}
                  <div className="flex items-center gap-1 mb-4">
                    <Star size={12} className="text-yellow-400" />
                    <p className="text-xs text-gray-500">ประสบการณ์ {trainer.experience_years} ปี</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => openEditTrainer(trainer)}
                      className="flex-1 py-1.5 text-xs rounded-lg border border-gray-200 dark:border-gray-600 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                      แก้ไข
                    </button>
                    <button onClick={() => toggleTrainerActive(trainer)}
                      className={`flex-1 py-1.5 text-xs rounded-lg transition
                        ${trainer.is_active
                          ? 'border border-yellow-300 text-yellow-600 hover:bg-yellow-50'
                          : 'border border-green-300 text-green-600 hover:bg-green-50'
                        }`}>
                      {trainer.is_active ? 'ปิดใช้' : 'เปิดใช้'}
                    </button>
                    <button onClick={() => deleteTrainer(trainer.id)}
                      className="px-3 py-1.5 text-xs rounded-lg border border-red-200 text-red-400 hover:bg-red-50 dark:hover:bg-red-900 transition">
                      ลบ
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'packages' && (
        <div>
          <div className="flex justify-end mb-4">
            <button onClick={openAddPackage}
              className="px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-xl text-sm font-medium transition active:scale-95">
              + เพิ่มแพ็กเกจ
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {packages.map(pkg => (
              <div key={pkg.id}
                className={`bg-white dark:bg-gray-800 rounded-xl p-5 border shadow-sm
                  ${pkg.is_active ? 'border-gray-100 dark:border-gray-700' : 'border-gray-200 dark:border-gray-600 opacity-60'}`}>
                <div className="flex items-start justify-between mb-3">
                  <h3 className="font-semibold text-gray-800 dark:text-white">{pkg.name}</h3>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${pkg.is_active ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                    {pkg.is_active ? 'active' : 'inactive'}
                  </span>
                </div>
                {pkg.description && <p className="text-xs text-gray-400 mb-3">{pkg.description}</p>}
                <div className="flex flex-col gap-1 mb-4 text-sm text-gray-600 dark:text-gray-300">
                  <span>฿{pkg.price.toLocaleString()}</span>
                  <span>{pkg.session_count} ครั้ง</span>
                  <span>ใช้ได้ {pkg.validity_days} วัน</span>
                  <span className="text-xs text-gray-400">{(pkg.price / pkg.session_count).toFixed(0)} บ./ครั้ง</span>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openEditPackage(pkg)}
                    className="flex-1 py-1.5 text-xs rounded-lg border border-gray-200 dark:border-gray-600 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                    แก้ไข
                  </button>
                  <button onClick={() => togglePackageActive(pkg)}
                    className={`flex-1 py-1.5 text-xs rounded-lg transition
                      ${pkg.is_active
                        ? 'border border-yellow-300 text-yellow-600 hover:bg-yellow-50 dark:hover:bg-yellow-900'
                        : 'border border-green-300 text-green-600 hover:bg-green-50 dark:hover:bg-green-900'
                      }`}>
                    {pkg.is_active ? 'ปิดใช้' : 'เปิดใช้'}
                  </button>
                  <button onClick={() => deletePackage(pkg.id)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-red-200 text-red-400 hover:bg-red-50 dark:hover:bg-red-900 transition">
                    ลบ
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <ReportsTab members={members} packages={packages} trainers={trainers} stats={stats} />
      )}

      {/* Modal Member Detail */}
      {selectedMember && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-lg shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-600 font-semibold">
                  {selectedMember.full_name?.charAt(0)?.toUpperCase() ?? 'U'}
                </div>
                <div>
                  <h3 className="font-semibold text-gray-800 dark:text-white">
                    {selectedMember.full_name ?? 'ไม่ระบุชื่อ'}
                  </h3>
                  <p className="text-xs text-gray-400">{selectedMember.phone ?? 'ไม่มีเบอร์'}</p>
                </div>
              </div>
              <button onClick={() => setSelectedMember(null)} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>
            <div className="grid grid-cols-3 gap-3 mb-5">
              {[
                { label: 'Role',      value: selectedMember.role },
                { label: 'น้ำหนัก',  value: selectedMember.weight_kg ? `${selectedMember.weight_kg} kg` : '-' },
                { label: 'สมัครเมื่อ', value: selectedMember.created_at
                    ? new Date(selectedMember.created_at).toLocaleDateString('th-TH', {
                        day: 'numeric', month: 'short', year: 'numeric'
                      })
                    : '-'
                },
              ].map(({ label, value }) => (
                <div key={label} className="bg-gray-50 dark:bg-gray-700 rounded-xl p-3 text-center">
                  <p className="text-xs text-gray-400 mb-1">{label}</p>
                  <p className="text-sm font-medium text-gray-800 dark:text-white">{value}</p>
                </div>
              ))}
            </div>
            {detailLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <div className="w-4 h-4 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin" />
                  กำลังโหลด...
                </div>
              </div>
            ) : (
              <>
                <div className="mb-5">
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                    แพ็กเกจ ({memberDetail?.packages.length ?? 0})
                  </h4>
                  {memberDetail?.packages.length === 0 ? (
                    <p className="text-xs text-gray-400 text-center py-4">ยังไม่มีแพ็กเกจ</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {memberDetail?.packages.map(mp => {
                        const isActive = new Date(mp.expires_at) >= new Date() && mp.sessions_remaining > 0
                        return (
                          <div key={mp.id} className={`flex items-center justify-between p-3 rounded-xl border text-sm
                            ${isActive ? 'border-green-200 dark:border-green-700 bg-green-50 dark:bg-green-900' : 'border-gray-200 dark:border-gray-600 opacity-60'}`}>
                            <div>
                              <p className="font-medium text-gray-800 dark:text-white text-xs">{mp.packages?.name ?? 'แพ็กเกจ'}</p>
                              <p className="text-xs text-gray-400 mt-0.5">หมดอายุ {new Date(mp.expires_at).toLocaleDateString('th-TH')}</p>
                            </div>
                            <span className={`text-xs px-2 py-1 rounded-full font-medium ${isActive ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                              {mp.sessions_remaining} ครั้ง
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                    ประวัติการจอง ({memberDetail?.bookings.length ?? 0})
                  </h4>
                  {memberDetail?.bookings.length === 0 ? (
                    <p className="text-xs text-gray-400 text-center py-4">ยังไม่มีการจอง</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {memberDetail?.bookings.map(b => (
                        <div key={b.id} className="flex items-center justify-between p-3 rounded-xl border border-gray-100 dark:border-gray-700 text-sm">
                          <div>
                            <p className="font-medium text-gray-800 dark:text-white text-xs">{b.trainers?.full_name ?? 'เทรนเนอร์'}</p>
                            <p className="text-xs text-gray-400 mt-0.5">
                              {b.scheduled_at
                                ? new Date(b.scheduled_at).toLocaleDateString('th-TH', {
                                    day: 'numeric', month: 'short', year: 'numeric',
                                    hour: '2-digit', minute: '2-digit'
                                  })
                                : '-'}
                            </p>
                          </div>
                          <span className={`text-xs px-2 py-1 rounded-full ${statusColor[b.status]}`}>
                            {statusLabel[b.status]}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Workout Programs Section */}
                <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <ClipboardList size={14} className="text-purple-500" />
                      โปรแกรมออกกำลังกาย ({memberDetail?.workoutLogs.length ?? 0})
                    </h4>
                    <button
                      onClick={() => {
                        setProgramTitle('')
                        setProgramNote('')
                        setProgramTrainerId('')
                        setProgramExercises([blankPEx()])
                        setShowProgramForm(true)
                      }}
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium transition active:scale-95">
                      <Plus size={12} /> กำหนดโปรแกรม
                    </button>
                  </div>
                  {(memberDetail?.workoutLogs.length ?? 0) === 0 ? (
                    <div className="text-center py-5 bg-purple-50/50 dark:bg-purple-900/10 rounded-xl border border-dashed border-purple-200 dark:border-purple-800">
                      <ClipboardList size={24} className="mx-auto mb-1.5 text-purple-300" />
                      <p className="text-xs text-gray-400">ยังไม่มีโปรแกรม</p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {memberDetail?.workoutLogs.map(log => {
                        const isTrainer = !!log.trainer_id
                        return (
                          <div key={log.id} className={`flex items-center gap-3 p-2.5 rounded-xl border text-xs
                            ${isTrainer
                              ? 'border-purple-100 dark:border-purple-900/50 bg-purple-50/40 dark:bg-purple-900/10'
                              : 'border-gray-100 dark:border-gray-700'}`}>
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0
                              ${isTrainer
                                ? 'bg-purple-100 dark:bg-purple-900/50'
                                : 'bg-gray-100 dark:bg-gray-700'}`}>
                              <ClipboardList size={13} className={isTrainer ? 'text-purple-600 dark:text-purple-400' : 'text-gray-500'} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-gray-800 dark:text-white truncate">{log.title ?? 'Workout Session'}</p>
                              <p className="text-gray-400 mt-0.5">
                                {new Date(log.logged_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}
                                {' · '}{log.exercise_count} ท่า
                              </p>
                            </div>
                            {isTrainer && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-300 font-semibold flex-shrink-0">
                                โค้ช
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Program Form */}
      {showProgramForm && selectedMember && (
        <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-lg shadow-xl flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-gray-100 dark:border-gray-700 flex-shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center">
                  <ClipboardList size={16} className="text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-gray-800 dark:text-white">กำหนดโปรแกรมออกกำลังกาย</h3>
                  <p className="text-xs text-gray-400">{selectedMember.full_name}</p>
                </div>
              </div>
              <button onClick={() => setShowProgramForm(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="overflow-y-auto flex-1 px-5 py-4 flex flex-col gap-4">
              {/* Session type chips */}
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-2 block">ประเภทการออกกำลังกาย</label>
                <div className="flex flex-wrap gap-1.5">
                  {SESSION_TYPES_ADMIN.map(type => (
                    <button
                      key={type}
                      onClick={() => setProgramTitle(type)}
                      className={`text-xs px-3 py-1.5 rounded-full font-medium transition ${
                        programTitle === type
                          ? 'bg-purple-600 text-white'
                          : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-purple-50 dark:hover:bg-purple-900/30 hover:text-purple-600'
                      }`}>
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {/* Title input */}
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5 block">ชื่อโปรแกรม *</label>
                <input
                  value={programTitle}
                  onChange={e => setProgramTitle(e.target.value)}
                  placeholder="ระบุชื่อโปรแกรม"
                  className="w-full text-sm px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
              </div>

              {/* Trainer selector */}
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5 block">กำหนดโค้ช (ไม่บังคับ)</label>
                <select
                  value={programTrainerId}
                  onChange={e => setProgramTrainerId(e.target.value)}
                  className="w-full text-sm px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-400">
                  <option value="">— ไม่ระบุโค้ช —</option>
                  {trainers.map(t => (
                    <option key={t.id} value={t.id}>{t.full_name}</option>
                  ))}
                </select>
              </div>

              {/* Exercises */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-400">ท่าออกกำลังกาย *</label>
                  <button
                    onClick={() => setProgramExercises(prev => [...prev, blankPEx()])}
                    className="flex items-center gap-1 text-xs text-purple-600 hover:text-purple-700 font-medium transition">
                    <Plus size={12} /> เพิ่มท่า
                  </button>
                </div>
                <div className="flex flex-col gap-2">
                  {programExercises.map((ex, idx) => (
                    <div key={idx} className="border border-gray-100 dark:border-gray-700 rounded-xl p-3 bg-gray-50/50 dark:bg-gray-700/30">
                      <div className="flex items-center gap-2 mb-2">
                        <input
                          value={ex.exercise_name}
                          onChange={e => setProgramExercises(prev => prev.map((p, i) => i === idx ? { ...p, exercise_name: e.target.value } : p))}
                          placeholder={`ท่าที่ ${idx + 1} เช่น Bench Press`}
                          className="flex-1 text-sm px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-purple-400"
                        />
                        {programExercises.length > 1 && (
                          <button
                            onClick={() => setProgramExercises(prev => prev.filter((_, i) => i !== idx))}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition flex-shrink-0">
                            <Minus size={13} />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(['sets', 'reps', 'weight_kg'] as const).map(field => (
                          <div key={field}>
                            <label className="text-[10px] text-gray-400 mb-0.5 block">
                              {field === 'sets' ? 'เซต' : field === 'reps' ? 'ครั้ง' : 'น้ำหนัก (kg)'}
                            </label>
                            <input
                              type="number"
                              value={ex[field]}
                              onChange={e => setProgramExercises(prev => prev.map((p, i) => i === idx ? { ...p, [field]: e.target.value } : p))}
                              placeholder={field === 'sets' ? '3' : field === 'reps' ? '10' : '0'}
                              className="w-full text-xs px-2 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-purple-400"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Note */}
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5 block">โน้ต (ไม่บังคับ)</label>
                <textarea
                  value={programNote}
                  onChange={e => setProgramNote(e.target.value)}
                  rows={2}
                  placeholder="คำแนะนำเพิ่มเติม..."
                  className="w-full text-sm px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400 resize-none"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="flex gap-2 px-5 py-4 border-t border-gray-100 dark:border-gray-700 flex-shrink-0">
              <button
                onClick={() => setShowProgramForm(false)}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                ยกเลิก
              </button>
              <button
                onClick={assignProgram}
                disabled={savingProgram || !programTitle.trim() || programExercises.every(e => !e.exercise_name.trim())}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-purple-600 hover:bg-purple-700 text-white transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed">
                {savingProgram ? 'กำลังบันทึก...' : 'บันทึกโปรแกรม'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Trainer Form */}
      {showTrainerForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-gray-800 dark:text-white">
                {editingTrainer ? 'แก้ไขข้อมูลเทรนเนอร์' : 'เพิ่มเทรนเนอร์ใหม่'}
              </h3>
              <button onClick={() => setShowTrainerForm(false)} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">ชื่อ-นามสกุล *</label>
                <input type="text" placeholder="เช่น สมชาย ใจดี" value={trainerForm.full_name}
                  onChange={e => setTrainerForm(prev => ({ ...prev, full_name: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">ความเชี่ยวชาญ</label>
                <input type="text" placeholder="เช่น Weight Training, Cardio, Yoga" value={trainerForm.specialty}
                  onChange={e => setTrainerForm(prev => ({ ...prev, specialty: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">ประวัติย่อ</label>
                <textarea placeholder="เช่น มีประสบการณ์ฝึกสอนมากกว่า 5 ปี" value={trainerForm.bio}
                  onChange={e => setTrainerForm(prev => ({ ...prev, bio: e.target.value }))}
                  rows={3}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400 resize-none" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">ประสบการณ์ (ปี)</label>
                <input type="number" placeholder="5" min="0" value={trainerForm.experience_years}
                  onChange={e => setTrainerForm(prev => ({ ...prev, experience_years: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" />
              </div>
            </div>
            {trainerError && (
              <div className="mt-4 px-3 py-2.5 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-xl text-red-600 dark:text-red-300 text-xs">
                {trainerError}
              </div>
            )}
            <div className="flex gap-3 mt-4">
              <button onClick={() => setShowTrainerForm(false)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-500 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                ยกเลิก
              </button>
              <button onClick={saveTrainer} disabled={savingTrainer || !trainerForm.full_name}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
                  ${savingTrainer || !trainerForm.full_name ? 'bg-gray-300 cursor-not-allowed' : 'bg-green-500 hover:bg-green-600'}`}>
                {savingTrainer ? 'กำลังบันทึก...' : editingTrainer ? 'บันทึกการแก้ไข' : 'เพิ่มเทรนเนอร์'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Package Form */}
      {showPkgForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-gray-800 dark:text-white">
                {editingPkg ? 'แก้ไขแพ็กเกจ' : 'เพิ่มแพ็กเกจใหม่'}
              </h3>
              <button onClick={() => setShowPkgForm(false)} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">ชื่อแพ็กเกจ *</label>
                <input type="text" placeholder="เช่น แพ็กเกจรายเดือน" value={pkgForm.name}
                  onChange={e => setPkgForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">คำอธิบาย</label>
                <input type="text" placeholder="รายละเอียดแพ็กเกจ" value={pkgForm.description}
                  onChange={e => setPkgForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">ราคา (บาท) *</label>
                  <input type="number" placeholder="900" value={pkgForm.price}
                    onChange={e => setPkgForm(prev => ({ ...prev, price: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">จำนวนครั้ง *</label>
                  <input type="number" placeholder="10" value={pkgForm.session_count}
                    onChange={e => setPkgForm(prev => ({ ...prev, session_count: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">อายุ (วัน) *</label>
                  <input type="number" placeholder="30" value={pkgForm.validity_days}
                    onChange={e => setPkgForm(prev => ({ ...prev, validity_days: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowPkgForm(false)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-500 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                ยกเลิก
              </button>
              <button onClick={savePackage} disabled={saving}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
                  ${saving ? 'bg-gray-300 cursor-not-allowed' : 'bg-purple-500 hover:bg-purple-600'}`}>
                {saving ? 'กำลังบันทึก...' : editingPkg ? 'บันทึกการแก้ไข' : 'เพิ่มแพ็กเกจ'}
              </button>
            </div>
          </div>
        </div>
      )}

      </div>{/* end px-6 pb-6 */}
    </div>
  )
}