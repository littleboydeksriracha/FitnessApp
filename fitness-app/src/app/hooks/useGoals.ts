import { useEffect, useState } from 'react'
import { supabase } from "../lib/supabase";
import { Goal } from "../lib/goalAnalysis";

export function useGoals() {
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setLoading(false)
        return
      }
      setUserId(user.id)
      await fetchGoals(user.id)
    }
    init()
  }, [])

  const fetchGoals = async (uid?: string) => {
    const id = uid ?? userId
    if (!id) return

    const { data, error } = await supabase
      .from('goals')
      .select('*')
      .eq('user_id', id)
      .order('created_at', { ascending: false })

    if (!error && data) setGoals(data)
    setLoading(false)
  }

  const addGoal = async (goal: Omit<Goal, 'id' | 'user_id' | 'created_at' | 'is_completed' | 'completed_at'>) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    console.log('Adding goal for user:', user.id) // debug

    const { error } = await supabase
      .from('goals')
      .insert({ ...goal, user_id: user.id })

    if (!error) fetchGoals(user.id)
    return { error }
  }

  const updateProgress = async (goalId: string, current_value: number) => {
    const { error } = await supabase
      .from('goals')
      .update({ current_value })
      .eq('id', goalId)

    if (!error) fetchGoals()
    return { error }
  }

  return { goals, loading, addGoal, updateProgress }
}