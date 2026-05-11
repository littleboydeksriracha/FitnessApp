import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type WorkoutExercise = {
  id: string
  workout_log_id: string
  exercise_name: string
  sets: number | null
  reps: number | null
  weight_kg: number | null
  duration_min: number | null
  notes: string | null
}

export type WorkoutLog = {
  id: string
  user_id: string
  booking_id: string | null
  trainer_id: string | null
  title: string | null
  notes: string | null
  logged_at: string
  workout_exercises?: WorkoutExercise[]
  trainers?: { full_name: string | null; specialty?: string | null } | null
}

export function useWorkoutLogs() {
  const [logs, setLogs] = useState<WorkoutLog[]>([])
  const [loading, setLoading] = useState(true)

  const fetchLogs = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    const { data, error } = await supabase
      .from('workout_logs')
      .select('*, workout_exercises(*), trainers(full_name, specialty)')
      .eq('user_id', user.id)
      .order('logged_at', { ascending: false })
      .limit(50)

    if (!error && data) setLogs(data as WorkoutLog[])
    setLoading(false)
  }

  useEffect(() => { fetchLogs() }, [])

  const createLog = async (params: {
    title?: string
    notes?: string
    booking_id?: string
    trainer_id?: string
    exercises: { exercise_name: string; sets?: number; reps?: number; weight_kg?: number; duration_min?: number; notes?: string }[]
  }) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Not logged in' }

    const { data: logData, error: logError } = await supabase
      .from('workout_logs')
      .insert({
        user_id: user.id,
        title: params.title,
        notes: params.notes,
        booking_id: params.booking_id,
        trainer_id: params.trainer_id,
      })
      .select()
      .single()

    if (logError || !logData) return { error: logError }

    if (params.exercises.length > 0) {
      await supabase.from('workout_exercises').insert(
        params.exercises.map(ex => ({ ...ex, workout_log_id: logData.id }))
      )
    }

    fetchLogs()
    return { error: null, logId: logData.id }
  }

  // เทรนเนอร์ log exercises สำหรับ member ที่เทรนแล้ว
  const createLogForMember = async (params: {
    userId: string
    trainerId: string
    bookingId: string
    title?: string
    notes?: string
    exercises: { exercise_name: string; sets?: number; reps?: number; weight_kg?: number; duration_min?: number }[]
  }) => {
    const { data: logData, error: logError } = await supabase
      .from('workout_logs')
      .insert({
        user_id: params.userId,
        trainer_id: params.trainerId,
        booking_id: params.bookingId,
        title: params.title ?? 'Workout Session',
        notes: params.notes,
      })
      .select()
      .single()

    if (logError || !logData) return { error: logError }

    if (params.exercises.length > 0) {
      await supabase.from('workout_exercises').insert(
        params.exercises.map(ex => ({ ...ex, workout_log_id: logData.id }))
      )
    }
    return { error: null }
  }

  const deleteLog = async (logId: string) => {
    // workout_exercises has ON DELETE CASCADE from workout_logs — no need to delete separately
    const { error } = await supabase.from('workout_logs').delete().eq('id', logId)
    if (!error) await fetchLogs()
    return { error }
  }

  const updateLog = async (logId: string, params: {
    title?: string
    notes?: string
    exercises: { exercise_name: string; sets?: number; reps?: number; weight_kg?: number }[]
  }) => {
    // 1. update log header
    const { error: logError } = await supabase
      .from('workout_logs')
      .update({ title: params.title ?? null, notes: params.notes ?? null })
      .eq('id', logId)

    if (logError) return { error: logError }

    // 2. ลบท่าเดิม — ถ้า delete ไม่สำเร็จ หยุดทันที ไม่ insert ซ้ำ
    const { error: delError } = await supabase
      .from('workout_exercises')
      .delete()
      .eq('workout_log_id', logId)

    if (delError) return { error: delError }

    // 3. insert ท่าใหม่
    if (params.exercises.length > 0) {
      const { error: insError } = await supabase
        .from('workout_exercises')
        .insert(params.exercises.map(ex => ({ ...ex, workout_log_id: logId })))

      if (insError) return { error: insError }
    }

    await fetchLogs()
    return { error: null }
  }

  return { logs, loading, createLog, updateLog, deleteLog, createLogForMember, refetch: fetchLogs }
}
