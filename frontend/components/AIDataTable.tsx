"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Sparkles, RefreshCw, Columns3 } from "lucide-react";
import clsx from "clsx";
import type { AIMessage } from "../types";
import type { ComponentColor } from "../lib/componentColors";
import AIQueryPanel from "./AIQueryPanel";

export type AIDataTableColumn<TRecord, TColumnKey extends string> = {
  key: TColumnKey;
  label: string;
  className?: string;
  render: (record: TRecord) => React.ReactNode;
};

export type AIDataTableQueryResponse<TRecord, TColumnKey extends string> = {
  type: "filter" | "answer" | "export" | "columns";
  message: string;
  data: TRecord[] | null;
  columns?: TColumnKey[];
};

type CSVColumn<TRecord> = {
  label: string;
  value: (record: TRecord) => string | number | null | undefined;
};

interface AIDataTableProps<TRecord, TColumnKey extends string> {
  title: string;
  aiTitle: string;
  columns: AIDataTableColumn<TRecord, TColumnKey>[];
  fetchData: () => Promise<TRecord[]>;
  queryData: (
    query: string
  ) => Promise<AIDataTableQueryResponse<TRecord, TColumnKey>>;
  getRowKey: (record: TRecord) => string | number;
  suggestedQueries: string[];
  csvFilename: string;
  csvColumns: CSVColumn<TRecord>[];
  aiButtonLabel?: string;
  columnLabels?: Partial<Record<TColumnKey, string>>;
  color?: ComponentColor;
  emptyMessage?: string;
  errorMessage?: string;
  rowClassName?: (record: TRecord, index: number) => string;
  renderSubtitle?: (state: {
    displayData: TRecord[];
    isFetching: boolean;
    isFiltered: boolean;
    isColumnsCustom: boolean;
    activeColumnCount: number;
  }) => React.ReactNode;
  renderFooter?: (displayData: TRecord[]) => React.ReactNode;
}

