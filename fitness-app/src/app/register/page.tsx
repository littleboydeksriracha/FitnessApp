'use client'

// นำเข้า hook และ library ที่จำเป็น
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import Link from 'next/link'

export default function Register() {
  // เก็บข้อมูลทุก field ไว้ใน object เดียว ง่ายต่อการอัปเดต
  const [form, setForm] = useState({
    email:     '',
    password:  '',
    confirm:   '',
    full_name: '',
    phone:     '',
  })

  // สถานะโหลด — ป้องกันกดปุ่มซ้ำขณะกำลังส่งข้อมูล
  const [loading, setLoading] = useState(false)

  // ใช้สำหรับ redirect ไปหน้า login หลังสมัครสำเร็จ
  const router = useRouter()

  // ฟังก์ชันหลักสำหรับสมัครสมาชิก
  const handleRegister = async () => {
    // ตรวจสอบ field ที่จำเป็นต้องกรอก
    if (!form.email || !form.password || !form.full_name) {
      toast.error('กรุณากรอกข้อมูลที่จำเป็นให้ครบ')
      return
    }

    // ตรวจสอบว่ารหัสผ่านทั้งสองช่องตรงกัน
    if (form.password !== form.confirm) {
      toast.error('รหัสผ่านไม่ตรงกัน')
      return
    }

    // ตรวจสอบความยาวขั้นต่ำของรหัสผ่าน
    if (form.password.length < 6) {
      toast.error('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
      return
    }

    setLoading(true)

    // สร้าง user ใหม่ใน Supabase Auth ด้วย email + password
    const { data, error } = await supabase.auth.signUp({
      email:    form.email,
      password: form.password,
    })

    if (error) {
      // ถ้าสมัครไม่สำเร็จ แสดง error แล้วหยุด
      toast.error(error.message)
      setLoading(false)
      return
    }

    // ถ้าสมัครสำเร็จ บันทึกข้อมูลโปรไฟล์ลงตาราง profiles
    if (data.user) {
      await supabase.from('profiles').upsert({
        id:        data.user.id,
        full_name: form.full_name,
        phone:     form.phone || null,
        role:      'member',
      })
    }

    // แจ้งสำเร็จ แล้วพาไปหน้า login
    toast.success('สมัครสมาชิกสำเร็จ!')
    router.push('/login')
    setLoading(false)
  }

  // ฟังก์ชันช่วยอัปเดต field ใดก็ได้ใน form โดยไม่ล้าง field อื่น
  const updateField = (field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  // ตรวจสอบว่ารหัสผ่านไม่ตรงกัน (ใช้แสดง error ใต้ช่องยืนยันรหัสผ่าน)
  const passwordMismatch = form.confirm !== '' && form.password !== form.confirm

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 py-10">
      <div className="w-full max-w-md px-12 py-14 bg-white dark:bg-gray-900 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800">

        {/* โลโก้และหัวข้อ */}
        <div className="mb-8 text-center">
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
          <p className="text-sm text-gray-400 mt-2">สร้างบัญชีใหม่</p>
        </div>

        {/* ฟอร์มกรอกข้อมูลสมัครสมาชิก */}
        <div className="flex flex-col gap-4 mb-6">

          {/* ช่องกรอกชื่อ-นามสกุล */}
          <div>
            <label className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2 block">
              ชื่อ-นามสกุล *
            </label>
            <input
              type="text"
              placeholder="เช่น สมชาย ใจดี"
              value={form.full_name}
              onChange={e => updateField('full_name', e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700
                bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white text-sm
                focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent
                placeholder:text-gray-300 dark:placeholder:text-gray-600 transition"
            />
          </div>

          {/* ช่องกรอกอีเมล */}
          <div>
            <label className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2 block">
              อีเมล *
            </label>
            <input
              type="email"
              placeholder="example@email.com"
              value={form.email}
              onChange={e => updateField('email', e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700
                bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white text-sm
                focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent
                placeholder:text-gray-300 dark:placeholder:text-gray-600 transition"
            />
          </div>

          {/* ช่องกรอกเบอร์โทร (ไม่บังคับ) */}
          <div>
            <label className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2 block">
              เบอร์โทรศัพท์
            </label>
            <input
              type="tel"
              placeholder="0812345678"
              value={form.phone}
              onChange={e => updateField('phone', e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700
                bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white text-sm
                focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent
                placeholder:text-gray-300 dark:placeholder:text-gray-600 transition"
            />
          </div>

          {/* ช่องกรอกรหัสผ่าน */}
          <div>
            <label className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2 block">
              รหัสผ่าน * (อย่างน้อย 6 ตัว)
            </label>
            <input
              type="password"
              placeholder="••••••••"
              value={form.password}
              onChange={e => updateField('password', e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700
                bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white text-sm
                focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent
                placeholder:text-gray-300 dark:placeholder:text-gray-600 transition"
            />
          </div>

          {/* ช่องยืนยันรหัสผ่าน — เปลี่ยนขอบเป็นสีแดงถ้าไม่ตรงกัน */}
          <div>
            <label className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2 block">
              ยืนยันรหัสผ่าน *
            </label>
            <input
              type="password"
              placeholder="••••••••"
              value={form.confirm}
              onChange={e => updateField('confirm', e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleRegister()}
              className={`w-full px-4 py-3 rounded-xl border text-sm transition
                focus:outline-none focus:ring-2 focus:border-transparent
                bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white
                placeholder:text-gray-300 dark:placeholder:text-gray-600
                ${passwordMismatch
                  ? 'border-red-300 focus:ring-red-400'
                  : 'border-gray-200 dark:border-gray-700 focus:ring-red-400'
                }`}
            />
            {/* แสดงคำเตือนถ้ารหัสผ่านไม่ตรงกัน */}
            {passwordMismatch && (
              <p className="text-xs text-red-400 mt-1">รหัสผ่านไม่ตรงกัน</p>
            )}
          </div>
        </div>

        {/* ปุ่มสมัครสมาชิก — เปลี่ยนสีตามสถานะ loading */}
        <button
          onClick={handleRegister}
          disabled={loading}
          className={`w-full py-3.5 rounded-xl text-white text-base font-medium transition active:scale-95
            ${loading
              ? 'bg-gray-300 dark:bg-gray-700 cursor-not-allowed'
              : 'bg-red-500 hover:bg-red-600'
            }`}
        >
          {loading ? 'กำลังสมัคร...' : 'สมัครสมาชิก'}
        </button>

        {/* ลิงก์กลับไปหน้า login */}
        <p className="text-center text-sm text-gray-400 mt-6">
          มีบัญชีอยู่แล้ว?{' '}
          <Link href="/login" className="text-red-500 hover:text-red-600 font-medium transition">
            เข้าสู่ระบบ
          </Link>
        </p>

      </div>
    </div>
  )
}
