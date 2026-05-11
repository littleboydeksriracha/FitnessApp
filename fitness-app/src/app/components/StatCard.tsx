import { ReactNode } from 'react'

// การ์ดแสดงตัวเลขสถิติ — icon + ตัวเลขหลัก + ป้ายกำกับ
// ใช้ร่วมกันในหน้า payment, goal, packages, checkin
type Props = {
  icon: ReactNode
  iconBg: string    // e.g. 'bg-blue-50 dark:bg-blue-900/30'
  iconColor: string // e.g. 'text-blue-500'
  value: string | number
  label: string
  valueColor?: string // ค่าเริ่มต้น: สีข้อความปกติ
}

export default function StatCard({
  icon, iconBg, iconColor, value, label,
  valueColor = 'text-gray-800 dark:text-white',
}: Props) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm text-center">
      <div className={`w-9 h-9 rounded-2xl ${iconBg} flex items-center justify-center mx-auto mb-2`}>
        <span className={iconColor}>{icon}</span>
      </div>
      <p className={`text-2xl font-bold ${valueColor}`}>{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{label}</p>
    </div>
  )
}
