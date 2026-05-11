import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type Review = {
  id: string
  user_id: string
  trainer_id: string
  booking_id: string | null
  rating: number
  comment: string | null
  created_at: string
}

export function useMyReviews() {
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)

  const fetchReviews = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    const { data } = await supabase
      .from('reviews')
      .select('*')
      .eq('user_id', user.id)

    if (data) setReviews(data as Review[])
    setLoading(false)
  }

  useEffect(() => { fetchReviews() }, [])

  const submitReview = async (params: {
    trainer_id: string
    booking_id: string
    rating: number
    comment?: string
  }) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Not logged in' }

    const { error } = await supabase.from('reviews').upsert({
      user_id: user.id,
      ...params,
    }, { onConflict: 'user_id,booking_id' })

    if (!error) fetchReviews()
    return { error }
  }

  // ดูว่า booking นี้ review แล้วหรือยัง
  const hasReviewed = (bookingId: string) =>
    reviews.some(r => r.booking_id === bookingId)

  const getReview = (bookingId: string) =>
    reviews.find(r => r.booking_id === bookingId) ?? null

  return { reviews, loading, submitReview, hasReviewed, getReview, refetch: fetchReviews }
}

export function useTrainerReviews(trainerId: string | null) {
  const [reviews, setReviews] = useState<Review[]>([])
  const [avgRating, setAvgRating] = useState<number>(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!trainerId) { setLoading(false); return }

    const fetch = async () => {
      const { data } = await supabase
        .from('reviews')
        .select('*')
        .eq('trainer_id', trainerId)
        .order('created_at', { ascending: false })

      if (data) {
        setReviews(data as Review[])
        const avg = data.length > 0
          ? data.reduce((s, r) => s + r.rating, 0) / data.length
          : 0
        setAvgRating(Math.round(avg * 10) / 10)
      }
      setLoading(false)
    }
    fetch()
  }, [trainerId])

  return { reviews, avgRating, loading }
}
