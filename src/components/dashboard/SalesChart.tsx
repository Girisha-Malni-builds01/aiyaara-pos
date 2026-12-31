"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

interface SalesPoint {
  label: string;
  revenue: number;
}

export function SalesChart({ data }: { data: SalesPoint[] }) {
  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12, fill: "#71717a" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 12, fill: "#71717a" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `£${v}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#ffffff",
              border: "1px solid #e4e4e7",
              borderRadius: "6px",
              fontSize: "12px",
            }}
            formatter={(value) => [`£${Number(value ?? 0).toFixed(2)}`, "Sales"]}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="#255e52"
            strokeWidth={2}
            fill="#edf4f2"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
