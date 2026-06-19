"use client"
import * as React from "react"
import { cn } from "@/lib/utils"
import {
  Bar as RechartsBar,
  BarChart as RechartsBarChart,
  Cell,
  Legend,
  Line as RechartsLine,
  LineChart as RechartsLineChart,
  Pie as RechartsPie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  AreaChart as RechartsAreaChart,
  CartesianGrid,
  RadarChart as RechartsRadarChart,
  Radar as RechartsRadar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ComposedChart as RechartsComposedChart,
} from "recharts"

// Chart Container and Tooltip Components
const ChartContainer = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    config?: Record<string, { label: string; color: string }>
  }
>(({ className, config, style, ...props }, ref) => {
  const cssVars = React.useMemo(() => {
    if (!config) return {}

    return Object.entries(config).reduce(
      (vars, [key, value]) => ({
        ...vars,
        [`--color-${key}`]: value.color,
      }),
      {},
    )
  }, [config])

  return (
    <div
      ref={ref}
      className={cn("rounded-md border bg-card text-card-foreground p-4", className)}
      style={{ ...cssVars, ...style }}
      {...props}
    />
  )
})
ChartContainer.displayName = "ChartContainer"

interface ChartTooltipProps extends React.HTMLAttributes<HTMLDivElement> {
  label?: string
  value?: string | number
  children?: React.ReactNode
}

const ChartTooltip = React.forwardRef<HTMLDivElement, ChartTooltipProps>(
  ({ className, label, value, children, ...props }, ref) => {
    return (
      <div className={cn("rounded-md border bg-card text-card-foreground p-2 text-sm", className)} ref={ref} {...props}>
        {label && <div className="font-medium">{label}</div>}
        {value && <div>{value}</div>}
        {children}
      </div>
    )
  },
)
ChartTooltip.displayName = "ChartTooltip"

interface ChartTooltipContentProps extends React.HTMLAttributes<HTMLDivElement> {
  active?: boolean
  payload?: any[]
  label?: string
}

