'use client'
import { useState } from 'react'
import { usePackages, useMemberPackages } from '../hooks/usePackages'
import type { Package } from '../hooks/usePackages'

const formatExpiry = (dateStr: string) => {
  const d = new Date(dateStr)
  const diff = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  if (diff < 0)   return { text: 'หมดอายุแล้ว',       color: 'text-red-500' }
  if (diff === 0) return { text: 'หมดอายุวันนี้',     color: 'text-red-500' }
  if (diff <= 7)  return { text: `เหลือ ${diff} วัน`, color: 'text-yellow-500' }
  return           { text: `เหลือ ${diff} วัน`,        color: 'text-green-500' }
}

export default function PackagesPage() {
  const { packages, loading: pkgLoading }                      = usePackages()
  const { memberPackages, loading: mpLoading, buyPackage } = useMemberPackages()
  const [buying, setBuying]   = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [tab, setTab]         = useState<'browse' | 'mine'>('browse')

  const handleBuy = async (pkg: Package) => {
    setBuying(pkg.id)
    const { error } = await buyPackage(pkg)
    if (!error) {
      setSuccess(pkg.name)
      setTimeout(() => setSuccess(null), 4000)
    }
    setBuying(null)
  }

  const activePackages  = memberPackages.filter(mp =>
    new Date(mp.expires_at) >= new Date() && mp.sessions_remaining > 0
  )
  const expiredPackages = memberPackages.filter(mp =>
    new Date(mp.expires_at) < new Date() || mp.sessions_remaining <= 0
  )

  // ✅ รวมแพ็กเกจที่ซื้อมาหลายอันให้เป็นกลุ่มเดียวกัน
  const groupedActive = activePackages.reduce((acc, mp) => {
    const key = mp.packages?.name ?? 'แพ็กเกจ'
    if (!acc[key]) {
      acc[key] = {
        name:               key,
        count:              0,
        totalSessions:      0,
        sessionsRemaining:  0,
        sessionCount:       mp.packages?.session_count ?? 0,
        nearestExpiry:      mp.expires_at,
        packages:           mp.packages,
      }
    }
    acc[key].count++
    acc[key].totalSessions     += mp.packages?.session_count ?? 0
    acc[key].sessionsRemaining += mp.sessions_remaining
    // เอาวันหมดอายุที่ใกล้สุด
    if (new Date(mp.expires_at) < new Date(acc[key].nearestExpiry)) {
      acc[key].nearestExpiry = mp.expires_at
    }
    return acc
  }, {} as Record<string, {
    name: string
    count: number
    totalSessions: number
    sessionsRemaining: number
    sessionCount: number
    nearestExpiry: string
    packages: any
  }>)

  const groupedExpired = expiredPackages.reduce((acc, mp) => {
    const key = mp.packages?.name ?? 'แพ็กเกจ'
    if (!acc[key]) {
      acc[key] = { name: key, count: 0, packages: mp.packages }
    }
    acc[key].count++
    return acc
  }, {} as Record<string, { name: string; count: number; packages: any }>)

  if (pkgLoading || mpLoading) return (
    <div className="flex items-center justify-center h-64 text-gray-400">กำลังโหลด...</div>
  )

  return (
    <div className="p-6 max-w-6xl mx-auto">

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-white">แพ็กเกจ</h1>
        <p className="text-sm text-gray-400 mt-1">เลือกแพ็กเกจที่เหมาะกับคุณ</p>
      </div>

      {success && (
        <div className="mb-4 p-3 bg-green-50 dark:bg-green-900 border border-green-200 dark:border-green-700 rounded-xl text-green-600 dark:text-green-300 text-sm">
          ซื้อแพ็กเกจ <strong>{success}</strong> เรียบร้อยแล้วครับ
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'แพ็กเกจที่มี',   value: Object.keys(groupedActive).length,  color: 'text-gray-600 dark:text-gray-300' },
          { label: 'ใช้งานได้',       value: activePackages.length,              color: 'text-green-500' },
          { label: 'หมดอายุ/ครั้ง',  value: expiredPackages.length,             color: 'text-red-400' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm">
            <p className="text-xs text-gray-400 mb-1">{label}</p>
            <p className={`text-3xl font-semibold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Tab */}
      <div className="flex gap-2 mb-5">
        {[
          { key: 'browse', label: 'แพ็กเกจทั้งหมด' },
          { key: 'mine',   label: `แพ็กเกจของฉัน (${Object.keys(groupedActive).length})` },
        ].map(({ key, label }) => (
          <button key={key}
            onClick={() => setTab(key as 'browse' | 'mine')}
            className={`px-4 py-1.5 rounded-full text-sm transition
              ${tab === key
                ? 'bg-blue-500 text-white'
                : 'text-gray-500 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Browse */}
      {tab === 'browse' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {packages.length === 0 ? (
            <div className="col-span-3 text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 text-gray-400">
              <p className="text-4xl mb-3">📦</p>
              <p className="text-sm">ยังไม่มีแพ็กเกจในระบบ</p>
            </div>
          ) : (
            packages.map((pkg, index) => {
              const isPopular = index === 1
              return (
                <div key={pkg.id}
                  className={`bg-white dark:bg-gray-800 rounded-xl p-5 border shadow-sm flex flex-col justify-between
                    ${isPopular ? 'border-blue-400 dark:border-blue-500' : 'border-gray-100 dark:border-gray-700'}`}
                >
                  <div>
                    {isPopular && (
                      <span className="text-xs px-3 py-1 bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 rounded-full font-medium mb-3 inline-block">
                        ยอดนิยม
                      </span>
                    )}
                    <h3 className="font-semibold text-gray-800 dark:text-white text-base mb-1">{pkg.name}</h3>
                    {pkg.description && (
                      <p className="text-sm text-gray-400 mb-3">{pkg.description}</p>
                    )}
                    <div className="flex flex-col gap-1.5 mb-4">
                      <div className="flex items-center gap-1.5 text-sm">
                        <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0"></span>
                        <span className="text-gray-600 dark:text-gray-300">{pkg.session_count} ครั้ง</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-sm">
                        <span className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0"></span>
                        <span className="text-gray-600 dark:text-gray-300">ใช้ได้ {pkg.validity_days} วัน</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-sm">
                        <span className="w-2 h-2 rounded-full bg-purple-500 flex-shrink-0"></span>
                        <span className="text-gray-600 dark:text-gray-300">{(pkg.price / pkg.session_count).toFixed(0)} บ./ครั้ง</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <p className="text-2xl font-semibold text-gray-800 dark:text-white">
                      ฿{pkg.price.toLocaleString()}
                    </p>
                    <button
                      onClick={() => handleBuy(pkg)}
                      disabled={buying === pkg.id}
                      className={`px-5 py-2 rounded-xl text-sm font-medium transition active:scale-95
                        ${buying === pkg.id
                          ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                          : isPopular
                            ? 'bg-blue-500 hover:bg-blue-600 text-white'
                            : 'bg-gray-800 dark:bg-gray-200 hover:bg-gray-700 dark:hover:bg-gray-300 text-white dark:text-gray-800'
                        }`}
                    >
                      {buying === pkg.id ? 'กำลังซื้อ...' : 'ซื้อเลย'}
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* My Packages — แสดงแบบ grouped */}
      {tab === 'mine' && (
        <div>
          {memberPackages.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 text-gray-400">
              <p className="text-4xl mb-3">🛒</p>
              <p className="text-sm mb-4">ยังไม่มีแพ็กเกจ</p>
              <button onClick={() => setTab('browse')}
                className="px-5 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-sm transition">
                ดูแพ็กเกจ
              </button>
            </div>
          ) : (
            <>
              {/* ✅ Active — แสดงแบบ grouped */}
              {Object.keys(groupedActive).length > 0 && (
                <div className="mb-6">
                  <p className="text-xs text-gray-400 mb-3">
                    ใช้งานได้ ({Object.keys(groupedActive).length} ประเภท / {activePackages.length} แพ็ก)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {Object.values(groupedActive).map(group => {
                      const expiry = formatExpiry(group.nearestExpiry)
                      const pct = Math.round((group.sessionsRemaining / group.totalSessions) * 100)
                      return (
                        <div key={group.name}
                          className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-green-200 dark:border-green-700 shadow-sm">
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <h3 className="font-semibold text-gray-800 dark:text-white">
                                {group.name}
                              </h3>
                              {/* ✅ แสดงว่าซื้อมากี่แพ็ก */}
                              <p className="text-xs text-blue-400 mt-0.5">
                                ซื้อแล้ว {group.count} แพ็ก
                              </p>
                              <p className={`text-xs mt-0.5 ${expiry.color}`}>{expiry.text}</p>
                            </div>
                            <span className="text-xs px-2 py-1 bg-green-100 dark:bg-green-900 text-green-600 rounded-full">
                              ใช้งานได้
                            </span>
                          </div>
                          <div className="mb-2">
                            <div className="flex justify-between text-xs text-gray-400 mb-1">
                              <span>ครั้งที่เหลือ (รวม)</span>
                              <span className="font-medium text-gray-600 dark:text-gray-300">
                                {group.sessionsRemaining} / {group.totalSessions} ครั้ง
                              </span>
                            </div>
                            <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2">
                              <div className="h-2 rounded-full bg-green-500 transition-all"
                                style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                          <p className="text-xs text-gray-400">
                            หมดอายุใกล้สุด {new Date(group.nearestExpiry).toLocaleDateString('th-TH')}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* ✅ Expired — แสดงแบบ grouped */}
              {Object.keys(groupedExpired).length > 0 && (
                <div>
                  <p className="text-xs text-gray-400 mb-3">
                    หมดอายุ/ครั้งหมด ({expiredPackages.length} แพ็ก)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {Object.values(groupedExpired).map(group => (
                      <div key={group.name}
                        className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700 opacity-60 flex items-center gap-4">
                        <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center text-gray-400 flex-shrink-0">
                          ⛔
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