"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  LayoutDashboard, MapPin, CalendarDays, Dumbbell, TrendingUp,
  Target, Package, Receipt, FileText, User, Users, ShieldCheck, ChevronRight,
} from "lucide-react";

type MenuItem = { name: string; path: string; icon: React.ReactNode };

const USER_MENU: MenuItem[] = [
  { name: "ภาพรวม",       path: "/",         icon: <LayoutDashboard size={18} /> },
  { name: "เช็คอิน",       path: "/checkin",  icon: <MapPin size={18} /> },
  { name: "จองคลาส",      path: "/booking",  icon: <CalendarDays size={18} /> },
  { name: "บันทึกเทรน",   path: "/workout",  icon: <Dumbbell size={18} /> },
  { name: "ความคืบหน้า",  path: "/progress", icon: <TrendingUp size={18} /> },
  { name: "เป้าหมาย",     path: "/goal",     icon: <Target size={18} /> },
  { name: "แพ็กเกจ",      path: "/packages", icon: <Package size={18} /> },
  { name: "การชำระเงิน",  path: "/payment",  icon: <Receipt size={18} /> },
  { name: "รายงาน",       path: "/report",   icon: <FileText size={18} /> },
  { name: "โปรไฟล์",      path: "/profile",  icon: <User size={18} /> },
];

const TRAINER_MENU: MenuItem[] = [
  { name: "Trainer Hub",  path: "/trainer",  icon: <Users size={18} /> },
];

const ADMIN_MENU: MenuItem[] = [
  { name: "จัดการระบบ",   path: "/admin",    icon: <ShieldCheck size={18} /> },
];

export default function Sidebar() {
  const path = usePathname();
  const [role, setRole] = useState<"member" | "trainer" | "admin">("member");

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      supabase.from("profiles").select("role").eq("id", user.id).single().then(({ data }) => {
        if (data?.role) setRole(data.role as "member" | "trainer" | "admin");
      });
    });
  }, []);

  const NavItem = ({
    item,
    activeColor = "blue",
  }: {
    item: MenuItem;
    activeColor?: "blue" | "purple" | "red";
  }) => {
    const active = path === item.path;

    const colorMap = {
      blue: {
        row: "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300",
        bar: "bg-blue-600",
        icon: "text-blue-600 dark:text-blue-400",
        arrow: "text-blue-400",
      },
      purple: {
        row: "bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300",
        bar: "bg-purple-600",
        icon: "text-purple-600 dark:text-purple-400",
        arrow: "text-purple-400",
      },
      red: {
        row: "bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300",
        bar: "bg-red-600",
        icon: "text-red-600 dark:text-red-400",
        arrow: "text-red-400",
      },
    };

    const c = colorMap[activeColor];

    return (
      <Link href={item.path}>
        <div
          className={`relative flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all text-sm group
            ${active
              ? c.row
              : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white"
            }`}
        >
          {active && (
            <div className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 ${c.bar} rounded-r-full`} />
          )}
          <div className="flex items-center gap-3 ml-0.5">
            <span className={active ? c.icon : "text-gray-400 dark:text-gray-500 group-hover:text-gray-600 dark:group-hover:text-gray-300"}>
              {item.icon}
            </span>
            <span className="font-medium">{item.name}</span>
          </div>
          {active && <ChevronRight size={13} className={`${c.arrow} opacity-70`} />}
        </div>
      </Link>
    );
  };

  return (
    <div className="h-full flex flex-col px-3 py-5">

      {/* Logo */}
      <div className="mb-5 px-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0 shadow-sm">
            <Dumbbell size={16} className="text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-gray-900 dark:text-white leading-tight tracking-tight">FitPro</h1>
            <p className="text-xs text-gray-400">Fitness App</p>
          </div>
        </div>
      </div>

      {/* Scrollable menu area */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-5">

        {/* ── USER SECTION ── */}
        <div>
          <div className="flex items-center gap-2 mb-2 px-3">
            <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-widest">เมนูหลัก</p>
          </div>
          <div className="flex flex-col gap-0.5">
            {USER_MENU.map((item) => (
              <NavItem key={item.path} item={item} activeColor="blue" />
            ))}
          </div>
        </div>

        {/* ── TRAINER SECTION ── shown for trainer & admin */}
        {(role === "trainer" || role === "admin") && (
          <>
            <div className="mx-3 border-t border-gray-200 dark:border-gray-700" />
            <div>
              <div className="flex items-center gap-2 mb-2 px-3">
                <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-widest">Trainer</p>
                <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded font-semibold bg-purple-100 dark:bg-purple-900/40 text-purple-500">
                  TRAINER
                </span>
              </div>

              {/* Trainer identity card */}
              <div className="mx-1 mb-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0">
                  <Users size={14} className="text-white" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white leading-tight">Trainer Hub</p>
                  <p className="text-[10px] text-purple-200">จัดการตาราง & นัดหมาย</p>
                </div>
              </div>

              <div className="flex flex-col gap-0.5">
                {TRAINER_MENU.map((item) => (
                  <NavItem key={item.path} item={item} activeColor="purple" />
                ))}
              </div>
            </div>
          </>
        )}

        {/* ── ADMIN SECTION ── shown for admin only */}
        {role === "admin" && (
          <>
            <div className="mx-3 border-t border-gray-200 dark:border-gray-700" />
            <div>
              <div className="flex items-center gap-2 mb-2 px-3">
                <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-widest">Admin</p>
                <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded font-semibold bg-red-100 dark:bg-red-900/40 text-red-500">
                  ADMIN
                </span>
              </div>

              {/* Admin identity card */}
              <div className="mx-1 mb-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0">
                  <ShieldCheck size={14} className="text-white" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white leading-tight">Admin Panel</p>
                  <p className="text-[10px] text-red-200">จัดการระบบทั้งหมด</p>
                </div>
              </div>

              <div className="flex flex-col gap-0.5">
                {ADMIN_MENU.map((item) => (
                  <NavItem key={item.path} item={item} activeColor="red" />
                ))}
              </div>
            </div>
          </>
        )}

      </div>

      {/* Role badge at bottom */}
      <div className="mt-4 px-3">
        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg
          ${role === "trainer" ? "bg-purple-50 dark:bg-purple-900/20"
            : role === "admin" ? "bg-red-50 dark:bg-red-900/20"
            : "bg-gray-100 dark:bg-gray-800"}`}>
          <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0
            ${role === "trainer" ? "bg-purple-100 dark:bg-purple-900"
              : role === "admin" ? "bg-red-100 dark:bg-red-900"
              : "bg-blue-100 dark:bg-blue-900"}`}>
            {role === "trainer"
              ? <Users size={12} className="text-purple-600 dark:text-purple-400" />
              : role === "admin"
                ? <ShieldCheck size={12} className="text-red-600 dark:text-red-400" />
                : <User size={12} className="text-blue-600 dark:text-blue-400" />
            }
          </div>
          <span className={`text-xs font-semibold capitalize
            ${role === "admin" ? "text-red-500" : role === "trainer" ? "text-purple-500" : "text-blue-500"}`}>
            {role}
          </span>
        </div>
      </div>

    </div>
  );
}
