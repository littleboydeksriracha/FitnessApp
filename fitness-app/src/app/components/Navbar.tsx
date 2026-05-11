"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import toast from "react-hot-toast";
import NotificationBell from "./NotificationBell";

export default function Navbar() {
  const path = usePathname();
  const router = useRouter();

  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [logoutLoading, setLogoutLoading] = useState(false);

  useEffect(() => {
    const getUser = async () => {
      try {
        const { data, error } = await supabase.auth.getUser()
        if (error) {
          if (error.message.includes('Auth session missing')) {
            router.replace('/login')
            return
          }
        } else {
          setUser(data.user)
          const { data: profile } = await supabase
            .from('profiles')
            .select('avatar_url')
            .eq('id', data.user.id)
            .single()
          if (profile?.avatar_url) setAvatarUrl(profile.avatar_url)
        }
      } catch {
        // silently redirect on unexpected auth error
        router.replace('/login')
      } finally {
        setLoading(false)
      }
    }
    getUser()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        router.replace("/login")
      } else {
        setUser(session.user)
      }
    })
    return () => listener.subscription.unsubscribe()
  }, [router])

  const getTitle = () => {
    switch (path) {
      case "/":         return "Dashboard"
      case "/checkin":  return "Check-in"
      case "/booking":  return "การจอง"
      case "/workout":  return "Workout Log"
      case "/goal":     return "Goal Tracking"
      case "/progress": return "ความคืบหน้า"
      case "/packages": return "แพ็กเกจ"
      case "/payment":  return "การชำระเงิน"
      case "/trainer":  return "Trainer Dashboard"
      case "/profile":  return "โปรไฟล์"
      case "/admin":    return "Admin Dashboard"
      case "/report":   return "รายงาน"
      default:          return "Fitness CRM"
    }
  }

  const handleLogout = async () => {
    if (logoutLoading) return
    setLogoutLoading(true)
    const { error } = await supabase.auth.signOut()
    if (error) {
      toast.error("Logout ไม่สำเร็จ")
    } else {
      toast.success("ออกจากระบบแล้ว")
      setUser(null)
      router.replace("/login")
    }
    setLogoutLoading(false)
  }

  return (
    <div className="flex justify-between items-center px-6 py-4 border-b bg-white dark:bg-gray-900">

      {/* Title */}
      <h2 className="text-xl font-semibold text-gray-800 dark:text-white">
        {getTitle()}
      </h2>

      {/* Right */}
      <div className="flex items-center gap-4">

        {/* Notification */}
        <NotificationBell />

        {/* User */}
        {loading ? (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse" />
            <div className="w-24 h-4 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
          </div>
        ) : (
          <div className="flex items-center gap-3">

            {/* Avatar + Email → link to profile */}
            <a href="/profile" className="flex items-center gap-2.5 hover:opacity-80 transition">
              <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover"
                    onError={() => setAvatarUrl(null)} />
                ) : (
                  <div className="w-full h-full bg-blue-500 flex items-center justify-center text-white text-sm font-medium">
                    {user?.email?.charAt(0).toUpperCase() || "U"}
                  </div>
                )}
              </div>
              <span className="text-sm text-gray-700 dark:text-gray-200 hidden sm:block">
                {user?.email || "Guest"}
              </span>
            </a>

            {/* Logout */}
            <button
              onClick={handleLogout}
              disabled={logoutLoading}
              className={`ml-1 px-3 py-1 rounded-lg text-sm transition
                ${logoutLoading
                  ? "bg-gray-300 text-gray-400 cursor-not-allowed"
                  : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 active:scale-95"
                }`}
            >
              {logoutLoading ? "..." : "ออกจากระบบ"}
            </button>

          </div>
        )}
      </div>
    </div>
  )
}