"use client"

import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts"
import { format } from "date-fns"

const DEFAULT_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"]

interface TrendChartProps {
  data: any[]
  dataKeys: string[]
  type?: "area" | "line" | "bar"
  colors?: string[]
  height?: number
  xAxisKey?: string
  xAxisFormatter?: (value: string) => string
  yAxisFormatter?: (value: number) => string
  tooltipFormatter?: (value: number, name: string) => [string, string]
  stacked?: boolean
  showLegend?: boolean
  showGrid?: boolean
}

function defaultDateFormatter(value: string): string {
  try {
    const date = new Date(value)
    if (isNaN(date.getTime())) return value
    return format(date, "MMM dd")
  } catch {
    return value
  }
}

function defaultNumberFormatter(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return String(value)
}

export function TrendChart({
  data,
  dataKeys,
  type = "area",
  colors = DEFAULT_COLORS,
  height = 300,
  xAxisKey = "date",
  xAxisFormatter = defaultDateFormatter,
  yAxisFormatter = defaultNumberFormatter,
  tooltipFormatter,
  stacked = false,
  showLegend = true,
  showGrid = true,
}: TrendChartProps) {
  if (!data || data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-sm text-muted-foreground"
        style={{ height }}
      >
        No data available
      </div>
    )
  }

  const commonProps = {
    data,
  }

  const xAxisProps = {
    dataKey: xAxisKey,
    tickFormatter: xAxisFormatter,
    tick: { fontSize: 12 },
    stroke: "hsl(var(--muted-foreground))",
    tickLine: false,
    axisLine: false,
  }

  const yAxisProps = {
    tickFormatter: yAxisFormatter,
    tick: { fontSize: 12 },
    width: 60,
    stroke: "hsl(var(--muted-foreground))",
    tickLine: false,
    axisLine: false,
  }

  const tooltipProps = tooltipFormatter
    ? {
        formatter: (value: any, name: any) => tooltipFormatter(Number(value), String(name)),
        labelFormatter: (label: any) => {
          try {
            return format(new Date(String(label)), "MMM dd, yyyy")
          } catch {
            return String(label)
          }
        },
      }
    : {
        labelFormatter: (label: any) => {
          try {
            return format(new Date(label), "MMM dd, yyyy")
          } catch {
            return label
          }
        },
      }

  const renderChart = () => {
    switch (type) {
      case "area":
        return (
          <AreaChart {...commonProps}>
            {showGrid && <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />}
            <XAxis {...xAxisProps} />
            <YAxis {...yAxisProps} />
            <Tooltip {...tooltipProps} />
            {showLegend && dataKeys.length > 1 && <Legend />}
            {dataKeys.map((key, i) => (
              <Area
                key={key}
                type="monotone"
                dataKey={key}
                stroke={colors[i % colors.length]}
                fill={colors[i % colors.length]}
                fillOpacity={0.15}
                strokeWidth={2}
                stackId={stacked ? "stack" : undefined}
              />
            ))}
          </AreaChart>
        )

      case "line":
        return (
          <LineChart {...commonProps}>
            {showGrid && <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />}
            <XAxis {...xAxisProps} />
            <YAxis {...yAxisProps} />
            <Tooltip {...tooltipProps} />
            {showLegend && dataKeys.length > 1 && <Legend />}
            {dataKeys.map((key, i) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                stroke={colors[i % colors.length]}
                strokeWidth={2}
                dot={{ r: 3, fill: colors[i % colors.length] }}
                activeDot={{ r: 5 }}
              />
            ))}
          </LineChart>
        )

      case "bar":
        return (
          <BarChart {...commonProps}>
            {showGrid && <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />}
            <XAxis {...xAxisProps} />
            <YAxis {...yAxisProps} />
            <Tooltip {...tooltipProps} />
            {showLegend && dataKeys.length > 1 && <Legend />}
            {dataKeys.map((key, i) => (
              <Bar
                key={key}
                dataKey={key}
                fill={colors[i % colors.length]}
                radius={[4, 4, 0, 0]}
                stackId={stacked ? "stack" : undefined}
              />
            ))}
          </BarChart>
        )
    }
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      {renderChart()}
    </ResponsiveContainer>
  )
}
