'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Camera, User, CheckCircle2 } from 'lucide-react'
import LoadingSpinner from '../components/LoadingSpinner'

// โครงสร้างข้อมูลโปรไฟล์ของผู้ใช้ที่ดึงมาจาก Supabase
type Profile = {
  id: string
  full_name: string | null
  phone: string | null
  weight_kg: number | null
  height_cm: number | null
  goal_text: string | null
  role: string
  avatar_url: string | null
}

export default function ProfilePage() {
  // ข้อมูลโปรไฟล์ที่โหลดมาจากฐานข้อมูล
  const [profile, setProfile] = useState<Profile | null>(null)

  // state สำหรับสถานะการทำงานต่างๆ
  const [loading, setLoading]       = useState(true)
  const [saving, setSaving]         = useState(false)
  const [success, setSuccess]       = useState(false)
  const [email, setEmail]           = useState('')
  const [avatarUrl, setAvatarUrl]   = useState<string | null>(null)
  const [uploading, setUploading]   = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  // ref สำหรับเปิด file picker (input type="file" ที่ซ่อนอยู่)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ข้อมูลในฟอร์มที่ผู้ใช้กรอก (แยกจาก profile เพื่อให้แก้ไขได้โดยไม่กระทบข้อมูลเดิม)
  const [form, setForm] = useState({
    full_name: '',
    phone:     '',
    weight_kg: '',
    height_cm: '',
    goal_text: '',
  })

  // โหลดข้อมูลโปรไฟล์ของผู้ใช้ที่ล็อกอินอยู่เมื่อหน้าเปิดครั้งแรก
  useEffect(() => {
    const fetchProfile = async () => {
      // ดึงข้อมูล user ที่ล็อกอินอยู่จาก Supabase Auth
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      setEmail(user.email ?? '')

      // ดึงข้อมูลโปรไฟล์จากตาราง profiles ในฐานข้อมูล
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()

      if (!error && data) {
        setProfile(data)
        setAvatarUrl(data.avatar_url ?? null)
        // นำข้อมูลที่โหลดมาใส่ในฟอร์ม (แปลง null เป็น '' เพื่อใช้กับ input)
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

  // ประเภทไฟล์รูปภาพที่อนุญาตให้อัปโหลด
  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
  const ALLOWED_EXT   = ['jpg', 'jpeg', 'png', 'webp']

  // เมื่อคลิกที่รูป avatar จะ trigger input[type=file] ที่ซ่อนอยู่
  const handleAvatarClick = () => {
    if (uploading) return
    fileInputRef.current?.click()
  }

  // เมื่อผู้ใช้เลือกไฟล์รูปภาพใหม่
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // ตรวจสอบนามสกุลและประเภทไฟล์
    const fileExt = file.name.split('.').pop()?.toLowerCase() ?? ''
    const isValidType = ALLOWED_TYPES.includes(file.type)
    const isValidExt  = ALLOWED_EXT.includes(fileExt)

    if (!isValidType || !isValidExt) {
      setUploadError('รองรับเฉพาะไฟล์ JPG, PNG, WEBP เท่านั้น')
      return
    }

    // ตรวจสอบขนาดไฟล์ (ไม่เกิน 2MB)
    if (file.size > 2 * 1024 * 1024) {
      setUploadError('ขนาดไฟล์ต้องไม่เกิน 2MB')
      return
    }

    setUploadError(null)
    setUploading(true)

    try {
      // ดึง user id เพื่อใช้เป็นชื่อ folder ใน Storage
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // กำหนด path ของไฟล์ใน Supabase Storage: userId/avatar.ext
      const ext      = file.name.split('.').pop()
      const filePath = `${user.id}/avatar.${ext}`

      // อัปโหลดไฟล์ไปยัง bucket 'avatars' (upsert = เขียนทับถ้ามีอยู่แล้ว)
      const { error: uploadErr } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true })

      if (uploadErr) {
        setUploadError('อัปโหลดไม่สำเร็จ: ' + uploadErr.message)
        return
      }

      // ดึง public URL ของไฟล์ที่อัปโหลดไป
      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath)

      // เพิ่ม cache-busting parameter เพื่อให้ browser โหลดรูปใหม่แทนที่จะใช้ cache
      const urlWithCacheBust = `${publicUrl}?t=${Date.now()}`

      // บันทึก URL ของรูปใหม่ลงในฐานข้อมูล
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id)

      if (updateErr) {
        setUploadError('บันทึก URL ไม่สำเร็จ')
        return
      }

      // อัปเดต state เพื่อแสดงรูปใหม่ทันที
      setAvatarUrl(urlWithCacheBust)
    } finally {
      setUploading(false)
      // รีเซ็ต file input เพื่อให้เลือกไฟล์เดิมซ้ำได้
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  // บันทึกข้อมูลโปรไฟล์ (ชื่อ, เบอร์, น้ำหนัก, ส่วนสูง, เป้าหมาย) ลงฐานข้อมูล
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
        // แปลง string กลับเป็น number สำหรับ weight/height (หรือ null ถ้าว่าง)
        weight_kg: form.weight_kg ? parseFloat(form.weight_kg) : null,
        height_cm: form.height_cm ? parseFloat(form.height_cm) : null,
        goal_text: form.goal_text || null,
      })
      .eq('id', user.id)

    if (!error) {
      // แสดงข้อความบันทึกสำเร็จ 3 วินาที
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    }
    setSaving(false)
  }

  // คำนวณ BMI จากน้ำหนัก (kg) และส่วนสูง (cm)
  // สูตร: น้ำหนัก / (ส่วนสูงในเมตร)²
  const bmi = form.weight_kg && form.height_cm
    ? (parseFloat(form.weight_kg) / Math.pow(parseFloat(form.height_cm) / 100, 2)).toFixed(1)
    : null

  // กำหนดข้อความและสีตามเกณฑ์ BMI มาตรฐาน
  const bmiLabel = bmi
    ? parseFloat(bmi) < 18.5 ? { text: 'น้ำหนักน้อย', color: 'text-blue-500' }
    : parseFloat(bmi) < 25   ? { text: 'ปกติ',         color: 'text-green-500' }
    : parseFloat(bmi) < 30   ? { text: 'น้ำหนักเกิน',  color: 'text-yellow-500' }
    :                           { text: 'อ้วน',         color: 'text-red-500' }
    : null

  // ตัวอักษรย่อสำหรับแสดงแทน avatar เมื่อยังไม่มีรูป
  // ใช้ตัวแรกของชื่อ หรือ email หรือ 'U' เป็น fallback
  const initials =
    form.full_name?.charAt(0)?.toUpperCase()
    ?? email.charAt(0)?.toUpperCase()
    ?? 'U'

  // แสดง spinner ระหว่างโหลดข้อมูลโปรไฟล์
  if (loading) return <LoadingSpinner />

  return (
    <div className="p-6 max-w-6xl mx-auto">

      {/* ส่วนหัวหน้า */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">โปรไฟล์</h1>
        <p className="text-sm text-gray-400 mt-1">จัดการข้อมูลส่วนตัวของคุณ</p>
      </div>

      {/* แถบแจ้งเตือนบันทึกสำเร็จ */}
      {success && (
        <div className="mb-4 flex items-center gap-3 px-4 py-3 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-700 rounded-2xl text-sm">
          <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0" />
          <span className="text-emerald-700 dark:text-emerald-300">บันทึกข้อมูลเรียบร้อยแล้วครับ</span>
        </div>
      )}

      {/* แถบแจ้งเตือนข้อผิดพลาดการอัปโหลดรูป */}
      {uploadError && (
        <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-xl text-red-600 dark:text-red-300 text-sm">
          {uploadError}
        </div>
      )}

      {/* Card โปรไฟล์: รูป avatar + ชื่อ + email + role */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm mb-4">
        <div className="flex items-center gap-4">

          {/* ส่วน Avatar: คลิกได้เพื่อเปลี่ยนรูป */}
          <div className="relative flex-shrink-0">
            <button
              onClick={handleAvatarClick}
              disabled={uploading}
              className="group relative w-20 h-20 rounded-full overflow-hidden focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2"
              title="เปลี่ยนรูปโปรไฟล์"
            >
              {/* แสดงรูป avatar ถ้ามี หรือแสดงตัวอักษรย่อถ้าไม่มี */}
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt="avatar"
                  className="w-full h-full object-cover"
                  // ถ้าโหลดรูปไม่ได้ (URL เสีย) ให้ fallback กลับไปแสดงตัวอักษร
                  onError={() => setAvatarUrl(null)}
                />
              ) : (
                <div className="w-full h-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-600 dark:text-blue-300 text-2xl font-semibold">
                  {initials}
                </div>
              )}

              {/* Overlay ที่แสดงเมื่อ hover หรือระหว่าง upload */}
              <div className={`absolute inset-0 flex flex-col items-center justify-center gap-1 transition-opacity
                bg-black/50 ${uploading ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                {uploading ? (
                  // แสดง spinner ระหว่างกำลังอัปโหลด
                  <div className="w-5 h-5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                ) : (
                  // แสดงไอคอนกล้องเมื่อ hover
                  <>
                    <Camera size={18} className="text-white" />
                    <span className="text-white text-[10px] font-medium">เปลี่ยนรูป</span>
                  </>
                )}
              </div>
            </button>

            {/* input[type=file] ที่ซ่อนอยู่ เชื่อมกับ ref เพื่อเปิดผ่านปุ่ม avatar */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {/* ข้อมูลพื้นฐาน: ชื่อ, email, role */}
          <div>
            <p className="font-semibold text-gray-800 dark:text-white text-lg">
              {form.full_name || 'ไม่ระบุชื่อ'}
            </p>
            <p className="text-sm text-gray-400">{email}</p>
            <span className="text-xs px-2 py-0.5 bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-300 rounded-full mt-1 inline-block">
              {profile?.role ?? 'member'}
            </span>
            <p className="text-xs text-gray-400 mt-2 flex items-center gap-1">
              <User size={11} />
              คลิกที่รูปเพื่อเปลี่ยน Avatar (JPG, PNG — ไม่เกิน 2MB)
            </p>
          </div>
        </div>
      </div>

      {/* Card แสดงค่า BMI — แสดงเฉพาะเมื่อกรอกน้ำหนักและส่วนสูงแล้ว */}
      {bmi && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm mb-4 flex items-center justify-between">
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

      {/* ฟอร์มแก้ไขข้อมูลส่วนตัว */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">
        <h2 className="font-medium text-gray-800 dark:text-white mb-4">ข้อมูลส่วนตัว</h2>
        <div className="flex flex-col gap-4">

          {/* ฟิลด์ชื่อ-นามสกุล */}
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

          {/* ฟิลด์เบอร์โทรศัพท์ */}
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

          {/* ฟิลด์น้ำหนักและส่วนสูง (อยู่เคียงกัน) — ใช้คำนวณ BMI */}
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

          {/* ฟิลด์เป้าหมายหลัก (textarea หลายบรรทัด) */}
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

          {/* ปุ่มบันทึกข้อมูล — disable ระหว่างกำลังบันทึก */}
          <button
            onClick={handleSave}
            disabled={saving}
            className={`w-full py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
              ${saving ? 'bg-gray-300 cursor-not-allowed' : 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700'}`}
          >
            {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
          </button>
        </div>
      </div>
    </div>
  )
}
