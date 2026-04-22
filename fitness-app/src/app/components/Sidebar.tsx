"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function Sidebar() {
  const path = usePathname();
  const [role, setRole] = useState<string>('member')

  useEffect(() => {
    const checkRole = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single()

      if (profile?.role) setRole(profile.role)
    }
    checkRole()
  }, [])

  const menu = [
    { name: "ภาพรวม",        icon: "🏠", path: "/",         show: true },
    { name: "ข้อมูลส่วนตัว", icon: "👤", path: "/profile",  show: true },
    { name: "ซื้อแพ็กเกจ",   icon: "🎟️", path: "/packages", show: true },
    { name: "จองคลาส",       icon: "📆", path: "/booking",  show: true },
    { name: "เป้าหมาย",      icon: "🎯", path: "/goal",     show: true },
    { name: "ความคืบหน้า",   icon: "📊", path: "/progress", show: true },
    { name: "เทรนเนอร์",     icon: "🏋️", path: "/trainer",  show: role === 'trainer' || role === 'admin' },
    { name: "จัดการระบบ",    icon: "⚙️", path: "/admin",    show: role === 'admin' },
  ]

  return (
    <div className="h-full p-4">

      {/* Logo */}
      <div className="mb-6">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center flex-shrink-0">
            <span className="text-white text-sm font-bold">F</span>
          </div>
          <div>
            <h1 className="text-base font-bold text-gray-800 dark:text-white leading-tight">
              Fitness App
            </h1>
            <p className="text-xs text-gray-400">ระบบจัดการฟิตเนส</p>
          </div>
        </div>
      </div>

      {/* เมนูหลัก */}
      <p className="text-xs text-gray-400 font-medium mb-2 px-2 uppercase tracking-wide">เมนูหลัก</p>
      <div className="flex flex-col gap-1 mb-5">
        {menu.filter(item => item.show && item.path !== '/admin' && item.path !== '/trainer').map((item) => (
          <Link key={item.path} href={item.path}>
            <div className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition text-sm
              ${path === item.path
                ? "bg-blue-500 text-white font-medium"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
              }`}
            >
              <span className="text-base w-5 text-center">{item.icon}</span>
              <span>{item.name}</span>
            </div>
          </Link>
        ))}
      </div>

      {/* เมนูจัดการ — Trainer / Admin */}
      {(role === 'trainer' || role === 'admin') && (
        <>
          <p className="text-xs text-gray-400 font-medium mb-2 px-2 uppercase tracking-wide">จัดการ</p>
          <div className="flex flex-col gap-1">
            {menu.filter(item => item.show && (item.path === '/trainer' || item.path === '/admin')).map((item) => (
              <Link key={item.path} href={item.path}>
                <div className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition text-sm
                  ${path === item.path
                    ? "bg-blue-500 text-white font-medium"
                    : "text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                  }`}
                >
                  <span className="text-base w-5 text-center">{item.icon}</span>
                  <span>{item.name}</span>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  )
}