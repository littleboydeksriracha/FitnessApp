'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Member = {
  id: string
  full_name: string | null
  phone: string | null
  weight_kg: number | null
  role: string
  created_at: string
}

type Package = {
  id: string
  name: string
  description: string | null
  price: number
  session_count: number
  validity_days: number
  is_active: boolean
}

type Trainer = {
  id: string
  user_id: string
  full_name: string
  specialty: string | null
  bio: string | null
  experience_years: number
  is_active: boolean
}

type MemberDetail = {
  bookings: {
    id: string
    scheduled_at: string | null
    status: string
    trainers?: { full_name: string } | null
  }[]
  packages: {
    id: string
    sessions_remaining: number
    expires_at: string
    packages?: { name: string } | null
  }[]
}

const statusLabel: Record<string, string> = {
  pending:   'รอยืนยัน',
  confirmed: 'ยืนยันแล้ว',
  completed: 'เสร็จแล้ว',
  cancelled: 'ยกเลิก',
}

const statusColor: Record<string, string> = {
  pending:   'bg-gray-100 text-gray-500',
  confirmed: 'bg-green-100 text-green-600',
  completed: 'bg-blue-100 text-blue-600',
  cancelled: 'bg-red-100 text-red-500',
}

export default function AdminDashboard() {
  const [tab, setTab]           = useState<'overview' | 'members' | 'packages' | 'trainers'>('overview')
  const [members, setMembers]   = useState<Member[]>([])
  const [packages, setPackages] = useState<Package[]>([])
  const [trainers, setTrainers] = useState<Trainer[]>([])
  const [loading, setLoading]   = useState(true)
  const [isAdmin, setIsAdmin]   = useState(false)
  const [currentUserId, setCurrentUserId] = useState<string>('')

  const [stats, setStats] = useState({
    totalMembers:   0,
    totalBookings:  0,
    totalPackages:  0,
    activePackages: 0,
  })

  const [selectedMember, setSelectedMember] = useState<Member | null>(null)
  const [memberDetail, setMemberDetail]     = useState<MemberDetail | null>(null)
  const [detailLoading, setDetailLoading]   = useState(false)

  const [showPkgForm, setShowPkgForm] = useState(false)
  const [editingPkg, setEditingPkg]   = useState<Package | null>(null)
  const [pkgForm, setPkgForm] = useState({
    name: '', description: '', price: '', session_count: '', validity_days: ''
  })
  const [saving, setSaving] = useState(false)

  const [showTrainerForm, setShowTrainerForm] = useState(false)
  const [editingTrainer, setEditingTrainer]   = useState<Trainer | null>(null)
  const [trainerForm, setTrainerForm] = useState({
    full_name: '', specialty: '', bio: '', experience_years: ''
  })
  const [savingTrainer, setSavingTrainer] = useState(false)

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      setCurrentUserId(user.id)

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

      if (profile?.role !== 'admin') {
        setIsAdmin(false)
        setLoading(false)
        return
      }
      setIsAdmin(true)

      const [
        { data: membersData },
        { data: packagesData },
        { data: trainersData },
        { count: bookingCount },
        { count: activePkgCount },
      ] = await Promise.all([
        supabase.from('profiles').select('*'),
        supabase.from('packages').select('*').order('price'),
        supabase.from('trainers').select('*').order('full_name'),
        supabase.from('bookings').select('*', { count: 'exact', head: true }),
        supabase.from('member_packages').select('*', { count: 'exact', head: true })
          .gte('expires_at', new Date().toISOString().split('T')[0])
          .gt('sessions_remaining', 0),
      ])

      if (membersData) setMembers(membersData)
      if (packagesData) setPackages(packagesData)
      if (trainersData) setTrainers(trainersData)
      setStats({
        totalMembers:   membersData?.length ?? 0,
        totalBookings:  bookingCount ?? 0,
        totalPackages:  packagesData?.length ?? 0,
        activePackages: activePkgCount ?? 0,
      })
      setLoading(false)
    }
    init()
  }, [])

  const openMemberDetail = async (member: Member) => {
    setSelectedMember(member)
    setDetailLoading(true)
    setMemberDetail(null)

    const [{ data: bookings }, { data: pkgs }] = await Promise.all([
      supabase.from('bookings')
        .select('id, scheduled_at, status, trainers(full_name)')
        .eq('user_id', member.id)
        .order('scheduled_at', { ascending: false })
        .limit(10),
      supabase.from('member_packages')
        .select('id, sessions_remaining, expires_at, packages(name)')
        .eq('user_id', member.id)
        .order('expires_at', { ascending: false }),
    ])

    setMemberDetail({
      bookings: (bookings ?? []).map(b => ({
        id:           b.id,
        scheduled_at: b.scheduled_at,
        status:       b.status,
        trainers:     Array.isArray(b.trainers) ? b.trainers[0] : b.trainers,
      })),
      packages: (pkgs ?? []).map(p => ({
        id:                 p.id,
        sessions_remaining: p.sessions_remaining,
        expires_at:         p.expires_at,
        packages:           Array.isArray(p.packages) ? p.packages[0] : p.packages,
      })),
    })
    setDetailLoading(false)
  }

  const updateMemberRole = async (memberId: string, role: string) => {
    await supabase.from('profiles').update({ role }).eq('id', memberId)
    setMembers(prev => prev.map(m => m.id === memberId ? { ...m, role } : m))
    if (selectedMember?.id === memberId) {
      setSelectedMember(prev => prev ? { ...prev, role } : null)
    }
  }

  // ✅ ลบสมาชิก
  const deleteMember = async (memberId: string) => {
    if (memberId === currentUserId) {
      alert('ไม่สามารถลบตัวเองได้ครับ')
      return
    }
    if (!confirm('ลบสมาชิกนี้? ข้อมูลจะหายถาวร')) return
    await supabase.from('profiles').delete().eq('id', memberId)
    setMembers(prev => prev.filter(m => m.id !== memberId))
    setStats(prev => ({ ...prev, totalMembers: prev.totalMembers - 1 }))
  }

  const openAddPackage = () => {
    setEditingPkg(null)
    setPkgForm({ name: '', description: '', price: '', session_count: '', validity_days: '' })
    setShowPkgForm(true)
  }

  const openEditPackage = (pkg: Package) => {
    setEditingPkg(pkg)
    setPkgForm({
      name:          pkg.name,
      description:   pkg.description ?? '',
      price:         String(pkg.price),
      session_count: String(pkg.session_count),
      validity_days: String(pkg.validity_days),
    })
    setShowPkgForm(true)
  }

  const savePackage = async () => {
    if (!pkgForm.name || !pkgForm.price || !pkgForm.session_count || !pkgForm.validity_days) return
    setSaving(true)
    const payload = {
      name:          pkgForm.name,
      description:   pkgForm.description || null,
      price:         parseFloat(pkgForm.price),
      session_count: parseInt(pkgForm.session_count),
      validity_days: parseInt(pkgForm.validity_days),
    }
    if (editingPkg) {
      await supabase.from('packages').update(payload).eq('id', editingPkg.id)
      setPackages(prev => prev.map(p => p.id === editingPkg.id ? { ...p, ...payload } : p))
    } else {
      const { data } = await supabase.from('packages').insert({ ...payload, is_active: true }).select().single()
      if (data) setPackages(prev => [...prev, data])
    }
    setShowPkgForm(false)
    setSaving(false)
  }

  const togglePackageActive = async (pkg: Package) => {
    await supabase.from('packages').update({ is_active: !pkg.is_active }).eq('id', pkg.id)
    setPackages(prev => prev.map(p => p.id === pkg.id ? { ...p, is_active: !p.is_active } : p))
  }

  const deletePackage = async (pkgId: string) => {
    if (!confirm('ลบแพ็กเกจนี้?')) return
    await supabase.from('packages').delete().eq('id', pkgId)
    setPackages(prev => prev.filter(p => p.id !== pkgId))
  }

  const openAddTrainer = () => {
    setEditingTrainer(null)
    setTrainerForm({ full_name: '', specialty: '', bio: '', experience_years: '' })
    setShowTrainerForm(true)
  }

  const openEditTrainer = (trainer: Trainer) => {
    setEditingTrainer(trainer)
    setTrainerForm({
      full_name:        trainer.full_name,
      specialty:        trainer.specialty ?? '',
      bio:              trainer.bio ?? '',
      experience_years: String(trainer.experience_years),
    })
    setShowTrainerForm(true)
  }

  const saveTrainer = async () => {
    if (!trainerForm.full_name) return
    setSavingTrainer(true)
    const payload = {
      full_name:        trainerForm.full_name,
      specialty:        trainerForm.specialty || null,
      bio:              trainerForm.bio || null,
      experience_years: parseInt(trainerForm.experience_years) || 0,
    }
    if (editingTrainer) {
      await supabase.from('trainers').update(payload).eq('id', editingTrainer.id)
      setTrainers(prev => prev.map(t => t.id === editingTrainer.id ? { ...t, ...payload } : t))
    } else {
      const { data: { user } } = await supabase.auth.getUser()
      const { data } = await supabase.from('trainers')
        .insert({ ...payload, user_id: user?.id, is_active: true })
        .select().single()
      if (data) setTrainers(prev => [...prev, data])
    }
    setShowTrainerForm(false)
    setSavingTrainer(false)
  }

  const toggleTrainerActive = async (trainer: Trainer) => {
    await supabase.from('trainers').update({ is_active: !trainer.is_active }).eq('id', trainer.id)
    setTrainers(prev => prev.map(t => t.id === trainer.id ? { ...t, is_active: !t.is_active } : t))
  }

  const deleteTrainer = async (trainerId: string) => {
    if (!confirm('ลบเทรนเนอร์นี้?')) return
    await supabase.from('trainers').delete().eq('id', trainerId)
    setTrainers(prev => prev.filter(t => t.id !== trainerId))
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-gray-400">กำลังโหลด...</div>
  )

  if (!isAdmin) return (
    <div className="flex items-center justify-center h-64">
      <div className="text-center">
        <p className="text-4xl mb-3">🔒</p>
        <p className="text-gray-500 dark:text-gray-400">คุณไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    </div>
  )

  return (
    <div className="p-6 max-w-6xl mx-auto">

      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-white">Admin Dashboard</h1>
        <p className="text-sm text-gray-400 mt-1">จัดการระบบทั้งหมด</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'สมาชิกทั้งหมด',    value: stats.totalMembers,   color: 'text-blue-500',   icon: '👥' },
          { label: 'การจองทั้งหมด',    value: stats.totalBookings,  color: 'text-green-500',  icon: '📅' },
          { label: 'แพ็กเกจในระบบ',    value: stats.totalPackages,  color: 'text-purple-500', icon: '📦' },
          { label: 'แพ็กเกจที่ active', value: stats.activePackages, color: 'text-amber-500',  icon: '🎫' },
        ].map(({ label, value, color, icon }) => (
          <div key={label} className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">{icon}</span>
              <p className="text-xs text-gray-400">{label}</p>
            </div>
            <p className={`text-3xl font-semibold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-2 mb-5 flex-wrap">
        {[
          { key: 'overview',  label: 'ภาพรวม' },
          { key: 'members',   label: `สมาชิก (${members.length})` },
          { key: 'trainers',  label: `เทรนเนอร์ (${trainers.length})` },
          { key: 'packages',  label: `แพ็กเกจ (${packages.length})` },
        ].map(({ key, label }) => (
          <button key={key}
            onClick={() => setTab(key as typeof tab)}
            className={`px-4 py-1.5 rounded-full text-sm transition
              ${tab === key
                ? 'bg-red-500 text-white'
                : 'text-gray-500 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-gray-100 dark:border-gray-700">
            <h3 className="font-medium text-gray-800 dark:text-white mb-4">สมาชิกแบ่งตาม Role</h3>
            {['member', 'trainer', 'admin'].map(role => {
              const count = members.filter(m => m.role === role).length
              const pct   = members.length ? Math.round((count / members.length) * 100) : 0
              const color = role === 'admin' ? 'bg-red-500' : role === 'trainer' ? 'bg-purple-500' : 'bg-blue-500'
              return (
                <div key={role} className="mb-3">
                  <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
                    <span className="capitalize">{role}</span>
                    <span>{count} คน ({pct}%)</span>
                  </div>
                  <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2">
                    <div className={`h-2 rounded-full ${color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-gray-100 dark:border-gray-700">
            <h3 className="font-medium text-gray-800 dark:text-white mb-4">Quick Actions</h3>
            <div className="flex flex-col gap-3">
              <button onClick={() => { setTab('trainers'); openAddTrainer() }}
                className="flex items-center gap-3 p-3 bg-green-50 dark:bg-green-900 rounded-xl border border-green-200 dark:border-green-700 text-left hover:bg-green-100 transition">
                <span className="text-xl">💪</span>
                <div>
                  <p className="text-sm font-medium text-green-800 dark:text-green-200">เพิ่มเทรนเนอร์</p>
                  <p className="text-xs text-green-500">เพิ่มเทรนเนอร์ใหม่เข้าระบบ</p>
                </div>
              </button>
              <button onClick={() => { setTab('packages'); openAddPackage() }}
                className="flex items-center gap-3 p-3 bg-purple-50 dark:bg-purple-900 rounded-xl border border-purple-200 dark:border-purple-700 text-left hover:bg-purple-100 transition">
                <span className="text-xl">📦</span>
                <div>
                  <p className="text-sm font-medium text-purple-800 dark:text-purple-200">เพิ่มแพ็กเกจใหม่</p>
                  <p className="text-xs text-purple-500">สร้าง package master data</p>
                </div>
              </button>
              <button onClick={() => setTab('members')}
                className="flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-900 rounded-xl border border-blue-200 dark:border-blue-700 text-left hover:bg-blue-100 transition">
                <span className="text-xl">👥</span>
                <div>
                  <p className="text-sm font-medium text-blue-800 dark:text-blue-200">จัดการสมาชิก</p>
                  <p className="text-xs text-blue-500">แก้ไข role และข้อมูลสมาชิก</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'members' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          <table className="w-full">
            <thead>
              {/* ✅ Header ชัดขึ้น */}
              <tr className="bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-600">
                <th className="text-left p-4 text-xs font-semibold text-gray-600 dark:text-gray-200">สมาชิก</th>
                <th className="text-left p-4 text-xs font-semibold text-gray-600 dark:text-gray-200">เบอร์โทร</th>
                <th className="text-left p-4 text-xs font-semibold text-gray-600 dark:text-gray-200">น้ำหนัก</th>
                <th className="text-left p-4 text-xs font-semibold text-gray-600 dark:text-gray-200">Role</th>
                <th className="text-left p-4 text-xs font-semibold text-gray-600 dark:text-gray-200">วันที่สมัคร</th>
                <th className="text-left p-4 text-xs font-semibold text-gray-600 dark:text-gray-200">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member, i) => (
                <tr key={member.id}
                  className={`border-b border-gray-50 dark:border-gray-700 ${i % 2 === 0 ? '' : 'bg-gray-50 dark:bg-gray-750'}`}>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-600 text-sm font-semibold flex-shrink-0">
                        {member.full_name?.charAt(0)?.toUpperCase() ?? 'U'}
                      </div>
                      <div>
                        {/* ✅ ชื่อชัดขึ้น */}
                        <p className="text-sm font-semibold text-gray-900 dark:text-white">
                          {member.full_name ?? 'ไม่ระบุชื่อ'}
                        </p>
                        <p className="text-xs text-gray-400">{member.id.slice(0, 8)}...</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-sm text-gray-600 dark:text-gray-300">{member.phone ?? '-'}</td>
                  <td className="p-4 text-sm text-gray-600 dark:text-gray-300">
                    {member.weight_kg ? `${member.weight_kg} kg` : '-'}
                  </td>
                  <td className="p-4">
                    <select
                      value={member.role}
                      onChange={e => updateMemberRole(member.id, e.target.value)}
                      className={`text-xs px-2 py-1 rounded-full border-0 font-medium cursor-pointer
                        ${member.role === 'admin'   ? 'bg-red-100 dark:bg-red-900 text-red-600'
                        : member.role === 'trainer' ? 'bg-purple-100 dark:bg-purple-900 text-purple-600'
                        : 'bg-blue-100 dark:bg-blue-900 text-blue-600'}`}
                    >
                      <option value="member">member</option>
                      <option value="trainer">trainer</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="p-4 text-xs text-gray-500 dark:text-gray-400">
                    {member.created_at
                      ? new Date(member.created_at).toLocaleDateString('th-TH', {
                          day: 'numeric', month: 'short', year: 'numeric'
                        })
                      : '-'}
                  </td>
                  {/* ✅ ปุ่มจัดการ + ลบ */}
                  <td className="p-4">
                    <div className="flex gap-2">
                      <button onClick={() => openMemberDetail(member)}
                        className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                        ดูข้อมูล
                      </button>
                      {member.id !== currentUserId && (
                        <button onClick={() => deleteMember(member.id)}
                          className="text-xs px-3 py-1.5 rounded-lg border border-red-200 text-red-400 hover:bg-red-50 dark:hover:bg-red-900 transition">
                          ลบ
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'trainers' && (
        <div>
          <div className="flex justify-end mb-4">
            <button onClick={openAddTrainer}
              className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-xl text-sm font-medium transition active:scale-95">
              + เพิ่มเทรนเนอร์
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {trainers.length === 0 ? (
              <div className="col-span-3 text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 text-gray-400">
                <p className="text-4xl mb-3">💪</p>
                <p className="text-sm">ยังไม่มีเทรนเนอร์ในระบบ</p>
              </div>
            ) : (
              trainers.map(trainer => (
                <div key={trainer.id}
                  className={`bg-white dark:bg-gray-800 rounded-xl p-5 border shadow-sm
                    ${trainer.is_active ? 'border-gray-100 dark:border-gray-700' : 'border-gray-200 dark:border-gray-600 opacity-60'}`}>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900 flex items-center justify-center text-purple-600 font-semibold text-base flex-shrink-0">
                        {trainer.full_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-800 dark:text-white text-sm">{trainer.full_name}</h3>
                        <p className="text-xs text-gray-400 mt-0.5">{trainer.specialty ?? 'General Training'}</p>
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${trainer.is_active ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                      {trainer.is_active ? 'active' : 'inactive'}
                    </span>
                  </div>
                  {trainer.bio && (
                    <p className="text-xs text-gray-400 mb-3 line-clamp-2">{trainer.bio}</p>
                  )}
                  <p className="text-xs text-gray-500 mb-4">⭐ ประสบการณ์ {trainer.experience_years} ปี</p>
                  <div className="flex gap-2">
                    <button onClick={() => openEditTrainer(trainer)}
                      className="flex-1 py-1.5 text-xs rounded-lg border border-gray-200 dark:border-gray-600 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                      แก้ไข
                    </button>
                    <button onClick={() => toggleTrainerActive(trainer)}
                      className={`flex-1 py-1.5 text-xs rounded-lg transition
                        ${trainer.is_active
                          ? 'border border-yellow-300 text-yellow-600 hover:bg-yellow-50'
                          : 'border border-green-300 text-green-600 hover:bg-green-50'
                        }`}>
                      {trainer.is_active ? 'ปิดใช้' : 'เปิดใช้'}
                    </button>
                    <button onClick={() => deleteTrainer(trainer.id)}
                      className="px-3 py-1.5 text-xs rounded-lg border border-red-200 text-red-400 hover:bg-red-50 dark:hover:bg-red-900 transition">
                      ลบ
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'packages' && (
        <div>
          <div className="flex justify-end mb-4">
            <button onClick={openAddPackage}
              className="px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-xl text-sm font-medium transition active:scale-95">
              + เพิ่มแพ็กเกจ
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {packages.map(pkg => (
              <div key={pkg.id}
                className={`bg-white dark:bg-gray-800 rounded-xl p-5 border shadow-sm
                  ${pkg.is_active ? 'border-gray-100 dark:border-gray-700' : 'border-gray-200 dark:border-gray-600 opacity-60'}`}>
                <div className="flex items-start justify-between mb-3">
                  <h3 className="font-semibold text-gray-800 dark:text-white">{pkg.name}</h3>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${pkg.is_active ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                    {pkg.is_active ? 'active' : 'inactive'}
                  </span>
                </div>
                {pkg.description && <p className="text-xs text-gray-400 mb-3">{pkg.description}</p>}
                <div className="flex flex-col gap-1 mb-4 text-sm text-gray-600 dark:text-gray-300">
                  <span>💰 ฿{pkg.price.toLocaleString()}</span>
                  <span>🔄 {pkg.session_count} ครั้ง</span>
                  <span>📅 ใช้ได้ {pkg.validity_days} วัน</span>
                  <span>💡 {(pkg.price / pkg.session_count).toFixed(0)} บ./ครั้ง</span>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openEditPackage(pkg)}
                    className="flex-1 py-1.5 text-xs rounded-lg border border-gray-200 dark:border-gray-600 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                    แก้ไข
                  </button>
                  <button onClick={() => togglePackageActive(pkg)}
                    className={`flex-1 py-1.5 text-xs rounded-lg transition
                      ${pkg.is_active
                        ? 'border border-yellow-300 text-yellow-600 hover:bg-yellow-50 dark:hover:bg-yellow-900'
                        : 'border border-green-300 text-green-600 hover:bg-green-50 dark:hover:bg-green-900'
                      }`}>
                    {pkg.is_active ? 'ปิดใช้' : 'เปิดใช้'}
                  </button>
                  <button onClick={() => deletePackage(pkg.id)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-red-200 text-red-400 hover:bg-red-50 dark:hover:bg-red-900 transition">
                    ลบ
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Member Detail */}
      {selectedMember && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-lg shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-600 font-semibold">
                  {selectedMember.full_name?.charAt(0)?.toUpperCase() ?? 'U'}
                </div>
                <div>
                  <h3 className="font-semibold text-gray-800 dark:text-white">
                    {selectedMember.full_name ?? 'ไม่ระบุชื่อ'}
                  </h3>
                  <p className="text-xs text-gray-400">{selectedMember.phone ?? 'ไม่มีเบอร์'}</p>
                </div>
              </div>
              <button onClick={() => setSelectedMember(null)} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>
            <div className="grid grid-cols-3 gap-3 mb-5">
              {[
                { label: 'Role',      value: selectedMember.role },
                { label: 'น้ำหนัก',  value: selectedMember.weight_kg ? `${selectedMember.weight_kg} kg` : '-' },
                { label: 'สมัครเมื่อ', value: selectedMember.created_at
                    ? new Date(selectedMember.created_at).toLocaleDateString('th-TH', {
                        day: 'numeric', month: 'short', year: 'numeric'
                      })
                    : '-'
                },
              ].map(({ label, value }) => (
                <div key={label} className="bg-gray-50 dark:bg-gray-700 rounded-xl p-3 text-center">
                  <p className="text-xs text-gray-400 mb-1">{label}</p>
                  <p className="text-sm font-medium text-gray-800 dark:text-white">{value}</p>
                </div>
              ))}
            </div>
            {detailLoading ? (
              <div className="text-center py-8 text-gray-400 text-sm">กำลังโหลด...</div>
            ) : (
              <>
                <div className="mb-5">
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                    📦 แพ็กเกจ ({memberDetail?.packages.length ?? 0})
                  </h4>
                  {memberDetail?.packages.length === 0 ? (
                    <p className="text-xs text-gray-400 text-center py-4">ยังไม่มีแพ็กเกจ</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {memberDetail?.packages.map(mp => {
                        const isActive = new Date(mp.expires_at) >= new Date() && mp.sessions_remaining > 0
                        return (
                          <div key={mp.id} className={`flex items-center justify-between p-3 rounded-xl border text-sm
                            ${isActive ? 'border-green-200 dark:border-green-700 bg-green-50 dark:bg-green-900' : 'border-gray-200 dark:border-gray-600 opacity-60'}`}>
                            <div>
                              <p className="font-medium text-gray-800 dark:text-white text-xs">{mp.packages?.name ?? 'แพ็กเกจ'}</p>
                              <p className="text-xs text-gray-400 mt-0.5">หมดอายุ {new Date(mp.expires_at).toLocaleDateString('th-TH')}</p>
                            </div>
                            <span className={`text-xs px-2 py-1 rounded-full font-medium ${isActive ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                              {mp.sessions_remaining} ครั้ง
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                    📅 ประวัติการจอง ({memberDetail?.bookings.length ?? 0})
                  </h4>
                  {memberDetail?.bookings.length === 0 ? (
                    <p className="text-xs text-gray-400 text-center py-4">ยังไม่มีการจอง</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {memberDetail?.bookings.map(b => (
                        <div key={b.id} className="flex items-center justify-between p-3 rounded-xl border border-gray-100 dark:border-gray-700 text-sm">
                          <div>
                            <p className="font-medium text-gray-800 dark:text-white text-xs">{b.trainers?.full_name ?? 'เทรนเนอร์'}</p>
                            <p className="text-xs text-gray-400 mt-0.5">
                              {b.scheduled_at
                                ? new Date(b.scheduled_at).toLocaleDateString('th-TH', {
                                    day: 'numeric', month: 'short', year: 'numeric',
                                    hour: '2-digit', minute: '2-digit'
                                  })
                                : '-'}
                            </p>
                          </div>
                          <span className={`text-xs px-2 py-1 rounded-full ${statusColor[b.status]}`}>
                            {statusLabel[b.status]}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Trainer Form */}
      {showTrainerForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-gray-800 dark:text-white">
                {editingTrainer ? 'แก้ไขข้อมูลเทรนเนอร์' : 'เพิ่มเทรนเนอร์ใหม่'}
              </h3>
              <button onClick={() => setShowTrainerForm(false)} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">ชื่อ-นามสกุล *</label>
                <input type="text" placeholder="เช่น สมชาย ใจดี" value={trainerForm.full_name}
                  onChange={e => setTrainerForm(prev => ({ ...prev, full_name: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">ความเชี่ยวชาญ</label>
                <input type="text" placeholder="เช่น Weight Training, Cardio, Yoga" value={trainerForm.specialty}
                  onChange={e => setTrainerForm(prev => ({ ...prev, specialty: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">ประวัติย่อ</label>
                <textarea placeholder="เช่น มีประสบการณ์ฝึกสอนมากกว่า 5 ปี" value={trainerForm.bio}
                  onChange={e => setTrainerForm(prev => ({ ...prev, bio: e.target.value }))}
                  rows={3}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400 resize-none" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">ประสบการณ์ (ปี)</label>
                <input type="number" placeholder="5" min="0" value={trainerForm.experience_years}
                  onChange={e => setTrainerForm(prev => ({ ...prev, experience_years: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowTrainerForm(false)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-500 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                ยกเลิก
              </button>
              <button onClick={saveTrainer} disabled={savingTrainer || !trainerForm.full_name}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
                  ${savingTrainer || !trainerForm.full_name ? 'bg-gray-300 cursor-not-allowed' : 'bg-green-500 hover:bg-green-600'}`}>
                {savingTrainer ? 'กำลังบันทึก...' : editingTrainer ? 'บันทึกการแก้ไข' : 'เพิ่มเทรนเนอร์'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Package Form */}
      {showPkgForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-gray-800 dark:text-white">
                {editingPkg ? 'แก้ไขแพ็กเกจ' : 'เพิ่มแพ็กเกจใหม่'}
              </h3>
              <button onClick={() => setShowPkgForm(false)} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">ชื่อแพ็กเกจ *</label>
                <input type="text" placeholder="เช่น แพ็กเกจรายเดือน" value={pkgForm.name}
                  onChange={e => setPkgForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">คำอธิบาย</label>
                <input type="text" placeholder="รายละเอียดแพ็กเกจ" value={pkgForm.description}
                  onChange={e => setPkgForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">ราคา (บาท) *</label>
                  <input type="number" placeholder="900" value={pkgForm.price}
                    onChange={e => setPkgForm(prev => ({ ...prev, price: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">จำนวนครั้ง *</label>
                  <input type="number" placeholder="10" value={pkgForm.session_count}
                    onChange={e => setPkgForm(prev => ({ ...prev, session_count: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">อายุ (วัน) *</label>
                  <input type="number" placeholder="30" value={pkgForm.validity_days}
                    onChange={e => setPkgForm(prev => ({ ...prev, validity_days: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowPkgForm(false)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-500 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                ยกเลิก
              </button>
              <button onClick={savePackage} disabled={saving}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition active:scale-95
                  ${saving ? 'bg-gray-300 cursor-not-allowed' : 'bg-purple-500 hover:bg-purple-600'}`}>
                {saving ? 'กำลังบันทึก...' : editingPkg ? 'บันทึกการแก้ไข' : 'เพิ่มแพ็กเกจ'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}