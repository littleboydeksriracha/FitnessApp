'use client'
import { useState } from 'react'
import { usePackages, useMemberPackages } from '../hooks/usePackages'
import type { Package } from '../hooks/usePackages'
import { Package as PackageIcon, ShoppingCart, XCircle, CheckCircle2 } from 'lucide-react'
import LoadingSpinner from '../components/LoadingSpinner'
import StatCard from '../components/StatCard'

// คำนวณวันหมดอายุและสถานะสีจากวันที่ในรูปแบบ YYYY-MM-DD
// ใช้ local Date เพื่อป้องกันปัญหา UTC-midnight parsing
const formatExpiry = (dateStr: string) => {
  // แยก year / month / day แล้วสร้างวันที่แบบ local (ไม่ใช่ UTC)
  const [y, m, d] = dateStr.split('-').map(Number)
  const expiryDate = new Date(y, m - 1, d)

  // ตั้งเวลา "วันนี้" เป็น 00:00:00 เพื่อเปรียบเทียบแค่วัน ไม่ใช่เวลา
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // คำนวณจำนวนวันที่เหลือก่อนหมดอายุ
  const daysRemaining = Math.round((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

  // แปลงวันหมดอายุเป็นข้อความภาษาไทย
  const expLabel = expiryDate.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })

  // กำหนดข้อความและสีตามจำนวนวันที่เหลือ
  if (daysRemaining <= 0)  return { text: 'หมดอายุแล้ว',             expLabel, color: 'text-red-500' }
  if (daysRemaining === 1) return { text: 'หมดอายุพรุ่งนี้',         expLabel, color: 'text-red-500' }
  if (daysRemaining <= 7)  return { text: `เหลือ ${daysRemaining} วัน`, expLabel, color: 'text-yellow-500' }
  return                          { text: `เหลือ ${daysRemaining} วัน`, expLabel, color: 'text-green-500' }
}

