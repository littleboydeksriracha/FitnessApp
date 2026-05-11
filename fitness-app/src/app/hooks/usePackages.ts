import { useEffect, useState } from 'react'
import { supabase } from "../lib/supabase"

export type Package = {
  id: string
  name: string
  description: string | null
  price: number
  session_count: number
  validity_days: number
  is_active: boolean
}

export type MemberPackage = {
  id: string
  user_id: string
  package_id: string
  sessions_remaining: number
  expires_at: string
  purchased_at: string
  packages: Package
}

export function usePackages() {
  const [packages, setPackages] = useState<Package[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchPackages = async () => {
      const { data, error } = await supabase
        .from('packages')
        .select('*')
        .eq('is_active', true)
        .order('price', { ascending: true })

      if (!error && data) setPackages(data)
      setLoading(false)
    }
    fetchPackages()
  }, [])

  return { packages, loading }
}

// สร้างการแจ้งเตือนอัตโนมัติ (dedup รายวัน)
async function createPackageAlerts(userId: string, packages: MemberPackage[]) {
  const todayISO = new Date(new Date().setHours(0, 0, 0, 0)).toISOString()

  for (const mp of packages) {
    const [y, m, d] = mp.expires_at.split('-').map(Number)
    const exp = new Date(y, m - 1, d, 23, 59, 59)
    const now = new Date()
    const daysLeft = Math.round((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    const isActive = exp >= now && mp.sessions_remaining > 0
    if (!isActive) continue

    // แจ้งเตือนใกล้หมดอายุ (≤ 7 วัน)
    if (daysLeft <= 7) {
      const { data: exists } = await supabase
        .from('notifications')
        .select('id')
        .eq('user_id', userId)
        .eq('related_id', mp.id)
        .eq('type', 'package_expiring')
        .gte('created_at', todayISO)
        .maybeSingle()

      if (!exists) {
        await supabase.from('notifications').insert({
          user_id: userId,
          type: 'package_expiring',
          title: 'แพ็กเกจใกล้หมดอายุ',
          message: `${mp.packages.name} จะหมดอายุ${daysLeft === 0 ? 'วันนี้' : `ใน ${daysLeft} วัน`}`,
          related_id: mp.id,
        })
      }
    }

    // แจ้งเตือนครั้งเหลือน้อย (≤ 2)
    if (mp.sessions_remaining <= 2) {
      const { data: exists } = await supabase
        .from('notifications')
        .select('id')
        .eq('user_id', userId)
        .eq('related_id', mp.id)
        .eq('type', 'low_sessions')
        .gte('created_at', todayISO)
        .maybeSingle()

      if (!exists) {
        await supabase.from('notifications').insert({
          user_id: userId,
          type: 'low_sessions',
          title: 'ครั้งเหลือน้อย',
          message: `${mp.packages.name} เหลือเพียง ${mp.sessions_remaining} ครั้ง กรุณาซื้อแพ็กเกจเพิ่ม`,
          related_id: mp.id,
        })
      }
    }
  }
}

export function useMemberPackages() {
  const [memberPackages, setMemberPackages] = useState<MemberPackage[]>([])
  const [loading, setLoading] = useState(true)

  const fetchMemberPackages = async (userId?: string) => {
    const id = userId ?? (await supabase.auth.getUser()).data.user?.id
    if (!id) {
      setLoading(false)
      return
    }

    const { data, error } = await supabase
      .from('member_packages')
      .select(`
        *,
        packages (
          name, description, price,
          session_count, validity_days
        )
      `)
      .eq('user_id', id)
      .order('purchased_at', { ascending: false })

    if (!error && data) {
      setMemberPackages(data as MemberPackage[])
      // ตรวจสอบและสร้าง notification อัตโนมัติ
      createPackageAlerts(id, data as MemberPackage[])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchMemberPackages()
  }, [])

  const buyPackage = async (pkg: Package) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Not logged in' }

    const expires = new Date()
    expires.setDate(expires.getDate() + pkg.validity_days)
    // ใช้ local date components เพื่อป้องกัน UTC offset ทำให้วันคลาด
    const yyyy = expires.getFullYear()
    const mm   = String(expires.getMonth() + 1).padStart(2, '0')
    const dd   = String(expires.getDate()).padStart(2, '0')

    const { data: mpData, error } = await supabase
      .from('member_packages')
      .insert({
        user_id: user.id,
        package_id: pkg.id,
        sessions_remaining: pkg.session_count,
        expires_at: `${yyyy}-${mm}-${dd}`
      })
      .select()
      .single()

    if (!error && mpData) {
      // บันทึก payment record อัตโนมัติ
      await supabase.from('payments').insert({
        user_id: user.id,
        member_package_id: mpData.id,
        amount: pkg.price,
        description: `ซื้อ ${pkg.name} (${pkg.session_count} ครั้ง)`,
        status: 'paid',
        payment_method: 'cash',
      })
      await fetchMemberPackages(user.id)
    }
    return { error }
  }

  const activePackage = memberPackages.find(mp => {
    const [y, m, d] = mp.expires_at.split('-').map(Number)
    const notExpired = new Date(y, m - 1, d, 23, 59, 59) >= new Date()
    const hasSession = mp.sessions_remaining > 0
    return notExpired && hasSession
  }) ?? null

  return { memberPackages, loading, buyPackage, activePackage }
}