const ChartTooltipContent = React.forwardRef<HTMLDivElement, ChartTooltipContentProps>(
  ({ className, active, payload, label, ...props }, ref) => {
    if (!active || !payload?.length) return null

    return (
      <div
        ref={ref}
        className={cn("rounded-md border bg-card text-card-foreground p-3 shadow-md min-w-[200px]", className)}
        {...props}
      >
        <div className="font-medium text-base mb-2">{label}</div>
        <div className="space-y-2">
          {payload.map((item, index) => (
            <div key={index} className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="font-medium">{item.name}:</span>
                <span className="font-bold">{item.value}</span>
              </div>
              {item.payload && item.payload.details && (
                <div className="ml-5 text-xs text-muted-foreground">{item.payload.details}</div>
              )}
              {item.payload && item.payload.assignees && (
                <div className="ml-5 mt-1 flex -space-x-2">
                  {item.payload.assignees.map((assignee: any, i: number) => (
                    <div
                      key={i}
                      className="h-6 w-6 rounded-full bg-background border-2 border-background overflow-hidden flex items-center justify-center text-xs"
                    >
                      {assignee.avatar ? (
                        <img
                          src={assignee.avatar || "/placeholder.svg"}
                          alt={assignee.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        assignee.name.charAt(0)
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    )
  },
)
ChartTooltipContent.displayName = "ChartTooltipContent"

// Bar Chart Component
interface BarProps {
  data: any[]
  xField: string
  yFields: string[]
  colors: string[]
  legend?: boolean
  stacked?: boolean
  grid?: boolean
  labels?: boolean
  xAxisLabel?: string
  yAxisLabel?: string
}

function Bar({
  data,
  xField,
  yFields,
  colors,
  legend = false,
  stacked = false,
  grid = false,
  labels = false,
  xAxisLabel,
  yAxisLabel,
}: BarProps) {
  // Check if data is valid
  if (!data || data.length === 0 || !yFields.length) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">No data available</p>
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <RechartsBarChart data={data} stackOffset={stacked ? "normal" : "none"}>
        <XAxis
          dataKey={xField}
          label={xAxisLabel ? { value: xAxisLabel, position: "insideBottom", offset: -5 } : undefined}
        />
        <YAxis label={yAxisLabel ? { value: yAxisLabel, angle: -90, position: "insideLeft" } : undefined} />
        <Tooltip content={<ChartTooltipContent />} />
        {legend && <Legend />}
        {grid && <CartesianGrid strokeDasharray="3 3" />}
        {yFields.map((field, index) => (
          <RechartsBar
            key={field}
            dataKey={field}
            fill={colors[index % colors.length]}
            stackId={stacked ? "stack" : undefined}
            label={labels ? { position: "top", fill: "#666", fontSize: 12 } : undefined}
          />
        ))}
      </RechartsBarChart>
    </ResponsiveContainer>
  )
}

// Line Chart Component
interface LineProps {
  data: any[]
  xField: string
  yFields: string[]
  colors: string[]
  legend?: boolean
  grid?: boolean
  area?: boolean
  dots?: boolean
  xAxisLabel?: string
  yAxisLabel?: string
}

function Line({
  data,
  xField,
  yFields,
  colors,
  legend = false,
  grid = false,
  area = false,
  dots = false,
  xAxisLabel,
  yAxisLabel,
}: LineProps) {
  // Check if data is valid
  if (!data || data.length === 0 || !yFields.length) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">No data available</p>
      </div>
    )
  }

  if (area) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <RechartsAreaChart data={data}>
          <XAxis
            dataKey={xField}
            label={xAxisLabel ? { value: xAxisLabel, position: "insideBottom", offset: -5 } : undefined}
          />
          <YAxis label={yAxisLabel ? { value: yAxisLabel, angle: -90, position: "insideLeft" } : undefined} />
          <Tooltip content={<ChartTooltipContent />} />
          {legend && <Legend />}
          {grid && <CartesianGrid strokeDasharray="3 3" />}
          {yFields.map((field, index) => (
            <Area
              key={field}
              type="monotone"
              dataKey={field}
              stroke={colors[index % colors.length]}
              fill={colors[index % colors.length] + "40"}
              activeDot={dots ? { r: 6 } : false}
            />
          ))}
        </RechartsAreaChart>
      </ResponsiveContainer>
    )
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <RechartsLineChart data={data}>
        <XAxis
          dataKey={xField}
          label={xAxisLabel ? { value: xAxisLabel, position: "insideBottom", offset: -5 } : undefined}
        />
        <YAxis label={yAxisLabel ? { value: yAxisLabel, angle: -90, position: "insideLeft" } : undefined} />
        <Tooltip content={<ChartTooltipContent />} />
        {legend && <Legend />}
        {grid && <CartesianGrid strokeDasharray="3 3" />}
        {yFields.map((field, index) => (
          <RechartsLine
            key={field}
            type="monotone"
            dataKey={field}
            stroke={colors[index % colors.length]}
            activeDot={dots ? { r: 6 } : { r: 4 }}
          />
        ))}
      </RechartsLineChart>
    </ResponsiveContainer>
  )
}

// Pie Chart Component
interface PieProps {
  data: any[]
  nameField: string
  valueField: string
  colorField?: string
  colors?: string[]
  legend?: boolean
  innerRadius?: number
  outerRadius?: number
  paddingAngle?: number
}

function Pie({
  data,
  nameField,
  valueField,
  colorField,
  colors,
  legend = false,
  innerRadius = 0,
  outerRadius = 80,
  paddingAngle = 0,
}: PieProps) {
  // Check if data is valid
  if (!data || data.length === 0 || data.some((item) => item[valueField] === undefined)) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">No data available</p>
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <RechartsPieChart>
        <RechartsPie
          data={data}
          nameKey={nameField}
          dataKey={valueField}
          cx="50%"
          cy="50%"
          innerRadius={innerRadius}
          outerRadius={outerRadius}
          paddingAngle={paddingAngle}
          label
        >
          {data.map((entry, index) => (
            <Cell
              key={`cell-${index}`}
              fill={
                colorField ? entry[colorField] : colors ? colors[index % colors.length] : `hsl(${index * 45}, 70%, 50%)`
              }
            />
          ))}
        </RechartsPie>
        {legend && <Legend />}
        <Tooltip content={<ChartTooltipContent />} />
      </RechartsPieChart>
    </ResponsiveContainer>
  )
}

// Radar Chart Component
interface RadarProps {
  data: any[]
  dataKeys: string[]
  colors: string[]
  legend?: boolean
}

function Radar({ data, dataKeys, colors, legend = false }: RadarProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <RechartsRadarChart cx="50%" cy="50%" outerRadius="80%" data={data}>
        <PolarGrid />
        <PolarAngleAxis dataKey="subject" />
        <PolarRadiusAxis angle={30} domain={[0, 100]} />
        {dataKeys.map((key, index) => (
          <RechartsRadar
            key={key}
            name={key}
            dataKey={key}
            stroke={colors[index % colors.length]}
            fill={colors[index % colors.length] + "40"}
            fillOpacity={0.6}
          />
        ))}
        {legend && <Legend />}
        <Tooltip content={<ChartTooltipContent />} />
      </RechartsRadarChart>
    </ResponsiveContainer>
  )
}

// Composed Chart Component
interface ComposedChartProps {
  data: any[]
  xField: string
  barFields: string[]
  lineFields: string[]
  colors: string[]
  legend?: boolean
  grid?: boolean
}

function ComposedChart({
  data,
  xField,
  barFields,
  lineFields,
  colors,
  legend = false,
  grid = false,
}: ComposedChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <RechartsComposedChart data={data}>
        <XAxis dataKey={xField} />
        <YAxis yAxisId="left" />
        <YAxis yAxisId="right" orientation="right" />
        <Tooltip content={<ChartTooltipContent />} />
        {legend && <Legend />}
        {grid && <CartesianGrid strokeDasharray="3 3" />}
        {barFields.map((field, index) => (
          <RechartsBar key={field} dataKey={field} fill={colors[index % colors.length]} yAxisId="left" />
        ))}
        {lineFields.map((field, index) => (
          <RechartsLine
            key={field}
            type="monotone"
            dataKey={field}
            stroke={colors[(index + barFields.length) % colors.length]}
            yAxisId="right"
          />
        ))}
      </RechartsComposedChart>
    </ResponsiveContainer>
  )
}

export { Bar, Line, Pie, Radar, ComposedChart, ChartContainer, ChartTooltip, ChartTooltipContent }
