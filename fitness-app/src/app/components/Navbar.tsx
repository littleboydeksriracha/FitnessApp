"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import toast from "react-hot-toast";
import NotificationBell from "./NotificationBell";

export default function Navbar() {
  const path = usePathname();
  const router = useRouter();

  const [user, setUser] = useState<any>(null);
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
          console.error('getUser error:', error.message)
        } else {
          setUser(data.user)
        }
      } catch (err) {
        console.error('Unexpected error:', err)
      } finally {
        setLoading(false)
      }
    }
    getUser()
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
      case "/booking":  return "การจอง"
      case "/goal":     return "Goal Tracking"
      case "/progress": return "ความคืบหน้า"
      case "/packages": return "แพ็กเกจ"
      case "/trainer":  return "Trainer Dashboard"
      case "/profile":  return "โปรไฟล์"
      case "/admin":    return "Admin Dashboard"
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
      toast.success("ออกจากระบบแล้ว 👋")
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
          <div className="text-sm text-gray-400">Loading...</div>
        ) : (
          <div className="flex items-center gap-3">

            {/* Avatar */}
            <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
              {user?.email?.charAt(0).toUpperCase() || "U"}
            </div>

            {/* Email */}
            <div className="text-sm text-gray-700 dark:text-gray-200">
              {user?.email || "Guest"}
            </div>

            {/* Logout */}
            <button
              onClick={handleLogout}
              disabled={logoutLoading}
              className={`ml-2 px-3 py-1 text-white rounded-lg text-sm transition
                ${logoutLoading
                  ? "bg-gray-400 cursor-not-allowed"
                  : "bg-red-500 hover:bg-red-600 active:scale-95"
                }`}
            >
              {logoutLoading ? "..." : "Logout"}
            </button>

          </div>
        )}
      </div>
    </div>
  )
}