"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { formatNaira, formatNairaCompact } from "@/lib/money";

export interface RevenuePoint {
  label: string;
  revenueKobo: number;
  orders: number;
  commissionKobo?: number;
}

/**
 * Daily revenue as one bar per day (amounts in kobo, formatted as Naira). Bars keep
 * days without sales visibly at zero instead of smoothing them into a curve.
 * With `showCommission`, the day's commission is listed in the tooltip.
 */
export function RevenueChart({ data, showCommission = false }: { data: RevenuePoint[]; showCommission?: boolean }) {
  const config = {
    revenue: { label: "Revenue", color: "var(--chart-1)" },
  } satisfies ChartConfig;

  const rows = data.map((d) => ({ label: d.label, revenue: d.revenueKobo, commission: d.commissionKobo ?? 0, orders: d.orders }));

  return (
    <ChartContainer config={config} className="aspect-auto h-72 w-full">
      <BarChart data={rows} margin={{ left: 4, right: 12, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
        <YAxis tickLine={false} axisLine={false} width={64} tickFormatter={(v: number) => formatNairaCompact(v)} />
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.6 }}
          content={
            <ChartTooltipContent
              formatter={(value, _name, item) => {
                const row = item.payload as (typeof rows)[number];
                return (
                  <div className="grid w-full gap-0.5">
                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Revenue</span>
                      <span className="font-mono font-medium">{formatNaira(Number(value))}</span>
                    </div>
                    {showCommission && (
                      <div className="flex justify-between gap-4">
                        <span className="text-muted-foreground">Commission</span>
                        <span className="font-mono font-medium">{formatNaira(row.commission)}</span>
                      </div>
                    )}
                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Orders</span>
                      <span className="font-mono font-medium">{row.orders}</span>
                    </div>
                  </div>
                );
              }}
            />
          }
        />
        <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[4, 4, 0, 0]} maxBarSize={18} />
      </BarChart>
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
