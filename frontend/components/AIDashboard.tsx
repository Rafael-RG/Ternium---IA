"use client";

import { useState, useEffect, useCallback } from "react";
import { Sparkles, RefreshCw, LayoutGrid } from "lucide-react";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import clsx from "clsx";
import type { KPI, AIMessage } from "../types";
import { getDashboardKPIs, queryDashboard } from "../lib/api";
import { COMPONENT_COLORS } from "../lib/componentColors";
import AIQueryPanel from "./AIQueryPanel";

const COLOR = COMPONENT_COLORS.amber;

const STATUS_CONFIG = {
  verde: {
    bg: "bg-green-50",
    border: "border-green-200",
    text: "text-green-700",
    dot: "bg-green-500",
    line: "#16a34a",
    label: "En objetivo",
    labelColor: "text-green-600",
  },
  rojo: {
    bg: "bg-red-50",
    border: "border-red-200",
    text: "text-red-700",
    dot: "bg-red-500",
    line: "#dc2626",
    label: "Fuera de objetivo",
    labelColor: "text-red-600",
  },
  amarillo: {
    bg: "bg-amber-50",
    border: "border-amber-200",
    text: "text-amber-700",
    dot: "bg-amber-500",
    line: "#d97706",
    label: "Próximo al objetivo",
    labelColor: "text-amber-600",
  },
};

const SUGGESTED = [
  "Explicame este dashboard",
  "Mostrame solo los KPIs en rojo",
  "Mostrá solo los de calidad",
  "¿Por qué el Overcasting está en rojo?",
  "¿Cuál es el principal desvío del período?",
  "Mostrar todos los KPIs",
];

interface KPICardProps {
  kpi: KPI;
  highlighted: boolean;
}

