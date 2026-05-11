'use client'
import { useEffect, useState } from 'react'
import { supabase } from "../lib/supabase";

export type WeightEntry = {
  id: string
  user_id: string
  weight_kg: number
  body_fat_pct: number | null
  muscle_mass_kg: number | null
  note: string | null
  recorded_at: string
}

export function useWeights() {
  const [weights, setWeights] = useState<WeightEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchWeights()
  }, [])

  const fetchWeights = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    const { data, error } = await supabase
      .from('weights')
      .select('*')
      .eq('user_id', user.id)
      .order('recorded_at', { ascending: true })

    if (!error && data) setWeights(data)
    setLoading(false)
  }

  const addWeight = async (entry: {
    weight_kg: number
    body_fat_pct?: number
    muscle_mass_kg?: number
    note?: string
  }) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Not logged in' }

    const { error } = await supabase
      .from('weights')
      .insert({
        user_id: user.id,
        ...entry,
        recorded_at: new Date().toISOString()
      })

    if (!error) fetchWeights()
    return { error }
  }

  const updateWeight = async (id: string, entry: {
    weight_kg: number
    body_fat_pct?: number | null
    muscle_mass_kg?: number | null
    note?: string | null
  }) => {
    const { error } = await supabase
      .from('weights')
      .update(entry)
      .eq('id', id)

    if (!error) await fetchWeights()
    return { error }
  }

  const deleteWeight = async (id: string) => {
    const { error } = await supabase
      .from('weights')
      .delete()
      .eq('id', id)

    if (!error) await fetchWeights()
    return { error }
  }

  const latest = weights[weights.length - 1] ?? null

  return { weights, loading, addWeight, updateWeight, deleteWeight, latest }
}