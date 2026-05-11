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
      if (!user) { setLoading(false); return }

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

    if (!error && trainerId) {
      fetchBookings(trainerId)

      if (status === 'confirmed' || status === 'cancelled') {
        const booking = bookings.find(b => b.id === bookingId)
        if (booking) {
          const { data: { user } } = await supabase.auth.getUser()
          const { data: trainerProfile } = await supabase
            .from('profiles')
            .select('full_name')
            .eq('id', user?.id)
            .single()

          const trainerName = trainerProfile?.full_name ?? 'เทรนเนอร์'
          const scheduledDate = booking.scheduled_at
            ? new Date(booking.scheduled_at).toLocaleDateString('th-TH', {
                day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
              })
            : ''

          const isConfirm = status === 'confirmed'
          await supabase.from('notifications').insert({
            user_id: booking.user_id,
            type: isConfirm ? 'booking_confirmed' : 'booking_cancelled',
            title: isConfirm ? 'นัดได้รับการยืนยัน' : 'นัดถูกยกเลิก',
            message: isConfirm
              ? `${trainerName} ยืนยันนัดหมายวันที่ ${scheduledDate} แล้ว`
              : `${trainerName} ยกเลิกนัดหมายวันที่ ${scheduledDate}`,
            is_read: false,
            related_id: bookingId,
          })

          // คืน session กลับเมื่อ trainer ยกเลิก
          if (!isConfirm && booking.member_package_id) {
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
      }
    }
    return { error }
  }

  // บันทึกผลหลังเทรน
  const completeSession = async (params: {
    bookingId: string
    userId: string
    memberPackageId?: string | null
    weight_kg?: number
    body_fat_pct?: number
    muscle_mass_kg?: number
    note?: string
  }) => {
    // 1. บันทึกน้ำหนักใหม่ — เฉพาะเมื่อ trainer กรอกข้อมูลจริง
    if (params.weight_kg !== undefined && !isNaN(params.weight_kg)) {
      await supabase.from('weights').insert({
        user_id: params.userId,
        weight_kg: params.weight_kg,
        body_fat_pct: params.body_fat_pct,
        muscle_mass_kg: params.muscle_mass_kg,
        note: params.note,
        recorded_at: new Date().toISOString()
      })
    }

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