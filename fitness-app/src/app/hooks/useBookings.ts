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
    if (!user) return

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

    if (!error) fetchBookings()
    return { error }
  }

  const cancelBooking = async (bookingId: string) => {
    const { error } = await supabase
      .from('bookings')
      .update({ status: 'cancelled' })
      .eq('id', bookingId)
      .eq('user_id', (await supabase.auth.getUser()).data.user?.id ?? '')

    if (!error) fetchBookings()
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