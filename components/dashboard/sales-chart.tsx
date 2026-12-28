'use client';

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCurrency } from '@/lib/currency';
import type { Point } from '@/lib/dashboard';

type Metric = 'revenue' | 'orders';
const AXIS = { tick: { fill: 'rgb(var(--muted-foreground))', fontSize: 12 }, tickLine: false, axisLine: false } as const;

const show = (metric: Metric, value: number) => (metric === 'revenue' ? formatCurrency(value) : `${value} order${value === 1 ? '' : 's'}`);

/** One measure at a time, in the colour of the brand. */
export default function SalesChart({ points, metric, kind }: { points: Point[]; metric: Metric; kind: 'line' | 'bar' }) {
  const parts = [
    <CartesianGrid key="grid" vertical={false} stroke="rgb(var(--border))" />,
    <XAxis key="x" dataKey="label" {...AXIS} minTickGap={28} tickMargin={8} />,
    <YAxis key="y" {...AXIS} width={52} allowDecimals={metric === 'revenue'} tickFormatter={(value: number) => (metric === 'revenue' ? `€${value}` : String(value))} />,
    <Tooltip
      key="tip"
      cursor={kind === 'line' ? { stroke: 'rgb(var(--muted-foreground))', strokeWidth: 1 } : { fill: 'rgb(var(--foreground) / 0.05)' }}
      content={({ active, payload }) => {
        const point = active && (payload?.[0]?.payload as Point | undefined);
        return point ? (
          <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-md">
            <p className="text-muted-foreground">{point.label}</p>
            <p className="mt-0.5 font-semibold tabular-nums text-foreground">{show(metric, point[metric])}</p>
          </div>
        ) : null;
      }}
    />
  ];
  const margin = { top: 8, right: 8, bottom: 0, left: 0 };
  return (
    <ResponsiveContainer width="100%" height="100%">
      {kind === 'line' ? (
        <LineChart data={points} margin={margin} accessibilityLayer={false}>
          {parts}
          <Line type="linear" dataKey={metric} stroke="var(--chart-1)" strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: 'rgb(var(--card))', strokeWidth: 2 }} isAnimationActive={false} />
        </LineChart>
      ) : (
        <BarChart data={points} margin={margin} accessibilityLayer={false}>
          {parts}
          <Bar dataKey={metric} fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      )}
    </ResponsiveContainer>
  );
}
