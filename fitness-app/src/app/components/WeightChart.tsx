'use client'
import { useState } from 'react'
import {
  AreaChart, Area,
  XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine, LabelList,
} from 'recharts'
import { WeightEntry } from '../hooks/useWeights'
import { Scale, Flame, Dumbbell, TrendingUp, TrendingDown, Minus } from 'lucide-react'

type Props = { weights: WeightEntry[] }

const METRICS = [
  { key: 'weight_kg'      as const, label: 'น้ำหนัก',    unit: 'kg', color: '#3B82F6', gradientId: 'gradWeight',  Icon: Scale   },
  { key: 'muscle_mass_kg' as const, label: 'กล้ามเนื้อ', unit: 'kg', color: '#10B981', gradientId: 'gradMuscle',  Icon: Dumbbell },
  { key: 'body_fat_pct'   as const, label: 'ไขมัน',      unit: '%',  color: '#F97316', gradientId: 'gradFat',     Icon: Flame   },
]

const formatDateShort = (s: string) => {
  const d = new Date(s)
  return `${d.getDate()}/${d.getMonth() + 1}`
}

const formatDateFull = (s: string) => {
  const d = new Date(s)
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })
}

function CustomTooltip({
  active, payload, label, unit, prevMap,
}: {
  active?: boolean
  payload?: { value: number }[]
  label?: string
  unit: string
  prevMap: Record<string, number | null>
}) {
  if (!active || !payload?.length) return null
  const val  = payload[0].value
  const prev = prevMap[label ?? ''] ?? null
  const chg  = prev !== null ? parseFloat((val - prev).toFixed(2)) : null

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 shadow-xl text-sm min-w-[130px]">
      <p className="text-gray-400 text-xs mb-1.5">{label}</p>
      <p className="text-white font-bold text-base">
        {val} <span className="text-gray-400 font-normal text-xs">{unit}</span>
      </p>
      {chg !== null && (
        <div className={`flex items-center gap-1 mt-1 text-xs font-medium ${
          chg < 0 ? 'text-green-400' : chg > 0 ? 'text-red-400' : 'text-gray-400'
        }`}>
          {chg < 0 ? <TrendingDown size={12} /> : chg > 0 ? <TrendingUp size={12} /> : <Minus size={12} />}
          {chg > 0 ? '+' : ''}{chg} {unit}
        </div>
      )}
    </div>
  )
}

