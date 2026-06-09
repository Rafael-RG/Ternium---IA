"use client";

import { useState, useEffect, useCallback } from "react";
import { Sparkles, RefreshCw, Columns3 } from "lucide-react";
import clsx from "clsx";
import type { GondolaRecord, GondolaColumnKey, AIMessage } from "../types";
import { getGondolaData, queryGondolas } from "../lib/api";
import { COMPONENT_COLORS } from "../lib/componentColors";
import AIQueryPanel from "./AIQueryPanel";

const COLOR = COMPONENT_COLORS.sky;

// ─── Column definitions ──────────────────────────────────────────────────────

type ColumnDef = {
  key: GondolaColumnKey;
  label: string;
  className: string;
  render: (r: GondolaRecord) => React.ReactNode;
};

const ALL_COLUMN_DEFS: ColumnDef[] = [
  {
    key: "gondola_id",
    label: "Góndola",
    className: "px-4 py-3 font-mono text-xs text-[#F37021] font-semibold whitespace-nowrap",
    render: (r) => r.gondola_id,
  },
  {
    key: "proveedor",
    label: "Proveedor",
    className: "px-4 py-3 text-[#333333] text-sm whitespace-nowrap",
    render: (r) => r.proveedor,
  },
  {
    key: "material",
    label: "Material",
    className: "px-4 py-3 text-[#6B7280] text-xs whitespace-nowrap",
    render: (r) => r.material,
  },
  {
    key: "peso_tons",
    label: "Peso (t)",
    className: "px-4 py-3 text-right font-mono font-semibold text-[#333333]",
    render: (r) => r.peso_tons.toFixed(1),
  },
  {
    key: "estado",
    label: "Estado",
    className: "px-4 py-3",
    render: (r) => (
      <span
        className={clsx(
          "px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap",
          STATUS_STYLES[r.estado]
        )}
      >
        {r.estado}
      </span>
    ),
  },
  {
    key: "origen",
    label: "Origen",
    className: "px-4 py-3 text-[#6B7280] text-xs whitespace-nowrap",
    render: (r) => r.origen,
  },
  {
    key: "destino",
    label: "Destino",
    className: "px-4 py-3 text-[#6B7280] text-xs whitespace-nowrap",
    render: (r) => r.destino,
  },
  {
    key: "fecha_recepcion_estimada",
    label: "Recep. Estimada",
    className: "px-4 py-3 text-[#9CA3AF] text-xs whitespace-nowrap font-mono",
    render: (r) => r.fecha_recepcion_estimada ?? "—",
  },
];

const ALL_COLUMN_KEYS = ALL_COLUMN_DEFS.map((c) => c.key);

const COLUMN_LABEL: Record<GondolaColumnKey, string> = {
  gondola_id: "Góndola",
  proveedor: "Proveedor",
  material: "Material",
  peso_tons: "Peso",
  estado: "Estado",
  origen: "Origen",
  destino: "Destino",
  fecha_recepcion_estimada: "Recep. Estimada",
};

// ─── Misc ────────────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<string, string> = {
  "En Tránsito": "bg-amber-50 text-amber-700 border border-amber-200",
  Recibida: "bg-green-50 text-green-700 border border-green-200",
  Pendiente: "bg-gray-100 text-gray-600 border border-gray-300",
};

const SUGGESTED = [
  "¿Cuántas cargas tengo en tránsito?",
  "Mostrame solo góndola, estado y peso",
  "Mostrá columnas de origen y destino",
  "Mostrame las de más de 80 toneladas",
  "¿Qué proveedor tiene mayor volumen?",
  "Exportá todas las góndolas a Excel",
];

