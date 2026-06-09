"use client";

import { useState, useEffect, useCallback } from "react";
import { Sparkles, BarChart2, ZoomIn, RefreshCw } from "lucide-react";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from "recharts";
import clsx from "clsx";
import type { ChartDataPoint, AIMessage } from "../types";
import { getChartData, queryChart } from "../lib/api";
import { COMPONENT_COLORS } from "../lib/componentColors";
import AIQueryPanel from "./AIQueryPanel";

const COLOR = COMPONENT_COLORS.violet;

const SUGGESTED = [
  "¿Qué tendencia observás?",
  "Mostrá solo los últimos 2 meses",
  "Focalizá en abril y mayo",
  "¿Hubo alguna anomalía?",
  "Analizá el Overcasting",
  "Ver todo el período",
];

const VIEW_TABS = [
  { id: "produccion" as const, label: "Producción vs Objetivo" },
  { id: "calidad" as const, label: "Indicadores de Calidad" },
];

const CustomTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-[#D9DDE3] rounded-lg p-3 text-xs shadow-md">
      <p className="font-semibold text-[#333333] mb-2">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-[#6B7280]">
          <span
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: p.color }}
          />
          <span>{p.name}:</span>
          <span className="font-semibold text-[#333333]">{p.value?.toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
};

export default function AIChart() {
  const [data, setData] = useState<ChartDataPoint[]>([]);
  const [highlightedMonths, setHighlightedMonths] = useState<string[]>([]);
  const [focusMetric, setFocusMetric] = useState<string | null>(null);
  const [monthRange, setMonthRange] = useState<string[] | null>(null);
  const [view, setView] = useState<"produccion" | "calidad">("produccion");
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);

  useEffect(() => {
    getChartData()
      .then(setData)
      .finally(() => setIsFetching(false));
  }, []);

  // Auto-switch view based on AI focus metric
  useEffect(() => {
    if (focusMetric === "overcasting" || focusMetric === "scrap") {
      setView("calidad");
    } else if (focusMetric === "toneladas" || focusMetric === "eficiencia") {
      setView("produccion");
    }
  }, [focusMetric]);

  const handleSubmit = useCallback(
    async (q: string) => {
      if (!q.trim() || isLoading) return;

      setMessages((prev) => [...prev, { role: "user", content: q }]);
      setQuery("");
      setIsLoading(true);

      try {
        const res = await queryChart(q);

        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: res.message },
        ]);

        if (res.highlighted_months?.length) {
          setHighlightedMonths(res.highlighted_months);
          setTimeout(() => setHighlightedMonths([]), 6000);
        }
        if (res.focus_metric) {
          setFocusMetric(res.focus_metric);
          setTimeout(() => setFocusMetric(null), 6000);
        }
        if (res.month_range !== undefined) {
          setMonthRange(res.month_range ?? null);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: "⚠️ Error al procesar la consulta. Verificá el servidor.",
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading]
  );

  const getBarFill = (mes_short: string) => {
    if (!highlightedMonths.length) return "#CBD5E1";
    return highlightedMonths.includes(mes_short) ? "#F37021" : "#E2E8F0";
  };

  const visibleData = monthRange ? data.filter((d) => monthRange.includes(d.mes_short)) : data;

  return (
    <div>
      <div className="bg-white rounded-xl border border-[#D9DDE3] shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#D9DDE3]">
          <div>
            <h2 className="text-base font-semibold text-[#333333] flex items-center gap-2">
              <BarChart2 size={16} className="text-[#F37021]" />
              Producción Histórica — Planta Pesquería
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Ene 2026 — May 2026 | Laminación en Caliente
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* View tabs */}
            <div className="flex bg-[#F5F6F8] rounded-lg p-0.5 border border-[#D9DDE3]">
              {VIEW_TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setView(t.id)}
                  className={clsx(
                    "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                    view === t.id
                      ? "bg-white text-[#333333] shadow-sm border border-[#D9DDE3]"
                      : "text-[#6B7280] hover:text-[#333333]"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setIsAIOpen((v) => !v)}
              className={clsx(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all border",
                isAIOpen ? "btn-ai" : "btn-ai-idle"
              )}
            >
              <Sparkles size={14} />
              Analizar con IA
            </button>
          </div>
        </div>

        {/* Month zoom indicator */}
        {monthRange && (
          <div className="px-6 py-2.5 border-b border-[#D9DDE3] flex items-center gap-2 flex-wrap bg-violet-50">
            <ZoomIn size={12} className="text-violet-600 flex-shrink-0" />
            <span className="text-[10px] text-violet-700 font-semibold mr-1">Zoom activo:</span>
            {monthRange.map((m) => (
              <span
                key={m}
                className="px-2 py-0.5 rounded text-[10px] font-medium bg-violet-100 text-violet-700 border border-violet-200"
              >
                {m}
              </span>
            ))}
            <button
              onClick={() => setMonthRange(null)}
              className="ml-auto text-[10px] text-[#6B7280] hover:text-violet-600 transition-colors flex items-center gap-1"
            >
              <RefreshCw size={10} />
              Ver todo
            </button>
          </div>
        )}

        {/* Chart area */}
        <div className="p-6">
          {isFetching ? (
            <div className="h-72 flex items-center justify-center">
              <div className="flex gap-1.5">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
              </div>
            </div>
          ) : view === "produccion" ? (
            <>
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart
                  data={visibleData}
                  margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#E5E7EB"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="mes_short"
                    tick={{ fill: "#6B7280", fontSize: 12 }}
                    axisLine={{ stroke: "#E5E7EB" }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: "#6B7280", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) =>
                      v === 0 ? "" : `${(v / 1000).toFixed(0)}k`
                    }
                    domain={[85000, 102000]}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    wrapperStyle={{
                      paddingTop: "16px",
                      fontSize: "12px",
                      color: "#6B7280",
                    }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="toneladas_prod"
                    name="Toneladas Producidas"
                    radius={[4, 4, 0, 0]}
                  >
                    {data.map((entry) => (
                      <Cell
                        key={entry.mes_short}
                        fill={getBarFill(entry.mes_short)}
                      />
                    ))}
                  </Bar>
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="toneladas_obj"
                    name="Objetivo"
                    stroke="#F37021"
                    strokeWidth={2}
                    strokeDasharray="6 3"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>

              {highlightedMonths.length > 0 && (
              <p className="text-center text-xs mt-1 animate-pulse text-[#F37021]">
                  Meses resaltados por la IA: {highlightedMonths.join(", ")}
                </p>
              )}
            </>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart
                  data={visibleData}
                  margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#E5E7EB"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="mes_short"
                    tick={{ fill: "#6B7280", fontSize: 12 }}
                    axisLine={{ stroke: "#E5E7EB" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "#6B7280", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${v}%`}
                    domain={[0, 5]}
                  />
                  <Tooltip
                    content={<CustomTooltip />}
                    formatter={(v: number) => `${v}%`}
                  />
                  <Legend
                    wrapperStyle={{
                      paddingTop: "16px",
                      fontSize: "12px",
                      color: "#6B7280",
                    }}
                  />
                  {/* Objective reference lines */}
                  <ReferenceLine
                    y={2}
                    stroke="#f59e0b"
                    strokeDasharray="6 3"
                    strokeWidth={1.5}
                    label={{
                      value: "Obj. OC 2%",
                      fill: "#f59e0b",
                      fontSize: 10,
                      position: "insideTopLeft",
                    }}
                  />
                  <ReferenceLine
                    y={1}
                    stroke="#60a5fa"
                    strokeDasharray="6 3"
                    strokeWidth={1.5}
                    label={{
                      value: "Obj. Scrap 1%",
                      fill: "#60a5fa",
                      fontSize: 10,
                      position: "insideTopLeft",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="overcasting"
                    name="Overcasting %"
                    stroke="#E31937"
                    strokeWidth={2.5}
                    dot={{ fill: "#E31937", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="scrap"
                    name="Scrap %"
                    stroke="#60a5fa"
                    strokeWidth={2.5}
                    dot={{ fill: "#60a5fa", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>

              {highlightedMonths.length > 0 && (
                <p className="text-center text-xs mt-1 animate-pulse text-[#F37021]">
                  Foco en: {highlightedMonths.join(", ")}
                </p>
              )}
            </>
          )}
        </div>

        {/* Summary row */}
        {!isFetching && (
          <div className="px-6 py-3 border-t border-[#D9DDE3] flex items-center gap-8 text-xs text-[#6B7280] flex-wrap">
            {[
              { label: "Mejor mes", value: "Mar 2026 (100.1%)", color: "text-green-400" },
              { label: "Mes crítico", value: "Abr 2026 (93.3%)", color: "text-red-400" },
              { label: "OC máximo", value: "May 2026 (3.2%)", color: "text-red-400" },
              { label: "Scrap mín.", value: "Mar 2026 (0.8%)", color: "text-green-400" },
            ].map((s) => (
              <span key={s.label}>
                {s.label}:{" "}
                <span className={clsx("font-medium", s.color)}>{s.value}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <AIQueryPanel
        isOpen={isAIOpen}
        onClose={() => setIsAIOpen(false)}
        onSubmit={handleSubmit}
        messages={messages}
        isLoading={isLoading}
        suggestedQueries={SUGGESTED}
        title="Producción Histórica"
        onClearChat={() => setMessages([])}
        badge={monthRange ? `Zoom: ${monthRange.join(", ")}` : undefined}
        onReset={monthRange ? () => setMonthRange(null) : undefined}
        query={query}
        setQuery={setQuery}
        color="violet"
      />
    </div>
  );
}