export default function WeightChart({ weights }: Props) {
  const [selectedKey, setSelectedKey] = useState<typeof METRICS[number]['key']>('weight_kg')

  const metric = METRICS.find(m => m.key === selectedKey)!

  const raw = weights.map(w => ({
    dateShort: formatDateShort(w.recorded_at),
    dateFull:  formatDateFull(w.recorded_at),
    value:     w[metric.key] as number | null,
  }))

  const chartData = raw.filter(d => d.value !== null)

  const prevMap: Record<string, number | null> = {}
  chartData.forEach((d, i) => {
    prevMap[d.dateFull] = i > 0 ? chartData[i - 1].value : null
  })

  const values = chartData.map(d => d.value as number)
  const latest = values[values.length - 1]
  const first  = values[0]
  const min    = Math.min(...values)
  const max    = Math.max(...values)
  const avg    = parseFloat((values.reduce((a, b) => a + b, 0) / values.length).toFixed(2))
  const totalChange = values.length > 1
    ? parseFloat((latest - first).toFixed(2))
    : null

  const range   = max - min || 1
  const padding = range * 0.2
  const yMin    = parseFloat(Math.max(0, min - padding).toFixed(1))
  const yMax    = parseFloat((max + padding).toFixed(1))

  const showLabels = chartData.length <= 10

  if (chartData.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500 text-sm">
        ยังไม่มีข้อมูล{metric.label} — เพิ่มข้อมูลเพื่อดูกราฟ
      </div>
    )
  }

  return (
    <div>
      {/* Metric Selector */}
      <div className="flex gap-2 mb-5">
        {METRICS.map(m => (
          <button
            key={m.key}
            onClick={() => setSelectedKey(m.key)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all
              ${selectedKey === m.key
                ? 'text-white shadow-md scale-105'
                : 'text-gray-400 border border-gray-600 hover:border-gray-400 hover:text-gray-200'
              }`}
            style={selectedKey === m.key ? { background: m.color } : {}}
          >
            <m.Icon size={13} />
            {m.label}
          </button>
        ))}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        {[
          {
            label: 'ล่าสุด',
            value: latest,
            sub: null as string | null,
            highlight: true,
          },
          {
            label: 'เปลี่ยนแปลง',
            value: totalChange !== null
              ? (totalChange > 0 ? `+${totalChange}` : `${totalChange}`)
              : '-',
            sub: values.length > 1 ? `${values.length} ครั้ง` : null,
            highlight: false,
          },
          { label: 'ต่ำสุด',  value: min,  sub: null, highlight: false },
          { label: 'สูงสุด',  value: max,  sub: null, highlight: false },
        ].map(({ label, value, sub, highlight }) => (
          <div key={label}
            className={`rounded-xl p-3 border ${
              highlight
                ? 'border-opacity-40 bg-opacity-10'
                : 'border-gray-700 bg-gray-900/40'
            }`}
            style={highlight ? { borderColor: metric.color + '60', background: metric.color + '18' } : {}}
          >
            <p className="text-[10px] text-gray-400 mb-0.5 uppercase tracking-wide">{label}</p>
            <p className="text-lg font-bold text-white leading-tight">
              {value}
              <span className="text-xs text-gray-400 font-normal ml-0.5">{metric.unit}</span>
            </p>
            {sub && <p className="text-[10px] text-gray-500 mt-0.5">{sub}</p>}
          </div>
        ))}
      </div>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart
          data={chartData.map(d => ({ ...d, date: d.dateFull }))}
          margin={{ top: showLabels ? 22 : 10, right: 8, left: -10, bottom: 0 }}
        >
          <defs>
            <linearGradient id={metric.gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor={metric.color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={metric.color} stopOpacity={0.02} />
            </linearGradient>
          </defs>

          <CartesianGrid
            strokeDasharray="0"
            stroke="#1F2937"
            horizontal={true}
            vertical={false}
          />

          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: '#6B7280' }}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#6B7280' }}
            tickFormatter={v => `${v}`}
            domain={[yMin, yMax]}
            width={38}
            tickLine={false}
            axisLine={false}
            tickCount={5}
          />

          <Tooltip
            content={
              <CustomTooltip unit={metric.unit} prevMap={prevMap} />
            }
            cursor={{ stroke: metric.color, strokeWidth: 1, strokeDasharray: '4 4', strokeOpacity: 0.5 }}
          />

          {/* Average line */}
          {values.length > 2 && (
            <ReferenceLine
              y={avg}
              stroke={metric.color}
              strokeDasharray="5 4"
              strokeOpacity={0.45}
              strokeWidth={1}
              label={{
                value: `เฉลี่ย ${avg}`,
                fill: metric.color,
                fontSize: 9,
                position: 'insideTopRight',
                opacity: 0.7,
              }}
            />
          )}

          <Area
            type="monotone"
            dataKey="value"
            stroke={metric.color}
            strokeWidth={2.5}
            fill={`url(#${metric.gradientId})`}
            dot={{ r: 4, fill: metric.color, stroke: '#111827', strokeWidth: 2 }}
            activeDot={{ r: 6, fill: metric.color, stroke: '#fff', strokeWidth: 2 }}
            connectNulls
          >
            {showLabels && (
              <LabelList
                dataKey="value"
                position="top"
                style={{ fontSize: 10, fill: '#D1D5DB', fontWeight: 500 }}
                formatter={(v) => `${v}`}
              />
            )}
          </Area>
        </AreaChart>
      </ResponsiveContainer>

      {/* Data Table */}
      {chartData.length > 1 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-xs min-w-[400px]">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left py-2 px-2 text-gray-500 font-medium">วันที่</th>
                <th className="text-right py-2 px-2 text-gray-500 font-medium">{metric.label} ({metric.unit})</th>
                <th className="text-right py-2 px-2 text-gray-500 font-medium">เปลี่ยนแปลง</th>
              </tr>
            </thead>
            <tbody>
              {[...chartData].reverse().map((d, i, arr) => {
                const prev = arr[i + 1]?.value ?? null
                const chg  = prev !== null ? parseFloat(((d.value as number) - prev).toFixed(2)) : null
                return (
                  <tr key={i} className="border-b border-gray-800 hover:bg-gray-800/40 transition">
                    <td className="py-2 px-2 text-gray-300">{d.dateFull}</td>
                    <td className="py-2 px-2 text-right font-semibold"
                      style={{ color: metric.color }}>
                      {d.value}
                    </td>
                    <td className="py-2 px-2 text-right">
                      {chg !== null ? (
                        <span className={`inline-flex items-center justify-end gap-0.5 font-medium ${
                          chg < 0 ? 'text-green-400' : chg > 0 ? 'text-red-400' : 'text-gray-500'
                        }`}>
                          {chg < 0
                            ? <TrendingDown size={11} />
                            : chg > 0
                              ? <TrendingUp size={11} />
                              : <Minus size={11} />
                          }
                          {chg > 0 ? '+' : ''}{chg}
                        </span>
                      ) : (
                        <span className="text-gray-600">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
