import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type Trainer = {
  id: string
  user_id: string
  full_name: string
  specialty: string | null
  bio: string | null
  experience_years: number
  is_active: boolean
}

export function useTrainers() {
  const [trainers, setTrainers] = useState<Trainer[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchTrainers = async () => {
      const { data, error } = await supabase
        .from('trainers')
        .select('*')
        .eq('is_active', true)
        .order('full_name')

      if (!error && data) setTrainers(data)
      setLoading(false)
    }
    fetchTrainers()
  }, [])

  return { trainers, loading }
}