function exportToCSV<TRecord>(
  data: TRecord[],
  csvColumns: CSVColumn<TRecord>[],
  filename: string
) {
  const headers = csvColumns.map((c) => c.label);
  const rows = data.map((record) =>
    csvColumns.map((column) => column.value(record) ?? "")
  );
  const csv = [headers, ...rows]
    .map((row) =>
      row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
    )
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

export default function AIDataTable<TRecord, TColumnKey extends string>({
  title,
  aiTitle,
  columns,
  fetchData,
  queryData,
  getRowKey,
  suggestedQueries,
  csvFilename,
  csvColumns,
  aiButtonLabel = "Consultar con IA",
  columnLabels,
  color = "sky",
  emptyMessage = "Sin resultados para este filtro",
  errorMessage = "No se pudo conectar con el servidor backend.",
  rowClassName,
  renderSubtitle,
  renderFooter,
}: AIDataTableProps<TRecord, TColumnKey>) {
  const allColumnKeys = useMemo(() => columns.map((c) => c.key), [columns]);
  const [allData, setAllData] = useState<TRecord[]>([]);
  const [displayData, setDisplayData] = useState<TRecord[]>([]);
  const [visibleColumns, setVisibleColumns] =
    useState<TColumnKey[]>(allColumnKeys);
  const [isFiltered, setIsFiltered] = useState(false);
  const [isColumnsCustom, setIsColumnsCustom] = useState(false);
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchData()
      .then((data) => {
        setAllData(data);
        setDisplayData(data);
      })
      .catch(() => setError(errorMessage))
      .finally(() => setIsFetching(false));
  }, [errorMessage, fetchData]);

  useEffect(() => {
    setVisibleColumns(allColumnKeys);
  }, [allColumnKeys]);

  const resetColumns = useCallback(() => {
    setVisibleColumns(allColumnKeys);
    setIsColumnsCustom(false);
  }, [allColumnKeys]);

  const handleReset = useCallback(() => {
    setDisplayData(allData);
    setIsFiltered(false);
    resetColumns();
    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        content: "Tabla restaurada. Mostrando todos los registros y columnas.",
      },
    ]);
  }, [allData, resetColumns]);

  const handleSubmit = useCallback(
    async (q: string) => {
      if (!q.trim() || isLoading) return;
      setMessages((prev) => [...prev, { role: "user", content: q }]);
      setQuery("");
      setIsLoading(true);

      try {
        const res = await queryData(q);

        if (res.type === "filter" && res.data) {
          setDisplayData(res.data);
          setIsFiltered(true);
        } else if (res.type === "export" && res.data) {
          exportToCSV(res.data, csvColumns, csvFilename);
        } else if (
          res.type === "columns" &&
          res.columns &&
          res.columns.length > 0
        ) {
          setVisibleColumns(res.columns);
          setIsColumnsCustom(
            res.columns.length !== allColumnKeys.length ||
              res.columns.some((c, i) => c !== allColumnKeys[i])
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
            content:
              "Ocurrio un error al procesar la consulta. Verifica que el servidor este corriendo.",
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [allColumnKeys, csvColumns, csvFilename, isLoading, queryData]
  );

  const activeCols = columns.filter((c) => visibleColumns.includes(c.key));
  const hasChanges = isFiltered || isColumnsCustom;
  const subtitle = renderSubtitle
    ? renderSubtitle({
        displayData,
        isFetching,
        isFiltered,
        isColumnsCustom,
        activeColumnCount: activeCols.length,
      })
    : isFetching
    ? "Cargando..."
    : `${displayData.length} registro${displayData.length !== 1 ? "s" : ""}${
        isFiltered ? " - filtrado" : ""
      }${isColumnsCustom ? ` - ${activeCols.length} columnas` : ""}`;

  return (
    <div>
      <div className="bg-white rounded-xl border border-[#D9DDE3] shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#D9DDE3]">
          <div>
            <h2 className="text-base font-semibold text-[#333333]">{title}</h2>
            <p className="text-xs text-[#6B7280] mt-0.5">{subtitle}</p>
          </div>
          <div className="flex items-center gap-3">
            {hasChanges && (
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 text-xs text-[#6B7280] hover:text-[#333333] transition-colors"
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
              {aiButtonLabel}
            </button>
          </div>
        </div>

        {isColumnsCustom && (
          <div className="px-6 py-2.5 border-b border-[#D9DDE3] flex items-center gap-2 flex-wrap bg-blue-50">
            <Columns3 size={12} className="text-blue-600 flex-shrink-0" />
            <span className="text-[10px] text-blue-600 font-semibold mr-1">
              Columnas activas:
            </span>
            {activeCols.map((col) => (
              <span
                key={col.key}
                className="px-2 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-700 border border-blue-200"
              >
                {columnLabels?.[col.key] ?? col.label}
              </span>
            ))}
            <button
              onClick={resetColumns}
              className="ml-auto text-[10px] text-[#6B7280] hover:text-blue-600 transition-colors"
            >
              Ver todas
            </button>
          </div>
        )}

        {error && (
          <div className="px-6 py-4 text-sm text-red-600 bg-red-50 border-b border-red-200">
            {error}
          </div>
        )}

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
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                displayData.map((record, idx) => (
                  <tr
                    key={getRowKey(record)}
                    className={clsx(
                      "border-b border-[#E5E7EB] hover:bg-[#FFF7F3] transition-colors cursor-default",
                      idx % 2 !== 0 && "bg-gray-50",
                      rowClassName?.(record, idx)
                    )}
                  >
                    {activeCols.map((col) => (
                      <td
                        key={col.key}
                        className={
                          col.className ??
                          "px-4 py-3 text-[#333333] text-sm whitespace-nowrap"
                        }
                      >
                        {col.render(record)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!isFetching && displayData.length > 0 && renderFooter?.(displayData)}
      </div>

      <AIQueryPanel
        isOpen={isAIOpen}
        onClose={() => setIsAIOpen(false)}
        onSubmit={handleSubmit}
        messages={messages}
        isLoading={isLoading}
        suggestedQueries={suggestedQueries}
        title={aiTitle}
        onClearChat={() => setMessages([])}
        badge={
          isFiltered
            ? "Filtro activo"
            : isColumnsCustom
            ? "Columnas personalizadas"
            : undefined
        }
        onReset={hasChanges ? handleReset : undefined}
        query={query}
        setQuery={setQuery}
        color={color}
      />
    </div>
  );
}
