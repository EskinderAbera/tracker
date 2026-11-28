import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts'
import { AXIS, ChartFrame, GRID, TooltipBox } from './ChartFrame'

/** Single-series categorical bars (e.g. working sets per muscle group). */
export function BarMetricChart({
  data,
  valueLabel,
  height = 240,
  format = (v) => String(v),
}: {
  data: { name: string; value: number }[]
  valueLabel: string
  height?: number
  format?: (v: number) => string
}) {
  return (
    <ChartFrame height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }} barCategoryGap="22%">
        <CartesianGrid {...GRID} />
        <XAxis dataKey="name" {...AXIS} interval={0} tick={{ fill: 'var(--muted)', fontSize: 10 }} />
        <YAxis {...AXIS} width={40} allowDecimals={false} />
        <Tooltip
          cursor={{ fill: 'var(--surface-2)' }}
          content={({ active, payload, label }) =>
            active && payload?.length ? <TooltipBox title={String(label)} rows={[{ label: valueLabel, value: format(Number(payload[0].value)), color: 'var(--accent)' }]} /> : null
          }
        />
        <Bar dataKey="value" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
      </BarChart>
    </ChartFrame>
  )
}
