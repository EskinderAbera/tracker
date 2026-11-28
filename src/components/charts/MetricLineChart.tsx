import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts'
import { formatShortDate } from '../../utils/date'
import { AXIS, ChartFrame, GRID, TooltipBox } from './ChartFrame'

/** Single-series metric over time (weight, reps, e1RM...). */
export function MetricLineChart({
  data,
  label,
  format = (v) => String(v),
  height = 220,
  id,
}: {
  data: { date: string; value: number }[]
  label: string
  format?: (v: number) => string
  height?: number
  id: string
}) {
  const vals = data.map((d) => d.value)
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const pad = Math.max(1, (max - min) * 0.15)
  return (
    <ChartFrame height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        <defs>
          <linearGradient id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.25} />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="date" {...AXIS} tickFormatter={formatShortDate} minTickGap={24} />
        <YAxis {...AXIS} width={44} domain={[Math.max(0, Math.floor(min - pad)), Math.ceil(max + pad)]} allowDecimals={false} />
        <Tooltip
          cursor={{ stroke: 'var(--faint)', strokeWidth: 1 }}
          content={({ active, payload, label: l }) =>
            active && payload?.length ? <TooltipBox title={formatShortDate(String(l))} rows={[{ label, value: format(Number(payload[0].value)), color: 'var(--accent)' }]} /> : null
          }
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke="var(--accent)"
          strokeWidth={2}
          fill={`url(#grad-${id})`}
          dot={{ r: 3.5, fill: 'var(--accent)', stroke: 'var(--surface)', strokeWidth: 2 }}
          activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartFrame>
  )
}
