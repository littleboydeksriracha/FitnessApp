'use client'

// นำเข้า hook และ component ที่จำเป็น
import { useState } from 'react'
import { usePayments } from '../hooks/usePayments'
import { Banknote, Building2, CreditCard, Wallet, Receipt, Clock } from 'lucide-react'
import LoadingSpinner from '../components/LoadingSpinner'
import StatCard from '../components/StatCard'

// ตาราง map: status -> ชื่อภาษาไทย
const statusLabel: Record<string, string> = {
  paid:     'ชำระแล้ว',
  pending:  'รอชำระ',
  refunded: 'คืนเงิน',
}

// ตาราง map: status -> สี Tailwind class สำหรับ badge
const statusColor: Record<string, string> = {
  paid:     'bg-green-100 dark:bg-green-900 text-green-600',
  pending:  'bg-yellow-100 dark:bg-yellow-900 text-yellow-600',
  refunded: 'bg-gray-100 dark:bg-gray-700 text-gray-500',
}

// ตาราง map: วิธีชำระเงิน -> ชื่อภาษาไทย
const methodLabel: Record<string, string> = {
  cash:     'เงินสด',
  transfer: 'โอนเงิน',
  card:     'บัตร',
}

// Component ไอคอนวิธีชำระเงิน — แสดง icon ตามประเภท
function MethodIcon({ method }: { method: string }) {
  const cls = 'text-blue-500'
  if (method === 'cash')     return <Banknote   size={20} className={cls} />
  if (method === 'transfer') return <Building2  size={20} className={cls} />
  if (method === 'card')     return <CreditCard size={20} className={cls} />
  // ไม่ตรงกับประเภทใด ใช้ icon กระเป๋าเงินเป็นค่าเริ่มต้น
  return <Wallet size={20} className={cls} />
}

export default function PaymentPage() {
  // ดึงข้อมูลการชำระเงินจาก hook
  const { payments, loading, totalPaid } = usePayments()

  // filter ที่เลือกอยู่ — 'all' หมายถึงแสดงทั้งหมด
  const [filter, setFilter] = useState<'all' | 'paid' | 'pending' | 'refunded'>('all')

  // กรองรายการตาม filter ที่เลือก
  const filtered = filter === 'all'
    ? payments
    : payments.filter(p => p.status === filter)

  // แปลง string วันที่เป็นรูปแบบภาษาไทย เช่น "7 พ.ค. 2568"
  const formatDate = (str: string) => {
    const d = new Date(str)
    return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  // นับรายการที่รอชำระ สำหรับแสดงใน stat card
  const pendingCount = payments.filter(p => p.status === 'pending').length

  // แสดง loading spinner ขณะดึงข้อมูล
  if (loading) return <LoadingSpinner />

  return (
    <div className="p-6 max-w-4xl mx-auto">

      {/* หัวข้อหน้า */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">ประวัติการชำระเงิน</h1>
        <p className="text-sm text-gray-400 mt-1">รายการธุรกรรมและ Invoice ทั้งหมด</p>
      </div>

      {/* การ์ดสรุปสถิติ 3 ช่อง: ยอดรวม / จำนวนรายการ / รอชำระ */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          {
            label:      'ยอดรวมทั้งหมด',
            value:      `฿${totalPaid.toLocaleString()}`,
            color:      'text-blue-500',
            icon:       <Banknote size={18} />,
            iconBg:     'bg-blue-50 dark:bg-blue-900/30',
            iconColor:  'text-blue-500',
          },
          {
            label:      'รายการทั้งหมด',
            value:      payments.length,
            color:      'text-gray-800 dark:text-white',
            icon:       <Receipt size={18} />,
            iconBg:     'bg-gray-100 dark:bg-gray-700',
            iconColor:  'text-gray-500',
          },
          {
            label:      'รอชำระ',
            value:      pendingCount,
            color:      'text-yellow-500',
            icon:       <Clock size={18} />,
            iconBg:     'bg-yellow-50 dark:bg-yellow-900/30',
            iconColor:  'text-yellow-500',
          },
        ].map(item => (
          <StatCard key={item.label} {...item} valueColor={item.color} />
        ))}
      </div>

      {/* แถบกรองสถานะ — all / paid / pending / refunded */}
      <div className="flex gap-1.5 mb-4 p-1 bg-gray-100 dark:bg-gray-800 rounded-2xl w-fit">
        {(['all', 'paid', 'pending', 'refunded'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-1.5 rounded-xl text-sm font-medium transition
              ${filter === f
                ? 'bg-white dark:bg-gray-700 text-gray-800 dark:text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
          >
            {/* แท็บ 'all' แสดงจำนวนรวม ส่วนแท็บอื่นแสดงชื่อสถานะ */}
            {f === 'all' ? `ทั้งหมด (${payments.length})` : statusLabel[f]}
          </button>
        ))}
      </div>

      {/* รายการการชำระเงิน — ถ้าไม่มีข้อมูลแสดง empty state */}
      {filtered.length === 0 ? (
        <div className="text-center py-20 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 text-gray-400">
          <Receipt size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">ยังไม่มีประวัติการชำระเงิน</p>
          <p className="text-xs mt-1">เมื่อซื้อแพ็กเกจจะแสดงที่นี่</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((payment) => {
            // เตรียมข้อมูลแต่ละรายการก่อน render
            const description   = payment.description ?? 'การชำระเงิน'
            const method        = methodLabel[payment.payment_method] ?? '-'
            const date          = formatDate(payment.created_at)
            const amountDisplay = `฿${payment.amount.toLocaleString()}`

            return (
              <div
                key={payment.id}
                className="bg-white dark:bg-gray-800 rounded-2xl px-5 py-4 border border-gray-100 dark:border-gray-700 shadow-sm"
              >
                <div className="flex items-center gap-4">

                  {/* ไอคอนวิธีชำระเงิน */}
                  <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900 flex items-center justify-center flex-shrink-0">
                    <MethodIcon method={payment.payment_method} />
                  </div>

                  {/* รายละเอียดการชำระเงิน */}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-gray-800 dark:text-white truncate">
                      {description}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {method} • {date}
                    </p>
                    {/* แสดง reference ถ้ามี */}
                    {payment.reference && (
                      <p className="text-xs text-gray-400 mt-0.5">Ref: {payment.reference}</p>
                    )}
                  </div>

                  {/* ยอดเงินและ badge สถานะ */}
                  <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                    <p className="font-semibold text-gray-800 dark:text-white">
                      {amountDisplay}
                    </p>
                    <span className={`text-xs px-2.5 py-0.5 rounded-full ${statusColor[payment.status]}`}>
                      {statusLabel[payment.status]}
                    </span>
                  </div>

                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* หมายเหตุท้ายหน้า */}
      <p className="text-xs text-gray-400 text-center mt-6">
        * การชำระเงินจะถูกบันทึกอัตโนมัติเมื่อซื้อแพ็กเกจ
      </p>

    </div>
  )
}
