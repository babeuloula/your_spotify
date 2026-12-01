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
  D extends {
    x: number;
    y: number | null;
    dateWithPrecision: DateWithPrecision;
  },
> {
  data: D[];
  xFormat?: React.ComponentProps<typeof XAxis>["tickFormatter"];
  yFormat?: React.ComponentProps<typeof YAxis>["tickFormatter"];
  customTooltip?: ContentType<any, any>;
  /** Start the Y axis at 0 instead of the lowest value (counts, durations) */
  startAtZero?: boolean;
  /** Reversed Y axis starting at 1, for rankings (1 at the top) */
  rankAxis?: boolean;
  /** Leave a gap where y is null instead of joining the points */
  showGaps?: boolean;
}

export default function Line<
  D extends {
    x: number;
    y: number | null;
    dateWithPrecision: DateWithPrecision;
  },
>({
  data,
  xFormat,
  yFormat,
  customTooltip,
  startAtZero,
  rankAxis,
  showGaps,
}: LineProps<D>) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 10, right: 10 }}>
        <RLine
          connectNulls={!showGaps}
          type={rankAxis ? "linear" : "monotone"}
          dataKey="y"
          fill="var(--primary)"
          stroke="var(--primary)"
          strokeWidth={2}
          // Isolated points would be invisible between gaps without dots
          dot={showGaps ? { r: 3, fill: "var(--primary)" } : false}
        />
        <XAxis
          name="X"
          domain={["dataMin", "dataMax"]}
          dataKey="x"
          tickFormatter={xFormat}
          style={{ fontWeight: "bold" }}
        />
        <YAxis
          domain={[
            startAtZero ? 0 : rankAxis ? 1 : "dataMin",
            rankAxis ? (max: number) => Math.max(max, 2) : "dataMax",
          ]}
          reversed={rankAxis}
          allowDecimals={!rankAxis}
          tickFormatter={yFormat}
          width="auto"
        />
        <Tooltip
          wrapperStyle={{ zIndex: 10 }}
          contentStyle={{ backgroundColor: "var(--background)" }}
          labelStyle={{ color: "var(--text-on-light)" }}
          content={customTooltip}
          // Keep gaps hoverable so the tooltip can tell they are not ranked
          filterNull={!showGaps}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
