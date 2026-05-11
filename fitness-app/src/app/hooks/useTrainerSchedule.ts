import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type TrainerAvailability = {
  id: string
  trainer_id: string
  day_of_week: number // 0=อาทิตย์, 1=จันทร์ ... 6=เสาร์
  start_time: string  // "HH:MM"
  end_time: string    // "HH:MM"
  is_active: boolean
}

export const DAY_NAMES = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์']
export const DAY_NAMES_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']

// สำหรับเทรนเนอร์จัดการตารางของตัวเองหรือโค้ชที่เลือก
export function useMyTrainerSchedule(targetTrainerId?: string | null) {
  const [availability, setAvailability] = useState<TrainerAvailability[]>([])
  const [trainerId, setTrainerId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchAvailability = async (tId: string) => {
    const { data } = await supabase
      .from('trainer_availability')
      .select('*')
      .eq('trainer_id', tId)
      .eq('is_active', true)
      .order('day_of_week')
      .order('start_time')

    if (data) setAvailability(data as TrainerAvailability[])
    setLoading(false)
  }

  useEffect(() => {
    setLoading(true)
    setAvailability([])

    if (targetTrainerId) {
      setTrainerId(targetTrainerId)
      fetchAvailability(targetTrainerId)
      return
    }

    // default: ค้นหา trainer record ของ user ที่ login อยู่
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      const { data: trainer } = await supabase
        .from('trainers')
        .select('id')
        .eq('user_id', user.id)
        .single()

      if (!trainer) { setLoading(false); return }
      setTrainerId(trainer.id)
      await fetchAvailability(trainer.id)
    }
    init()
  }, [targetTrainerId])

  const addSlot = async (dayOfWeek: number, startTime: string, endTime: string) => {
    const tid = targetTrainerId ?? trainerId
    if (!tid) return { error: 'No trainer record' }

    const { error } = await supabase.from('trainer_availability').insert({
      trainer_id: tid,
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
    })

    if (!error) fetchAvailability(tid)
    return { error }
  }

  const removeSlot = async (slotId: string) => {
    const tid = targetTrainerId ?? trainerId
    const { error } = await supabase
      .from('trainer_availability')
      .update({ is_active: false })
      .eq('id', slotId)

    if (!error && tid) fetchAvailability(tid)
    return { error }
  }

  const availableByDay = (day: number) =>
    availability.filter(a => a.day_of_week === day)

  return { availability, trainerId, loading, addSlot, removeSlot, availableByDay }
}

// สำหรับ member ดูตารางว่างของเทรนเนอร์ที่เลือก
export function useTrainerAvailability(trainerId: string | null) {
  const [availability, setAvailability] = useState<TrainerAvailability[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!trainerId) { setAvailability([]); return }
    setLoading(true)

    supabase
      .from('trainer_availability')
      .select('*')
      .eq('trainer_id', trainerId)
      .eq('is_active', true)
      .order('day_of_week')
      .order('start_time')
      .then(({ data }) => {
        if (data) setAvailability(data as TrainerAvailability[])
        setLoading(false)
      })
  }, [trainerId])

  const availableDays = Array.from(new Set(availability.map(a => a.day_of_week)))

  const slotsForDay = (day: number) =>
    availability.filter(a => a.day_of_week === day)

  const hasAvailability = availability.length > 0

  return { availability, availableDays, slotsForDay, hasAvailability, loading }
}
