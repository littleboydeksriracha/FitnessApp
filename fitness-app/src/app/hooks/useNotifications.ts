import { useEffect, useState } from 'react'
import { supabase } from "../lib/supabase"

export type Notification = {
  id: string
  user_id: string
  type: 'booking_confirmed' | 'booking_cancelled' | 'booking_reminder' | 'package_expiring'
  title: string
  message: string
  is_read: boolean
  related_id: string | null
  created_at: string
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null
    let mounted = true

    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || !mounted) {
        setLoading(false)
        return
      }

      await fetchNotifications(user.id)
      await supabase.removeAllChannels()

      if (!mounted) return

      channel = supabase
        .channel(`notifications_${user.id}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.id}`
          },
          (payload) => {
            if (mounted) {
              setNotifications(prev => [payload.new as Notification, ...prev])
            }
          }
        )

      await channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') console.log('Realtime connected')
        if (status === 'CHANNEL_ERROR') console.error('Realtime error')
      })
    }

    init()

    return () => {
      mounted = false
      if (channel) supabase.removeChannel(channel)
    }
  }, [])

  const fetchNotifications = async (userId: string) => {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20)

    if (!error && data) setNotifications(data)
    setLoading(false)
  }

  const markAsRead = async (notificationId: string) => {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)

    setNotifications(prev =>
      prev.map(n => n.id === notificationId ? { ...n, is_read: true } : n)
    )
  }

  const markAllAsRead = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false)

    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
  }

  // ✅ ลบทั้งหมด
  const deleteAll = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    await supabase
      .from('notifications')
      .delete()
      .eq('user_id', user.id)

    setNotifications([])
  }

  const unreadCount = notifications.filter(n => !n.is_read).length

  return { notifications, loading, unreadCount, markAsRead, markAllAsRead, deleteAll }
}