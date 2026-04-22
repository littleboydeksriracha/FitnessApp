'use client'
import { useState } from 'react'
import {
  LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine
} from 'recharts'
import { WeightEntry } from "../hooks/useWeights"

type Props = { weights: WeightEntry[] }

const formatDate = (dateStr: string) => {
  const d = new Date(dateStr)
  return `${d.getDate()}/${d.getMonth() + 1}`
}

const metrics = [
  { key: 'น้ำหนัก',    unit: 'kg', color: '#1D9E75', icon: '⚖️', field: 'weight_kg'      },
  { key: 'กล้ามเนื้อ', unit: 'kg', color: '#378ADD', icon: '💪', field: 'muscle_mass_kg' },
  { key: 'ไขมัน',      unit: '%',  color: '#D85A30', icon: '🔥', field: 'body_fat_pct'   },
] as const

export default function WeightChart({ weights }: Props) {
  const [selected, setSelected] = useState<'น้ำหนัก' | 'กล้ามเนื้อ' | 'ไขมัน'>('น้ำหนัก')

  const metric = metrics.find(m => m.key === selected)!

  const chartData = [...weights].reverse().map(w => ({
    date:  formatDate(w.recorded_at),
    value: w[metric.field as keyof WeightEntry] as number ?? null,
  }))

  const values = chartData.map(d => d.value).filter(v => v !== null) as number[]
  const latest = values[values.length - 1]
  const first  = values[0]
  const diff   = latest !== undefined && first !== undefined
    ? parseFloat((latest - first).toFixed(1))
    : null

  if (weights.length === 0) {
    return (
      <p className="text-center text-gray-400 py-10">
        ยังไม่มีข้อมูล — เริ่มบันทึกน้ำหนักได้เลยครับ
      </p>
    )
  }

  return (
    <div>
      {/* ปุ่มเลือก metric */}
      <div className="flex gap-2 mb-4">
        {metrics.map(m => (
          <button
            key={m.key}
            onClick={() => setSelected(m.key)}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium transition
              ${selected === m.key
                ? 'text-white shadow-sm'
                : 'text-gray-400 border border-gray-600 hover:border-gray-400'
              }`}
            style={selected === m.key ? { background: m.color } : {}}
          >
            {m.icon} {m.key}
          </button>
        ))}
      </div>

      {/* Stats บนกราฟ */}
      {values.length > 0 && (
        <div className="flex items-center gap-4 mb-3">
          <div>
            <p className="text-xs text-gray-400">ล่าสุด</p>
            <p className="text-2xl font-bold" style={{ color: metric.color }}>
              {latest} <span className="text-sm font-normal text-gray-400">{metric.unit}</span>
            </p>
          </div>
          {diff !== null && values.length > 1 && (
            <div className="ml-4">
              <p className="text-xs text-gray-400">เปลี่ยนแปลงทั้งหมด</p>
              <p className={`text-lg font-semibold ${
                diff < 0 ? 'text-green-400' :
                diff > 0 ? 'text-red-400' : 'text-gray-400'
              }`}>
                {diff > 0 ? '▲ +' : diff < 0 ? '▼ ' : '— '}{diff} {metric.unit}
              </p>
            </div>
          )}
        </div>
      )}

      {/* กราฟ */}
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: '#9CA3AF' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#9CA3AF' }}
            tickFormatter={v => metric.unit === '%' ? `${v}%` : `${v}`}
            domain={['auto', 'auto']}
            width={40}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{
              background: '#1F2937',
              border: '1px solid #374151',
              borderRadius: 8,
              fontSize: 12,
            }}
            formatter={(v) => [`${v} ${metric.unit}`, selected]}
            labelFormatter={(l) => `📅 ${l}`}
          />
          {/* เส้น average */}
          {values.length > 1 && (
            <ReferenceLine
              y={parseFloat((values.reduce((a, b) => a + b, 0) / values.length).toFixed(1))}
              stroke={metric.color}
              strokeDasharray="4 4"
              strokeOpacity={0.4}
              label={{
                value: 'เฉลี่ย',
                fill: '#6B7280',
                fontSize: 10,
                position: 'insideTopRight'
              }}
            />
          )}
          <Line
            type="monotone"
            dataKey="value"
            stroke={metric.color}
            strokeWidth={2.5}
            dot={{ r: 5, fill: metric.color, strokeWidth: 0 }}
            activeDot={{ r: 7 }}
            connectNulls
            name={selected}
          />
        </LineChart>
      </ResponsiveContainer>

      {/* ตารางค่าทั้งหมด */}
      {values.length > 1 && (
        <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
          {chartData.filter(d => d.value !== null).map((d, i) => (
            <div key={i} className="flex-shrink-0 text-center bg-gray-700 rounded-lg px-3 py-2 min-w-[60px]">
              <p className="text-xs text-gray-400">{d.date}</p>
              <p className="text-sm font-medium text-white mt-0.5">
                {d.value} <span className="text-xs text-gray-400">{metric.unit}</span>
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}