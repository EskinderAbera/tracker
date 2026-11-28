import { CartesianGrid, Line, LineChart, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts'
import type { WeightUnit } from '../../types'
import type { WeightPoint } from '../../services/analytics/bodyWeight'
import { formatShortDate } from '../../utils/date'
import { toDisplay } from '../../utils/units'
import { AXIS, ChartFrame, GRID, Legend, TooltipBox } from './ChartFrame'

export function BodyWeightChart({ points, target, unit, height = 260 }: { points: WeightPoint[]; target: number; unit: WeightUnit; height?: number }) {
  const data = points.map((p) => ({ date: p.date, weight: toDisplay(p.weight, unit), avg7: toDisplay(p.avg7, unit) }))
  const t = toDisplay(target, unit)
  const values = data.flatMap((d) => [d.weight, d.avg7])
  const min = Math.floor(Math.min(...values) - 1)
  const max = Math.ceil(Math.max(...values, Math.min(t, Math.max(...values) + 3)) + 1)
  const showTarget = t <= max
  return (
    <div className="space-y-3">
      <Legend
        items={[
          { label: 'Daily weight', color: 'var(--chart-secondary)' },
          { label: '7-day average', color: 'var(--accent)' },
          ...(showTarget ? [{ label: `Target ${t} ${unit}`, color: 'var(--warn)', dashed: true }] : []),
        ]}
      />
      <ChartFrame height={height}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="date" {...AXIS} tickFormatter={formatShortDate} minTickGap={24} />
          <YAxis {...AXIS} domain={[min, max]} width={44} />
          <Tooltip
            cursor={{ stroke: 'var(--faint)', strokeWidth: 1 }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <TooltipBox
                  title={formatShortDate(String(label))}
                  rows={[
                    { label: 'Weight', value: `${payload[0].payload.weight} ${unit}`, color: 'var(--chart-secondary)' },
                    { label: '7-day avg', value: `${payload[0].payload.avg7} ${unit}`, color: 'var(--accent)' },
                  ]}
                />
              ) : null
            }
          />
          {showTarget && <ReferenceLine y={t} stroke="var(--warn)" strokeDasharray="5 4" strokeWidth={1.5} />}
          <Line type="monotone" dataKey="weight" stroke="var(--chart-secondary)" strokeWidth={1.5} dot={{ r: 3, strokeWidth: 0, fill: 'var(--chart-secondary)' }} activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }} isAnimationActive={false} />
          <Line type="monotone" dataKey="avg7" stroke="var(--accent)" strokeWidth={2.5} dot={false} activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }} isAnimationActive={false} />
        </LineChart>
      </ChartFrame>
    </div>
  )
}
