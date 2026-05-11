'use client'

// นำเข้า hook และ library ที่จำเป็น
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../lib/supabase'
import Link from 'next/link'

export default function Login() {
  // สถานะของ input fields และการแจ้งเตือน
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')

  // ใช้สำหรับ redirect ไปหน้าอื่นหลัง login สำเร็จ
  const router = useRouter()

  // ฟังก์ชันหลักสำหรับ login — ตรวจสอบข้อมูล แล้วส่งไป Supabase
  const handleLogin = async () => {
    // ตรวจสอบว่ากรอกครบหรือยัง
    if (!email || !password) {
      setError('กรุณากรอกข้อมูลให้ครบ')
      return
    }

    setError('')
    setLoading(true)

    // เรียก Supabase เพื่อเข้าสู่ระบบด้วย email + password
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })

    if (authError) {
      // ถ้า login ไม่สำเร็จ แสดงข้อความแจ้งเตือน
      setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
    } else {
      // ถ้า login สำเร็จ ไปหน้าหลัก
      router.push('/')
    }

    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950">
      <div className="w-full max-w-md px-12 py-14 bg-white dark:bg-gray-900 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800">

        {/* โลโก้และหัวข้อ */}
        <div className="mb-10 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-red-500 mb-5">
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="2" y="15" width="6" height="6" rx="1.5" fill="white"/>
              <rect x="6" y="13" width="4" height="10" rx="1.5" fill="white"/>
              <rect x="28" y="15" width="6" height="6" rx="1.5" fill="white"/>
              <rect x="26" y="13" width="4" height="10" rx="1.5" fill="white"/>
              <rect x="10" y="17" width="16" height="2" rx="1" fill="white"/>
              <rect x="14" y="12" width="3" height="12" rx="1.5" fill="white"/>
              <rect x="19" y="12" width="3" height="12" rx="1.5" fill="white"/>
            </svg>
          </div>
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-white tracking-tight">
            Fitness CRM
          </h1>
          <p className="text-sm text-gray-400 mt-2">เข้าสู่ระบบเพื่อดำเนินการต่อ</p>
        </div>

        {/* แสดงข้อความ error ถ้ามี */}
        {error && (
          <div className="mb-5 px-4 py-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-600 dark:text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* ฟอร์มกรอกข้อมูล login */}
        <div className="flex flex-col gap-5 mb-8">

          {/* ช่องกรอกอีเมล */}
          <div>
            <label className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2 block">
              อีเมล
            </label>
            <input
              type="email"
              placeholder="example@email.com"
              value={email}
              onChange={e => { setEmail(e.target.value); setError('') }}
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700
                bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white text-sm
                focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent
                placeholder:text-gray-300 dark:placeholder:text-gray-600 transition"
            />
          </div>

          {/* ช่องกรอกรหัสผ่าน */}
          <div>
            <label className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2 block">
              รหัสผ่าน
            </label>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={e => { setPassword(e.target.value); setError('') }}
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700
                bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white text-sm
                focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent
                placeholder:text-gray-300 dark:placeholder:text-gray-600 transition"
            />
          </div>
        </div>

        {/* ปุ่ม login — เปลี่ยนสีตามสถานะ loading */}
        <button
          onClick={handleLogin}
          disabled={loading}
          className={`w-full py-3.5 rounded-xl text-white text-base font-medium transition active:scale-95
            ${loading
              ? 'bg-gray-300 dark:bg-gray-700 cursor-not-allowed'
              : 'bg-red-500 hover:bg-red-600'
            }`}
        >
          {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
        </button>

        {/* ข้อความท้ายหน้า */}
        <p className="text-center text-xs text-gray-400 mt-6">
          Fitness CRM · สำหรับสมาชิกเท่านั้น
        </p>

        {/* ลิงก์ไปหน้าสมัครสมาชิก */}
        <p className="text-center text-sm text-gray-400 mt-3">
          ยังไม่มีบัญชี?{' '}
          <Link href="/register" className="text-red-500 hover:text-red-600 font-medium transition">
            สมัครสมาชิก
          </Link>
        </p>

      </div>
    </div>
  )
}
