// แสดงตัวหมุนรอโหลดข้อมูล — ใช้ร่วมกันทุกหน้า
export default function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="flex items-center gap-2 text-gray-400">
        <div className="w-4 h-4 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin" />
        กำลังโหลด...
      </div>
    </div>
  )
}
