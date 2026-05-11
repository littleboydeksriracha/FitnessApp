import { useEffect, useState } from 'react'
import { supabase } from "../lib/supabase"

export type Booking = {
  id: string
  user_id: string
  trainer_id: string | null
  member_package_id: string | null
  scheduled_at: string | null
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled'
  note: string | null
  booked_at: string
  trainers?: {
    full_name: string
    specialty: string | null
  }
  member_packages?: {
    sessions_remaining: number
    expires_at: string
  }
}

export function useBookings() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchBookings()
  }, [])

  const fetchBookings = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    const { data, error } = await supabase
      .from('bookings')
      .select(`
        *,
        trainers ( full_name, specialty ),
        member_packages ( sessions_remaining, expires_at )
      `)
      .eq('user_id', user.id)
      .order('scheduled_at', { ascending: true })

    if (!error && data) setBookings(data as Booking[])
    setLoading(false)
  }

  const createBooking = async (params: {
    trainer_id: string
    member_package_id?: string  // optional แล้ว
    scheduled_at: string
    note?: string
  }) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Not logged in' }

    const { error } = await supabase
      .from('bookings')
      .insert({
        user_id: user.id,
        ...params,
        status: 'pending'
      })

    if (!error) {
      fetchBookings()

      // หัก session จาก package ทันทีที่จอง
      if (params.member_package_id) {
        const { data: mp } = await supabase
          .from('member_packages')
          .select('sessions_remaining')
          .eq('id', params.member_package_id)
          .single()
        if (mp && mp.sessions_remaining > 0) {
          await supabase
            .from('member_packages')
            .update({ sessions_remaining: mp.sessions_remaining - 1 })
            .eq('id', params.member_package_id)
        }
      }

      // หา auth user_id ของเทรนเนอร์จากตาราง trainers (trainer_id ใน bookings = trainers.id ไม่ใช่ auth uid)
      const [{ data: trainerRow }, { data: profile }] = await Promise.all([
        supabase.from('trainers').select('user_id').eq('id', params.trainer_id).single(),
        supabase.from('profiles').select('full_name').eq('id', user.id).single(),
      ])

      const trainerUserId = trainerRow?.user_id
      if (trainerUserId) {
        const memberName = profile?.full_name ?? 'สมาชิก'
        const scheduledDate = params.scheduled_at
          ? new Date(params.scheduled_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
          : ''

        await supabase.from('notifications').insert({
          user_id: trainerUserId,
          type: 'booking_reminder',
          title: 'มีการจองใหม่',
          message: `${memberName} ได้จองเซสชั่นวันที่ ${scheduledDate}${params.note ? ` · "${params.note}"` : ''}`,
          is_read: false,
          related_id: user.id,
        })
      }
    }
    return { error }
  }

  const cancelBooking = async (bookingId: string) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Not logged in' }

    const booking = bookings.find(b => b.id === bookingId)

    const { error } = await supabase
      .from('bookings')
      .update({ status: 'cancelled' })
      .eq('id', bookingId)
      .eq('user_id', user.id)

    if (!error) {
      fetchBookings()
      // คืน session กลับเมื่อยกเลิก
      if (booking?.member_package_id) {
        const { data: mp } = await supabase
          .from('member_packages')
          .select('sessions_remaining')
          .eq('id', booking.member_package_id)
          .single()
        if (mp) {
          await supabase
            .from('member_packages')
            .update({ sessions_remaining: mp.sessions_remaining + 1 })
            .eq('id', booking.member_package_id)
        }
      }
    }
    return { error }
  }

  const upcomingBookings = bookings.filter(
    b => b.status === 'pending' || b.status === 'confirmed'
  )
  const pastBookings = bookings.filter(
    b => b.status === 'completed' || b.status === 'cancelled'
  )

  return {
    bookings,
    upcomingBookings,
    pastBookings,
    loading,
    createBooking,
    cancelBooking,
    refetch: fetchBookings
  }
}