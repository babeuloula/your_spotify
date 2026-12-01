import {
  LineChart,
  Line as RLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { ContentType } from "recharts/types/component/Tooltip";
import { DateWithPrecision } from "../../../services/stats";

interface LineProps<
  D extends { x: number; y: number; dateWithPrecision: DateWithPrecision },
> {
  data: D[];
  xFormat?: React.ComponentProps<typeof XAxis>["tickFormatter"];
  yFormat?: React.ComponentProps<typeof YAxis>["tickFormatter"];
  customTooltip?: ContentType<any, any>;
  /** Start the Y axis at 0 instead of the lowest value (counts, durations) */
  startAtZero?: boolean;
}

export default function Line<
  D extends { x: number; y: number; dateWithPrecision: DateWithPrecision },
>({ data, xFormat, yFormat, customTooltip, startAtZero }: LineProps<D>) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 10, right: 10 }}>
        <RLine
          connectNulls
          type="monotone"
          dataKey="y"
          fill="var(--primary)"
          stroke="var(--primary)"
          strokeWidth={2}
          dot={false}
        />
        <XAxis
          name="X"
          domain={["dataMin", "dataMax"]}
          dataKey="x"
          tickFormatter={xFormat}
          style={{ fontWeight: "bold" }}
        />
        <YAxis
          domain={[startAtZero ? 0 : "dataMin", "dataMax"]}
          tickFormatter={yFormat}
          width="auto"
        />
        <Tooltip
          wrapperStyle={{ zIndex: 10 }}
          contentStyle={{ backgroundColor: "var(--background)" }}
          labelStyle={{ color: "var(--text-on-light)" }}
          content={customTooltip}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
