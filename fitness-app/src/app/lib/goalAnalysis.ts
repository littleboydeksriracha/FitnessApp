export type Goal = {
  id: string
  user_id: string
  title: string
  target_value: number
  start_value: number
  current_value: number
  unit: string
  deadline: string
  is_completed: boolean
  completed_at: string | null
  created_at: string
}

export type GoalStatus = 'on_track' | 'at_risk' | 'overdue' | 'completed'

export type GoalAnalysis = {
  progress_pct: number      // ทำได้กี่ %
  days_remaining: number    // เหลือกี่วัน
  expected_pct: number      // ควรทำได้กี่ % ณ วันนี้
  status: GoalStatus        // สถานะ
  status_label: string      // ข้อความแสดงผล
}

export function analyzeGoal(goal: Goal): GoalAnalysis {
  // เปรียบเทียบที่ midnight เพื่อหลีกเลี่ยงปัญหา timezone intraday
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const deadline = new Date(goal.deadline)
  deadline.setHours(0, 0, 0, 0)
  const start = new Date(goal.created_at)
  start.setHours(0, 0, 0, 0)

  // ป้องกัน NaN เมื่อ start_value === target_value
  const totalChange = Math.abs((goal.start_value ?? 0) - (goal.target_value ?? 0))
  const actualChange = Math.abs((goal.start_value ?? 0) - (goal.current_value ?? 0))
  const progress_pct = totalChange === 0
    ? 100
    : Math.min(Math.round((actualChange / totalChange) * 100), 100)

  // คำนวณวันที่เหลือ
  const days_remaining = Math.round(
    (deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  )

  // คำนวณว่าควรทำได้กี่ % ณ วันนี้
  const totalDays = Math.max(
    Math.round((deadline.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)),
    1
  )
  const daysPassed = totalDays - days_remaining
  const expected_pct = Math.min(
    Math.round((daysPassed / totalDays) * 100), 100
  )

  // วิเคราะห์สถานะ
  let status: GoalStatus
  let status_label: string

  if (goal.is_completed || progress_pct >= 100) {
    status = 'completed'
    status_label = 'สำเร็จแล้ว!'
  } else if (days_remaining < 0) {
    status = 'overdue'
    status_label = `เลยกำหนดมา ${Math.abs(days_remaining)} วัน`
  } else if (progress_pct >= expected_pct - 10) {
    // ทำได้ใกล้เคียงหรือเกิน % ที่ควรทำ (ยืดหยุ่น 10%)
    status = 'on_track'
    status_label = `อีก ${days_remaining} วัน — กำลังดี`
  } else {
    status = 'at_risk'
    status_label = `อีก ${days_remaining} วัน — ต้องเร่ง`
  }

  return { progress_pct, days_remaining, expected_pct, status, status_label }
}