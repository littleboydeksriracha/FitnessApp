"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { supabase } from "../lib/supabase";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [loading, setLoading] = useState(true)
  const [authed, setAuthed] = useState(false)

  const isPublic = pathname === '/login' || pathname === '/register'

  useEffect(() => {
    if (isPublic) {
      setLoading(false)
      return
    }

    const checkUser = async () => {
      const { data } = await supabase.auth.getSession()
      if (!data.session) {
        router.replace("/login")
      } else {
        setAuthed(true)
      }
      setLoading(false)
    }

    checkUser()

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      const path = window.location.pathname
      if (path === '/login' || path === '/register') return
      if (!session) {
        setAuthed(false)
        router.replace("/login")
      } else {
        setAuthed(true)
      }
    })

    return () => listener.subscription.unsubscribe()
  }, [pathname])

  // หน้า public แสดงเลย ไม่มี Sidebar/Navbar
  if (isPublic) {
    return <>{children}</>
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        🔒 Checking authentication...
      </div>
    )
  }

  if (!authed) return null

  // หน้าที่ต้อง login — แสดง Sidebar + Navbar
  return (
    <div className="flex w-full min-h-screen">
      <aside className="w-64 hidden md:block border-r border-gray-200 dark:border-gray-700">
        <Sidebar />
      </aside>
      <div className="flex-1 flex flex-col">
        <header className="border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
          <Navbar />
        </header>
        <main className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-900">
          {children}
        </main>
      </div>
    </div>
  )
}