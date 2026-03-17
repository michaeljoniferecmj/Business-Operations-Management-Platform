"use client"

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts"

interface ComparisonChartProps {
  currentData: Record<string, unknown>[]
  previousData: Record<string, unknown>[]
  dataKey: string
  currentLabel?: string
  previousLabel?: string
  xAxisKey?: string
  height?: number
}

export function ComparisonChart({
  currentData,
  previousData,
  dataKey,
  currentLabel = "Current Period",
  previousLabel = "Previous Period",
  xAxisKey = "field",
  height = 350,
}: ComparisonChartProps) {
  // Merge datasets by xAxisKey so both series appear on the same chart
  const mergedMap = new Map<
    string,
    { [key: string]: unknown; current: number; previous: number }
  >()

  for (const item of currentData) {
    const key = String(item[xAxisKey] ?? "")
    const entry = mergedMap.get(key) ?? {
      [xAxisKey]: key,
      current: 0,
      previous: 0,
    }
    entry.current = Number(item[dataKey] ?? 0)
    mergedMap.set(key, entry)
  }

  for (const item of previousData) {
    const key = String(item[xAxisKey] ?? "")
    const entry = mergedMap.get(key) ?? {
      [xAxisKey]: key,
      current: 0,
      previous: 0,
    }
    entry.previous = Number(item[dataKey] ?? 0)
    mergedMap.set(key, entry)
  }

  const merged = Array.from(mergedMap.values())

  if (merged.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-sm text-muted-foreground"
        style={{ height }}
      >
        No comparison data available
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={merged} barGap={4}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis
          dataKey={xAxisKey}
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          stroke="hsl(var(--muted-foreground))"
        />
        <YAxis
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          width={60}
          stroke="hsl(var(--muted-foreground))"
        />
        <Tooltip
          formatter={(value: any, name: any) => [
            Number(value).toLocaleString(),
            String(name),
          ]}
        />
        <Legend />
        <Bar
          dataKey="current"
          name={currentLabel}
          fill="#3b82f6"
          radius={[4, 4, 0, 0]}
        />
        <Bar
          dataKey="previous"
          name={previousLabel}
          fill="#94a3b8"
          fillOpacity={0.6}
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