function exportToCSV(data: GondolaRecord[], filename: string) {
  const headers = [
    "ID", "Góndola", "Proveedor", "Material", "Peso (Tons)",
    "Estado", "Origen", "Destino", "Fecha Despacho",
    "Recepción Estimada", "Recepción Real",
  ];
  const rows = data.map((r) => [
    r.id, r.gondola_id, r.proveedor, r.material, r.peso_tons,
    r.estado, r.origen, r.destino, r.fecha_despacho ?? "",
    r.fecha_recepcion_estimada ?? "", r.fecha_recepcion_real ?? "",
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((v) => `"${v}"`).join(","))
    .join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AITable() {
  const [allData, setAllData] = useState<GondolaRecord[]>([]);
  const [displayData, setDisplayData] = useState<GondolaRecord[]>([]);
  const [visibleColumns, setVisibleColumns] = useState<GondolaColumnKey[]>(ALL_COLUMN_KEYS);
  const [isFiltered, setIsFiltered] = useState(false);
  const [isColumnsCustom, setIsColumnsCustom] = useState(false);
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getGondolaData()
      .then((data) => {
        setAllData(data);
        setDisplayData(data);
      })
      .catch(() => setError("No se pudo conectar con el servidor backend."))
      .finally(() => setIsFetching(false));
  }, []);

  const handleReset = useCallback(() => {
    setDisplayData(allData);
    setIsFiltered(false);
    setVisibleColumns(ALL_COLUMN_KEYS);
    setIsColumnsCustom(false);
    setMessages((prev) => [
      ...prev,
      { role: "assistant", content: "✅ Tabla restaurada. Mostrando todos los registros y columnas." },
    ]);
  }, [allData]);

  const handleSubmit = useCallback(
    async (q: string) => {
      if (!q.trim() || isLoading) return;
      setMessages((prev) => [...prev, { role: "user", content: q }]);
      setQuery("");
      setIsLoading(true);

      try {
        const res = await queryGondolas(q);

        if (res.type === "filter" && res.data) {
          setDisplayData(res.data);
          setIsFiltered(true);
        } else if (res.type === "export" && res.data) {
          exportToCSV(res.data, "gondolas-ternium.csv");
        } else if (res.type === "columns" && res.columns && res.columns.length > 0) {
          setVisibleColumns(res.columns);
          setIsColumnsCustom(
            res.columns.length !== ALL_COLUMN_KEYS.length ||
            res.columns.some((c, i) => c !== ALL_COLUMN_KEYS[i])
          );
        }

        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: res.message, type: res.type },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: "⚠️ Ocurrió un error al procesar la consulta. Verificá que el servidor esté corriendo.",
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading]
  );

  const activeCols = ALL_COLUMN_DEFS.filter((c) => visibleColumns.includes(c.key));
  const hasChanges = isFiltered || isColumnsCustom;

  return (
    <div>
      <div className="bg-white rounded-xl border border-[#D9DDE3] shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#D9DDE3]">
          <div>
            <h2 className="text-base font-semibold text-[#333333]">
              Registro de Góndolas
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {isFetching
                ? "Cargando…"
                : `${displayData.length} registro${displayData.length !== 1 ? "s" : ""}${isFiltered ? " · filtrado" : ""}${isColumnsCustom ? ` · ${activeCols.length} columnas` : ""}`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {hasChanges && (
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors"
              >
                <RefreshCw size={12} />
                Restaurar
              </button>
            )}
            <button
              onClick={() => setIsAIOpen((v) => !v)}
              className={clsx(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all border",
                isAIOpen ? "btn-ai" : "btn-ai-idle"
              )}
            >
              <Sparkles size={14} />
              Consultar con IA
            </button>
          </div>
        </div>

        {/* Column pills — shown when AI customized columns */}
        {isColumnsCustom && (
          <div className="px-6 py-2.5 border-b border-[#D9DDE3] flex items-center gap-2 flex-wrap bg-blue-50">
            <Columns3 size={12} className="text-blue-600 flex-shrink-0" />
            <span className="text-[10px] text-blue-600 font-semibold mr-1">Columnas activas:</span>
            {activeCols.map((col) => (
              <span
                key={col.key}
                className="px-2 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-700 border border-blue-200"
              >
                {COLUMN_LABEL[col.key]}
              </span>
            ))}
            <button
              onClick={() => {
                setVisibleColumns(ALL_COLUMN_KEYS);
                setIsColumnsCustom(false);
              }}
              className="ml-auto text-[10px] text-[#6B7280] hover:text-blue-600 transition-colors"
            >
              Ver todas
            </button>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="px-6 py-4 text-sm text-red-600 bg-red-50 border-b border-red-200">
            ⚠️ {error}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#D9DDE3] bg-[#F5F6F8]">
                {activeCols.map((col) => (
                  <th
                    key={col.key}
                    className="px-4 py-3 text-left text-xs font-semibold text-[#6B7280] uppercase tracking-wide whitespace-nowrap"
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isFetching ? (
                <tr>
                  <td
                    colSpan={activeCols.length}
                    className="px-4 py-16 text-center text-[#6B7280] text-sm"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                    </div>
                  </td>
                </tr>
              ) : displayData.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeCols.length}
                    className="px-4 py-16 text-center text-[#6B7280] text-sm"
                  >
                    Sin resultados para este filtro
                  </td>
                </tr>
              ) : (
                displayData.map((record, idx) => (
                  <tr
                    key={record.id}
                    className={clsx(
                      "border-b border-[#E5E7EB] hover:bg-[#FFF7F3] transition-colors cursor-default",
                      idx % 2 !== 0 && "bg-gray-50"
                    )}
                  >
                    {activeCols.map((col) => (
                      <td key={col.key} className={col.className}>
                        {col.render(record)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer summary */}
        {!isFetching && displayData.length > 0 && (
          <div className="px-6 py-3 border-t border-[#D9DDE3] flex items-center gap-6 text-xs text-[#6B7280]">
            <span>
              Peso total:{" "}
              <span className="text-[#333333] font-medium">
                {displayData.reduce((acc, r) => acc + r.peso_tons, 0).toFixed(1)} t
              </span>
            </span>
            <span>
              Peso promedio:{" "}
              <span className="text-[#333333] font-medium">
                {(
                  displayData.reduce((acc, r) => acc + r.peso_tons, 0) /
                  displayData.length
                ).toFixed(1)}{" "}
                t
              </span>
            </span>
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
        title="Registro de Góndolas"
        onClearChat={() => setMessages([])}
        badge={isFiltered ? "Filtro activo" : isColumnsCustom ? "Columnas personalizadas" : undefined}
        onReset={hasChanges ? handleReset : undefined}
        query={query}
        setQuery={setQuery}
        color="sky"
      />
    </div>
  );
}
