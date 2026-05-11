import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type Checkin = {
  id: string
  user_id: string
  booking_id: string | null
  checked_in_at: string
  type: 'gym' | 'class'
  notes: string | null
}

export function useCheckins() {
  const [checkins, setCheckins] = useState<Checkin[]>([])
  const [loading, setLoading] = useState(true)

  const fetchCheckins = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    const { data } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', user.id)
      .order('checked_in_at', { ascending: false })

    if (data) setCheckins(data as Checkin[])
    setLoading(false)
  }

  useEffect(() => { fetchCheckins() }, [])

  const checkIn = async (params?: {
    type?: 'gym' | 'class'
    booking_id?: string
    notes?: string
  }) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Not logged in' }

    const { error } = await supabase.from('checkins').insert({
      user_id: user.id,
      type: params?.type ?? 'gym',
      booking_id: params?.booking_id,
      notes: params?.notes,
    })

    if (!error) fetchCheckins()
    return { error }
  }

  const todayCheckins = checkins.filter(c => {
    const today = new Date().toDateString()
    return new Date(c.checked_in_at).toDateString() === today
  })

  const checkedInToday = todayCheckins.length > 0

  const totalThisMonth = checkins.filter(c => {
    const now = new Date()
    const d = new Date(c.checked_in_at)
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }).length

  return {
    checkins,
    todayCheckins,
    checkedInToday,
    totalThisMonth,
    loading,
    checkIn,
    refetch: fetchCheckins,
  }
}
