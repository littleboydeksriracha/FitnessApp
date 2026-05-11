"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { supabase } from "../lib/supabase";
import { Dumbbell, ShieldOff } from "lucide-react";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

type Role = "member" | "trainer" | "admin";

const ADMIN_ONLY = ["/admin"];
const TRAINER_UP = ["/trainer"];

function isDenied(pathname: string, role: Role) {
  if (ADMIN_ONLY.some((p) => pathname.startsWith(p)) && role !== "admin") return true;
  if (TRAINER_UP.some((p) => pathname.startsWith(p)) && role === "member") return true;
  return false;
}

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const router   = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [authed,  setAuthed]  = useState(false);
  const [role,    setRole]    = useState<Role>("member");

  const isPublic = pathname === "/login" || pathname === "/register";

  // ── ดึง role ครั้งเดียวหลัง login สำเร็จ ──
  useEffect(() => {
    if (!authed) return;
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single()
        .then(({ data }) => {
          if (data?.role) setRole(data.role as Role);
        });
    });
  }, [authed]);

  // ── ตรวจ session (เหมือน original) ──
  useEffect(() => {
    if (isPublic) {
      setLoading(false);
      return;
    }

    const checkUser = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        router.replace("/login");
      } else {
        setAuthed(true);
      }
      setLoading(false);
    };

    checkUser();

    const { data: listener } = supabase.auth.onAuthStateChange((_, session) => {
      const p = window.location.pathname;
      if (p === "/login" || p === "/register") return;
      if (!session) {
        setAuthed(false);
        router.replace("/login");
      } else {
        setAuthed(true);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Public ── */
  if (isPublic) return <>{children}</>;

  /* ── Loading ── */
  if (loading) return (
    <div className="flex flex-col items-center justify-center h-screen bg-white dark:bg-gray-900 gap-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg">
          <Dumbbell size={22} className="text-white" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white tracking-tight">FitPro</h1>
          <p className="text-xs text-gray-400 leading-none">Fitness Management</p>
        </div>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="w-7 h-7 rounded-full border-2 border-gray-200 dark:border-gray-700 border-t-blue-600 animate-spin" />
        <p className="text-xs text-gray-400 tracking-wide">กำลังตรวจสอบสิทธิ์...</p>
      </div>
    </div>
  );

  /* ── Not authed ── */
  if (!authed) return null;

  /* ── Access Denied ── */
  if (isDenied(pathname, role)) return (
    <div className="flex w-full min-h-screen">
      <aside className="w-64 hidden md:block border-r border-gray-200 dark:border-gray-700">
        <Sidebar />
      </aside>
      <div className="flex-1 flex flex-col">
        <header className="border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
          <Navbar />
        </header>
        <main className="flex-1 flex items-center justify-center bg-gray-50 dark:bg-gray-900">
          <div className="text-center px-6">
            <div className="w-20 h-20 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto mb-5">
              <ShieldOff size={36} className="text-red-500" />
            </div>
            <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-2">ไม่มีสิทธิ์เข้าถึง</h2>
            <p className="text-sm text-gray-400 mb-6">
              {ADMIN_ONLY.some((p) => pathname.startsWith(p))
                ? "หน้านี้สำหรับผู้ดูแลระบบเท่านั้น"
                : "หน้านี้สำหรับเทรนเนอร์และผู้ดูแลระบบเท่านั้น"}
            </p>
            <button
              onClick={() => router.replace("/")}
              className="px-5 py-2.5 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-sm font-medium transition"
            >
              กลับหน้าหลัก
            </button>
          </div>
        </main>
      </div>
    </div>
  );

  /* ── Normal layout ── */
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
  );
}
