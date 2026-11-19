"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { formatNaira, formatNairaCompact } from "@/lib/money";

export interface RevenuePoint {
  label: string;
  revenueKobo: number;
  orders: number;
  commissionKobo?: number;
}

/** Daily revenue area chart (amounts in kobo, formatted as Naira). */
export function RevenueChart({ data, showCommission = false }: { data: RevenuePoint[]; showCommission?: boolean }) {
  const config = {
    revenue: { label: "Revenue", color: "var(--chart-1)" },
    commission: { label: "Commission", color: "var(--chart-2)" },
  } satisfies ChartConfig;

  const rows = data.map((d) => ({ label: d.label, revenue: d.revenueKobo, commission: d.commissionKobo ?? 0, orders: d.orders }));

  return (
    <ChartContainer config={config} className="aspect-auto h-72 w-full">
      <AreaChart data={rows} margin={{ left: 4, right: 12, top: 8 }}>
        <defs>
          <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.35} />
            <stop offset="95%" stopColor="var(--color-revenue)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
        <YAxis tickLine={false} axisLine={false} width={64} tickFormatter={(v: number) => formatNairaCompact(v)} />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <div className="flex w-full justify-between gap-4">
                  <span className="text-muted-foreground">{config[name as keyof typeof config]?.label ?? name}</span>
                  <span className="font-mono font-medium">{formatNaira(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        <Area dataKey="revenue" type="monotone" stroke="var(--color-revenue)" fill="url(#fillRevenue)" strokeWidth={2} />
        {showCommission && (
          <Area dataKey="commission" type="monotone" stroke="var(--color-commission)" fill="transparent" strokeWidth={2} />
        )}
      </AreaChart>
    </ChartContainer>
  );
}

/** Horizontal bar chart for "top N" lists (amounts in kobo). */
export function TopBarChart({ data }: { data: Array<{ name: string; valueKobo: number }> }) {
  const config = { value: { label: "Revenue", color: "var(--chart-1)" } } satisfies ChartConfig;
  const rows = data.map((d) => ({ name: d.name.length > 22 ? `${d.name.slice(0, 21)}…` : d.name, value: d.valueKobo }));
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid horizontal={false} />
        <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v: number) => formatNairaCompact(v)} />
        <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={140} />
        <ChartTooltip
          content={<ChartTooltipContent formatter={(value) => <span className="font-mono">{formatNaira(Number(value))}</span>} />}
        />
        <Bar dataKey="value" fill="var(--color-value)" radius={4} />
      </BarChart>
    </ChartContainer>
  );
}
