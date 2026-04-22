import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type TrainerBooking = {
  id: string
  user_id: string
  trainer_id: string
  member_package_id: string | null
  scheduled_at: string | null
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled'
  note: string | null
  booked_at: string
  profiles?: {
    full_name: string | null
    phone: string | null
    weight_kg: number | null
  }
  member_packages?: {
    sessions_remaining: number
    expires_at: string
  } | null
}

export function useTrainerBookings() {
  const [bookings, setBookings] = useState<TrainerBooking[]>([])
  const [trainerId, setTrainerId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // หา trainer record ของ user นี้
      const { data: trainer } = await supabase
        .from('trainers')
        .select('id')
        .eq('user_id', user.id)
        .single()

      if (!trainer) {
        setLoading(false)
        return
      }

      setTrainerId(trainer.id)
      await fetchBookings(trainer.id)
    }

    init()
  }, [])

 const fetchBookings = async (tId: string) => {
  const { data, error } = await supabase
    .from('bookings')
    .select(`
      *,
      profiles ( full_name, phone, weight_kg ),
      member_packages ( sessions_remaining, expires_at )
    `)
    .eq('trainer_id', tId)
    .order('scheduled_at', { ascending: true })

  if (error) {
    console.error('fetchBookings error:', error)
    setLoading(false)
    return
  }
  if (data) setBookings(data as TrainerBooking[])
  setLoading(false)
}
  // อัปเดตสถานะ booking
  const updateStatus = async (
    bookingId: string,
    status: 'confirmed' | 'completed' | 'cancelled'
  ) => {
    const { error } = await supabase
      .from('bookings')
      .update({ status })
      .eq('id', bookingId)

    if (!error && trainerId) fetchBookings(trainerId)
    return { error }
  }

  // บันทึกผลหลังเทรน
  const completeSession = async (params: {
    bookingId: string
    userId: string
    weight_kg: number
    body_fat_pct?: number
    muscle_mass_kg?: number
    note?: string
  }) => {
    // 1. บันทึกน้ำหนักใหม่
    await supabase.from('weights').insert({
      user_id: params.userId,
      weight_kg: params.weight_kg,
      body_fat_pct: params.body_fat_pct,
      muscle_mass_kg: params.muscle_mass_kg,
      note: params.note,
      recorded_at: new Date().toISOString()
    })

    // 2. เปลี่ยนสถานะ booking เป็น completed + บันทึก note
    await supabase.from('bookings').update({
      status: 'completed',
      note: params.note
    }).eq('id', params.bookingId)

    if (trainerId) fetchBookings(trainerId)
  }

  // แยกตามวันนี้
  const todayBookings = bookings.filter(b => {
    if (!b.scheduled_at) return false
    const today = new Date().toDateString()
    return new Date(b.scheduled_at).toDateString() === today
  })

  const upcomingBookings = bookings.filter(b =>
    b.status === 'pending' || b.status === 'confirmed'
  )

  return {
    bookings,
    todayBookings,
    upcomingBookings,
    loading,
    updateStatus,
    completeSession
  }
}