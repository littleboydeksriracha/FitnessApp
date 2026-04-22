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

export function useMemberPackages() {
  const [memberPackages, setMemberPackages] = useState<MemberPackage[]>([])
  const [loading, setLoading] = useState(true)

  const fetchMemberPackages = async (userId?: string) => {
    const id = userId ?? (await supabase.auth.getUser()).data.user?.id
    if (!id) {
      setLoading(false)
      return
    }

    console.log('Fetching packages for user:', id)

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

    if (error) console.error('member_packages error:', error)
    if (!error && data) setMemberPackages(data as MemberPackage[])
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

    const { error } = await supabase
      .from('member_packages')
      .insert({
        user_id: user.id,
        package_id: pkg.id,
        sessions_remaining: pkg.session_count,
        expires_at: expires.toISOString().split('T')[0]
      })

    if (!error) await fetchMemberPackages(user.id)
    return { error }
  }

  const activePackage = memberPackages.find(mp => {
    const notExpired = new Date(mp.expires_at) >= new Date()
    const hasSession = mp.sessions_remaining > 0
    return notExpired && hasSession
  }) ?? null

  return { memberPackages, loading, buyPackage, activePackage }
}