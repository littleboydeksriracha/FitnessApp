'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Profile = {
  id: string
  full_name: string | null
  phone: string | null
  weight_kg: number | null
  height_cm: number | null
  goal_text: string | null
  role: string
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving]   = useState(false)
  const [success, setSuccess] = useState(false)
  const [email, setEmail]     = useState('')

  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    weight_kg: '',
    height_cm: '',
    goal_text: '',
  })

  useEffect(() => {
    const fetchProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      setEmail(user.email ?? '')

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()

      if (!error && data) {
        setProfile(data)
        setForm({
          full_name: data.full_name ?? '',
          phone:     data.phone ?? '',
          weight_kg: data.weight_kg ? String(data.weight_kg) : '',
          height_cm: data.height_cm ? String(data.height_cm) : '',
          goal_text: data.goal_text ?? '',
        })
      }
      setLoading(false)
    }
    fetchProfile()
  }, [])

  const handleSave = async () => {
    setSaving(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setSaving(false)
      return
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: form.full_name || null,
        phone:     form.phone || null,
        weight_kg: form.weight_kg ? parseFloat(form.weight_kg) : null,
        height_cm: form.height_cm ? parseFloat(form.height_cm) : null,
        goal_text: form.goal_text || null,
      })
      .eq('id', user.id)

    if (!error) {
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } else {
      console.error('Update error:', error)
    }
    setSaving(false)
  }

  const bmi = form.weight_kg && form.height_cm
    ? (parseFloat(form.weight_kg) / Math.pow(parseFloat(form.height_cm) / 100, 2)).toFixed(1)
    : null

  const bmiLabel = bmi
    ? parseFloat(bmi) < 18.5 ? { text: 'น้ำหนักน้อย', color: 'text-blue-500' }
    : parseFloat(bmi) < 25   ? { text: 'ปกติ',         color: 'text-green-500' }
    : parseFloat(bmi) < 30   ? { text: 'น้ำหนักเกิน',  color: 'text-yellow-500' }
    :                           { text: 'อ้วน',         color: 'text-red-500' }
    : null

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-gray-400">
      กำลังโหลด...
    </div>
  )

  return (
  <div className="p-6 max-w-6xl mx-auto">

      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-white">โปรไฟล์</h1>
        <p className="text-sm text-gray-400 mt-1">จัดการข้อมูลส่วนตัวของคุณ</p>
      </div>

      {success && (
        <div className="mb-4 p-3 bg-green-50 dark:bg-green-900 border border-green-200 dark:border-green-700 rounded-xl text-green-600 dark:text-green-300 text-sm">
          บันทึกข้อมูลเรียบร้อยแล้วครับ
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm mb-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-600 dark:text-blue-300 text-2xl font-semibold">
            {form.full_name?.charAt(0)?.toUpperCase() ?? email.charAt(0)?.toUpperCase() ?? 'U'}
          </div>
          <div>
            <p className="font-semibold text-gray-800 dark:text-white text-lg">
              {form.full_name || 'ไม่ระบุชื่อ'}
            </p>
            <p className="text-sm text-gray-400">{email}</p>
            <span className="text-xs px-2 py-0.5 bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-300 rounded-full mt-1 inline-block">
              {profile?.role ?? 'member'}
            </span>
          </div>
        </div>
      </div>

      {bmi && (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 mb-1">ดัชนีมวลกาย (BMI)</p>
            <p className="text-3xl font-semibold text-gray-800 dark:text-white">{bmi}</p>
          </div>
          <div className="text-right">
            <span className={`text-sm font-medium ${bmiLabel?.color}`}>
              {bmiLabel?.text}
            </span>
            <p className="text-xs text-gray-400 mt-1">
              {form.weight_kg} kg / {form.height_cm} cm
            </p>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">
        <h2 className="font-medium text-gray-800 dark:text-white mb-4">ข้อมูลส่วนตัว</h2>
        <div className="flex flex-col gap-4">

          <div>
            <label className="text-xs text-gray-400 mb-1.5 block">ชื่อ-นามสกุล</label>
            <input
              type="text"
              placeholder="กรอกชื่อ-นามสกุล"
              value={form.full_name}
              onChange={e => setForm(prev => ({ ...prev, full_name: e.target.value }))}
              className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          </div>

          <div>
            <label className="text-xs text-gray-400 mb-1.5 block">เบอร์โทรศัพท์</label>
            <input
              type="tel"
              placeholder="0812345678"
              value={form.phone}
              onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))}
              className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-400 mb-1.5 block">น้ำหนัก (kg)</label>
              <input
                type="number" step="0.1"
                placeholder="70"
                value={form.weight_kg}
                onChange={e => setForm(prev => ({ ...prev, weight_kg: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1.5 block">ส่วนสูง (cm)</label>
              <input
                type="number" step="0.1"
                placeholder="170"
                value={form.height_cm}
                onChange={e => setForm(prev => ({ ...prev, height_cm: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-gray-400 mb-1.5 block">เป้าหมายหลัก</label>
            <textarea
              placeholder="เช่น ต้องการลดน้ำหนัก เพิ่มกล้ามเนื้อ..."
              value={form.goal_text}
              onChange={e => setForm(prev => ({ ...prev, goal_text: e.target.value }))}
              rows={3}
              className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none"
            />
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className={`w-full py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
              ${saving ? 'bg-gray-300 cursor-not-allowed' : 'bg-blue-500 hover:bg-blue-600'}`}
          >
            {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
          </button>
        </div>
      </div>
    </div>
  )
}