function KPICard({ kpi, highlighted }: KPICardProps) {
  const cfg = STATUS_CONFIG[kpi.estado];
  const deviation = kpi.valor_actual - kpi.objetivo;
  const deviationStr =
    (deviation >= 0 ? "+" : "") + deviation.toFixed(1) + kpi.unidad;

  return (
    <div
      className={clsx(
        "rounded-xl border p-5 transition-all duration-300",
        cfg.bg,
        cfg.border,
        highlighted &&
          clsx("ring-2 ring-offset-2 ring-offset-white scale-[1.02] shadow-md", COLOR.highlightRing)
      )}
    >
      {/* Card header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-medium text-[#333333] truncate">
            {kpi.nombre}
          </h3>
            <p className="text-xs text-[#6B7280] mt-0.5">{kpi.periodo}</p>
        </div>
        <div
          className={clsx(
            "w-2.5 h-2.5 rounded-full flex-shrink-0 mt-1 ml-2",
            cfg.dot
          )}
        />
      </div>

      {/* Main value + chart */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className={clsx("text-3xl font-bold leading-none", cfg.text)}>
            {kpi.valor_actual.toFixed(1)}
            <span className="text-lg">{kpi.unidad}</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-xs text-[#6B7280]">
              Obj: {kpi.objetivo}
              {kpi.unidad}
            </span>
            <span
              className={clsx(
                "text-xs font-medium px-1.5 py-0.5 rounded",
                cfg.bg,
                cfg.labelColor
              )}
            >
              {deviationStr}
            </span>
          </div>
        </div>

        {/* Trend sparkline */}
        <div className="w-28 h-14 flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={kpi.historico}>
              <Line
                type="monotone"
                dataKey="valor"
                stroke={cfg.line}
                strokeWidth={2}
                dot={false}
              />
              <Tooltip
                content={({ active, payload }) =>
                  active && payload?.length ? (
                    <div className="bg-white border border-[#D9DDE3] rounded-lg px-2 py-1 text-xs text-[#333333] shadow-sm">
                      {payload[0].payload.semana}: {payload[0].value}
                      {kpi.unidad}
                    </div>
                  ) : null
                }
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Status label */}
      <div className={clsx("mt-3 text-xs font-medium", cfg.labelColor)}>
        {cfg.label}
      </div>
    </div>
  );
}

export default function AIDashboard() {
  const [kpis, setKpis] = useState<KPI[]>([]);
  const [highlightedKpis, setHighlightedKpis] = useState<string[]>([]);
  const [filteredKpis, setFilteredKpis] = useState<string[] | null>(null);
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDashboardKPIs()
      .then(setKpis)
      .catch(() => setError("No se pudo conectar con el servidor backend."))
      .finally(() => setIsFetching(false));
  }, []);

  const handleSubmit = useCallback(
    async (q: string) => {
      if (!q.trim() || isLoading) return;

      setMessages((prev) => [...prev, { role: "user", content: q }]);
      setQuery("");
      setIsLoading(true);

      try {
        const res = await queryDashboard(q);

        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: res.message },
        ]);

        if (res.highlighted_kpis?.length) {
          setHighlightedKpis(res.highlighted_kpis);
          setTimeout(() => setHighlightedKpis([]), 5000);
        }

        if (res.filtered_kpis !== undefined) {
          setFilteredKpis(res.filtered_kpis ?? null);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              "⚠️ Ocurrió un error al procesar la consulta. Verificá que el servidor esté corriendo.",
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading]
  );

  const summary = {
    enObjetivo: kpis.filter((k) => k.estado === "verde").length,
    fueraObjetivo: kpis.filter((k) => k.estado === "rojo").length,
    proximo: kpis.filter((k) => k.estado === "amarillo").length,
  };

  const KPI_LABELS: Record<string, string> = {
    toneladas: "Toneladas",
    overcasting: "Overcasting",
    scrap: "Scrap",
    asignacion_orden: "Asig. Orden",
    cumplimiento_piezas: "Cumpl. Piezas",
    eficiencia_programa: "Efic. Programa",
  };

  const visibleKpis = filteredKpis ? kpis.filter((k) => filteredKpis.includes(k.id)) : kpis;

  return (
    <div>
      <div className="bg-white rounded-xl border border-[#D9DDE3] shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#D9DDE3]">
          <div>
            <h2 className="text-base font-semibold text-[#333333]">
              Dashboard Operacional
            </h2>
            <div className="flex items-center gap-4 mt-1">
              <p className="text-xs text-[#6B7280]">
                Cumplimiento de Programas — Mayo 2026
              </p>
              {!isFetching && (
                <div className="flex items-center gap-3 text-xs">
                  <span className="flex items-center gap-1 text-green-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                    {summary.enObjetivo} en objetivo
                  </span>
                  <span className="flex items-center gap-1 text-red-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                    {summary.fueraObjetivo} con desvío
                  </span>
                  {summary.proximo > 0 && (
                    <span className="flex items-center gap-1 text-amber-600">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      {summary.proximo} próximos
                    </span>
                  )}
                </div>
              )}
            </div>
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

        {/* Active KPI filter pills */}
        {filteredKpis && filteredKpis.length > 0 && (
          <div className="px-6 py-2.5 border-b border-[#D9DDE3] flex items-center gap-2 flex-wrap bg-amber-50">
            <LayoutGrid size={12} className="text-amber-600 flex-shrink-0" />
            <span className="text-[10px] text-amber-700 font-semibold mr-1">KPIs visibles:</span>
            {filteredKpis.map((id) => (
              <span
                key={id}
                className="px-2 py-0.5 rounded text-[10px] font-medium bg-amber-100 text-amber-700 border border-amber-200"
              >
                {KPI_LABELS[id] ?? id}
              </span>
            ))}
            <button
              onClick={() => setFilteredKpis(null)}
              className="ml-auto text-[10px] text-[#6B7280] hover:text-amber-600 transition-colors flex items-center gap-1"
            >
              <RefreshCw size={10} />
              Ver todos
            </button>
          </div>
        )}

        {error && (
          <div className="px-6 py-4 text-sm text-red-600 bg-red-50 border-b border-red-200">
            ⚠️ {error}
          </div>
        )}

        {/* KPI Grid */}
        <div className="p-6">
          {isFetching ? (
            <div className="grid grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-[#D9DDE3] bg-gray-100 h-40 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleKpis.map((kpi) => (
                <KPICard
                  key={kpi.id}
                  kpi={kpi}
                  highlighted={highlightedKpis.includes(kpi.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <AIQueryPanel
        isOpen={isAIOpen}
        onClose={() => setIsAIOpen(false)}
        onSubmit={handleSubmit}
        messages={messages}
        isLoading={isLoading}
        suggestedQueries={SUGGESTED}
        title="Dashboard Operacional"
        onClearChat={() => setMessages([])}
        badge={filteredKpis ? `${filteredKpis.length} KPIs visibles` : undefined}
        onReset={filteredKpis ? () => setFilteredKpis(null) : undefined}
        query={query}
        setQuery={setQuery}
        color="amber"
      />
    </div>
  );
}
