import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type Payment = {
  id: string
  user_id: string
  member_package_id: string | null
  amount: number
  description: string | null
  status: 'paid' | 'pending' | 'refunded'
  payment_method: 'cash' | 'transfer' | 'card'
  reference: string | null
  created_at: string
}

export function usePayments() {
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)

  const fetchPayments = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    const { data, error } = await supabase
      .from('payments')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (!error && data) setPayments(data as Payment[])
    setLoading(false)
  }

  useEffect(() => { fetchPayments() }, [])

  const addPayment = async (params: {
    amount: number
    description: string
    member_package_id?: string
    payment_method?: 'cash' | 'transfer' | 'card'
    status?: 'paid' | 'pending' | 'refunded'
    reference?: string
  }) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Not logged in' }

    const { error } = await supabase.from('payments').insert({
      user_id: user.id,
      status: 'paid',
      payment_method: 'cash',
      ...params,
    })

    if (!error) fetchPayments()
    return { error }
  }

  const totalPaid = payments
    .filter(p => p.status === 'paid')
    .reduce((sum, p) => sum + p.amount, 0)

  return { payments, loading, addPayment, totalPaid, refetch: fetchPayments }
}

// สำหรับ Admin ดูทุก payment
export function useAllPayments() {
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from('payments')
        .select('*, profiles(full_name)')
        .order('created_at', { ascending: false })
        .limit(500)
      if (data) setPayments(data as Payment[])
      setLoading(false)
    }
    fetch()
  }, [])

  return { payments, loading }
}