export default function PackagesPage() {
  // ดึงข้อมูลแพ็กเกจทั้งหมดในระบบ และแพ็กเกจที่สมาชิกซื้อแล้ว
  const { packages, loading: pkgLoading }              = usePackages()
  const { memberPackages, loading: mpLoading, buyPackage } = useMemberPackages()

  // state สำหรับติดตามว่ากำลังซื้อแพ็กเกจ id ใดอยู่ (แสดง loading บนปุ่ม)
  const [buying, setBuying]   = useState<string | null>(null)

  // state แสดงข้อความสำเร็จหลังซื้อ (เก็บชื่อแพ็กเกจที่ซื้อ)
  const [success, setSuccess] = useState<string | null>(null)

  // state สำหรับ tab ที่แสดงอยู่ ('browse' = ดูทั้งหมด, 'mine' = ของฉัน)
  const [tab, setTab] = useState<'browse' | 'mine'>('browse')

  // ฟังก์ชันซื้อแพ็กเกจ: เรียก hook แล้วแสดงข้อความสำเร็จ 4 วินาที
  const handleBuy = async (pkg: Package) => {
    setBuying(pkg.id)
    const { error } = await buyPackage(pkg)
    if (!error) {
      setSuccess(pkg.name)
      setTimeout(() => setSuccess(null), 4000)
    }
    setBuying(null)
  }

  // แปลงวันที่เป็น Date object ที่ตั้งเวลาเป็น 23:59:59 (end of day)
  // เพื่อให้แพ็กเกจที่หมดอายุวันนี้ยังถือว่าใช้ได้จนสิ้นวัน
  const toLocalEndOfDay = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number)
    const dt = new Date(y, m - 1, d)
    dt.setHours(23, 59, 59, 999)
    return dt
  }

  // แยกแพ็กเกจที่ยังใช้ได้ (ยังไม่หมดอายุ และมีครั้งเหลือ)
  const activePackages = memberPackages.filter(mp =>
    toLocalEndOfDay(mp.expires_at) >= new Date() && mp.sessions_remaining > 0
  )

  // แพ็กเกจที่หมดอายุแล้ว หรือใช้ครั้งหมดแล้ว
  const expiredPackages = memberPackages.filter(mp =>
    toLocalEndOfDay(mp.expires_at) < new Date() || mp.sessions_remaining <= 0
  )

  // รวมแพ็กเกจที่ใช้งานได้เป็นกลุ่มตามชื่อแพ็กเกจ
  // เช่น ซื้อ "แพ็ก 10 ครั้ง" มา 2 ใบ จะถูกรวมเป็นกลุ่มเดียว
  const groupedActive = activePackages.reduce((acc, mp) => {
    const packageName = mp.packages?.name ?? 'แพ็กเกจ'

    // สร้างกลุ่มใหม่ถ้ายังไม่มีชื่อนี้
    if (!acc[packageName]) {
      acc[packageName] = {
        name:              packageName,
        count:             0,
        totalSessions:     0,
        sessionsRemaining: 0,
        sessionCount:      mp.packages?.session_count ?? 0,
        nearestExpiry:     mp.expires_at,
        packages:          mp.packages,
      }
    }

    // สะสมจำนวนแพ็ก, ครั้งทั้งหมด, และครั้งที่เหลือ
    acc[packageName].count++
    acc[packageName].totalSessions     += mp.packages?.session_count ?? 0
    acc[packageName].sessionsRemaining += mp.sessions_remaining

    // เก็บวันหมดอายุที่ใกล้ที่สุด เพื่อแจ้งเตือนก่อน
    const currentNearestDate = new Date(acc[packageName].nearestExpiry)
    const thisPkgExpiry      = new Date(mp.expires_at)
    if (thisPkgExpiry < currentNearestDate) {
      acc[packageName].nearestExpiry = mp.expires_at
    }

    return acc
  }, {} as Record<string, {
    name: string
    count: number
    totalSessions: number
    sessionsRemaining: number
    sessionCount: number
    nearestExpiry: string
    packages: { name: string; price: number; session_count: number } | null
  }>)

  // รวมแพ็กเกจหมดอายุเป็นกลุ่มตามชื่อ (แสดงแค่ชื่อและจำนวน)
  const groupedExpired = expiredPackages.reduce((acc, mp) => {
    const packageName = mp.packages?.name ?? 'แพ็กเกจ'
    if (!acc[packageName]) {
      acc[packageName] = { name: packageName, count: 0, packages: mp.packages }
    }
    acc[packageName].count++
    return acc
  }, {} as Record<string, { name: string; count: number; packages: { name: string; price: number; session_count: number } | null }>)

  // แสดง spinner ระหว่างโหลดข้อมูล
  if (pkgLoading || mpLoading) return <LoadingSpinner />

  return (
    <div className="p-6 max-w-6xl mx-auto">

      {/* ส่วนหัวหน้า */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">แพ็กเกจ</h1>
        <p className="text-sm text-gray-400 mt-1">เลือกแพ็กเกจที่เหมาะกับคุณ</p>
      </div>

      {/* แถบแจ้งเตือนเมื่อซื้อแพ็กเกจสำเร็จ */}
      {success && (
        <div className="mb-4 flex items-center gap-3 px-4 py-3 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-700 rounded-2xl text-sm">
          <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0" />
          <span className="text-emerald-700 dark:text-emerald-300">ซื้อแพ็กเกจ <strong>{success}</strong> เรียบร้อยแล้วครับ</span>
        </div>
      )}

      {/* สรุปสถิติ: จำนวนแพ็กเกจทั้งหมด / ใช้งานได้ / หมดแล้ว */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'แพ็กเกจทั้งหมด',  value: memberPackages.length,  color: 'text-gray-800 dark:text-white', icon: <PackageIcon size={18} />,  iconBg: 'bg-gray-100 dark:bg-gray-700',        iconColor: 'text-gray-500' },
          { label: 'ใช้งานได้',        value: activePackages.length,  color: 'text-green-500',               icon: <CheckCircle2 size={18} />, iconBg: 'bg-green-50 dark:bg-green-900/30',    iconColor: 'text-green-500' },
          { label: 'หมดอายุ/ครั้งหมด', value: expiredPackages.length, color: 'text-red-400',                 icon: <XCircle size={18} />,      iconBg: 'bg-red-50 dark:bg-red-900/30',        iconColor: 'text-red-400' },
        ].map(item => (
          <StatCard key={item.label} {...item} valueColor={item.color} />
        ))}
      </div>

      {/* Tab สลับระหว่าง "แพ็กเกจทั้งหมด" และ "แพ็กเกจของฉัน" */}
      <div className="flex gap-1.5 mb-5 p-1 bg-gray-100 dark:bg-gray-800 rounded-2xl w-fit">
        {[
          { key: 'browse', label: 'แพ็กเกจทั้งหมด' },
          { key: 'mine',   label: `แพ็กเกจของฉัน (${Object.keys(groupedActive).length})` },
        ].map(({ key, label }) => (
          <button key={key}
            onClick={() => setTab(key as 'browse' | 'mine')}
            className={`px-4 py-1.5 rounded-xl text-sm font-medium transition
              ${tab === key
                ? 'bg-white dark:bg-gray-700 text-gray-800 dark:text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab "แพ็กเกจทั้งหมด": แสดง card ของแต่ละแพ็กเกจพร้อมปุ่มซื้อ */}
      {tab === 'browse' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {packages.length === 0 ? (
            // กรณีไม่มีแพ็กเกจในระบบ
            <div className="col-span-3 text-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700 text-gray-400">
              <PackageIcon size={36} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">ยังไม่มีแพ็กเกจในระบบ</p>
            </div>
          ) : (
            packages.map(pkg => {
              // คำนวณราคาเฉลี่ยต่อครั้งเพื่อแสดงให้ผู้ใช้เปรียบเทียบ
              const pricePerSession = Math.ceil(pkg.price / pkg.session_count)
              return (
                <div key={pkg.id}
                  className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col overflow-hidden hover:shadow-md transition-shadow"
                >
                  {/* ส่วนหัว card: ชื่อและสถานะ */}
                  <div className="px-5 pt-5 pb-4 flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-gray-800 dark:text-white text-base leading-tight">{pkg.name}</h3>
                      {pkg.description && (
                        <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">{pkg.description}</p>
                      )}
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-400 font-semibold flex-shrink-0 ml-2">
                      active
                    </span>
                  </div>

                  {/* ราคารวมของแพ็กเกจ */}
                  <div className="px-5 pb-4">
                    <p className="text-3xl font-bold text-gray-800 dark:text-white">
                      ฿{pkg.price.toLocaleString()}
                    </p>
                  </div>

                  {/* รายละเอียด: จำนวนครั้ง / ระยะเวลาใช้ได้ / ราคาต่อครั้ง */}
                  <div className="px-5 pb-4 flex flex-col gap-1.5 border-t border-gray-100 dark:border-gray-700 pt-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500 dark:text-gray-400">จำนวนครั้ง</span>
                      <span className="font-semibold text-gray-800 dark:text-white">{pkg.session_count} ครั้ง</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500 dark:text-gray-400">ใช้ได้</span>
                      <span className="font-semibold text-gray-800 dark:text-white">{pkg.validity_days} วัน</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500 dark:text-gray-400">ราคาต่อครั้ง</span>
                      <span className="font-semibold text-blue-500">{pricePerSession.toLocaleString()} บ./ครั้ง</span>
                    </div>
                  </div>

                  {/* ปุ่มซื้อแพ็กเกจ — disable ระหว่างกำลังซื้อ */}
                  <div className="px-5 pb-5 mt-auto">
                    <button
                      onClick={() => handleBuy(pkg)}
                      disabled={buying === pkg.id}
                      className={`w-full py-2.5 rounded-xl text-sm font-semibold transition active:scale-95
                        ${buying === pkg.id
                          ? 'bg-gray-200 dark:bg-gray-700 text-gray-400 cursor-not-allowed'
                          : 'bg-blue-500 hover:bg-blue-600 text-white shadow-sm'
                        }`}
                    >
                      {buying === pkg.id ? 'กำลังซื้อ...' : 'ซื้อแพ็กเกจ'}
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* Tab "แพ็กเกจของฉัน": แสดงแบบ grouped แยกใช้งานได้ / หมดแล้ว */}
      {tab === 'mine' && (
        <div>
          {memberPackages.length === 0 ? (
            // กรณีไม่มีแพ็กเกจเลย
            <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 text-gray-400">
              <ShoppingCart size={36} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm mb-4">ยังไม่มีแพ็กเกจ</p>
              <button onClick={() => setTab('browse')}
                className="px-5 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-sm transition">
                ดูแพ็กเกจ
              </button>
            </div>
          ) : (
            <>
              {/* ส่วนที่ 1: แพ็กเกจที่ยังใช้งานได้ — แสดงแบบ grouped */}
              {Object.keys(groupedActive).length > 0 && (
                <div className="mb-6">
                  <p className="text-xs text-gray-400 mb-3">
                    ใช้งานได้ ({Object.keys(groupedActive).length} ประเภท / {activePackages.length} แพ็ก)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {Object.values(groupedActive).map(group => {
                      // ดึงข้อมูลการหมดอายุและสีสำหรับ gradient header
                      const expiryInfo = formatExpiry(group.nearestExpiry)

                      // คำนวณ % ครั้งที่เหลือเพื่อแสดง progress bar
                      const sessionPct = Math.round((group.sessionsRemaining / group.totalSessions) * 100)

                      // เลือกสี gradient ตามความเร่งด่วนของวันหมดอายุ
                      const gradientColor =
                        expiryInfo.color === 'text-red-500'    ? 'from-red-500 to-red-600'
                        : expiryInfo.color === 'text-yellow-500' ? 'from-yellow-500 to-amber-500'
                        : 'from-green-500 to-emerald-600'

                      return (
                        <div key={group.name}
                          className="bg-white dark:bg-gray-800 rounded-2xl overflow-hidden border border-green-200 dark:border-green-800/50 shadow-sm">
                          {/* Header gradient แสดงชื่อและวันหมดอายุ */}
                          <div className={`bg-gradient-to-r ${gradientColor} px-5 py-3 flex items-center justify-between`}>
                            <div>
                              <h3 className="font-bold text-white text-sm">{group.name}</h3>
                              <p className="text-white/80 text-xs mt-0.5">{group.count} แพ็ก</p>
                            </div>
                            <div className="text-right">
                              <p className="text-white font-bold text-sm">{expiryInfo.text}</p>
                              <p className="text-white/70 text-xs">หมดอายุ {expiryInfo.expLabel}</p>
                            </div>
                          </div>
                          {/* Body: progress bar ครั้งที่เหลือ */}
                          <div className="p-4">
                            <div className="flex justify-between text-xs text-gray-400 mb-2">
                              <span>ครั้งที่เหลือ</span>
                              <span className="font-bold text-gray-700 dark:text-gray-200">
                                {group.sessionsRemaining} / {group.totalSessions} ครั้ง
                              </span>
                            </div>
                            <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2.5 overflow-hidden">
                              <div className={`h-2.5 rounded-full bg-gradient-to-r ${gradientColor} transition-all duration-500`}
                                style={{ width: `${sessionPct}%` }} />
                            </div>
                            <p className="text-right text-xs text-gray-400 mt-1">{sessionPct}%</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* ส่วนที่ 2: แพ็กเกจที่หมดอายุแล้ว — แสดงแบบ grouped โปร่งใส */}
              {Object.keys(groupedExpired).length > 0 && (
                <div>
                  <p className="text-xs text-gray-400 mb-3">
                    หมดอายุ/ครั้งหมด ({expiredPackages.length} แพ็ก)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {Object.values(groupedExpired).map(group => (
                      <div key={group.name}
                        className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700 opacity-60 flex items-center gap-4">
                        <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center flex-shrink-0">
                          <XCircle size={16} className="text-gray-400" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                            {group.name}
                          </p>
                          <p className="text-xs text-gray-400">
                            {group.count} แพ็ก — หมดแล้ว
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
