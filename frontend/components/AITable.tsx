"use client";

import clsx from "clsx";
import type { GondolaRecord, GondolaColumnKey } from "../types";
import { getGondolaData, queryGondolas } from "../lib/api";
import AIDataTable, { type AIDataTableColumn } from "./AIDataTable";

const STATUS_STYLES: Record<string, string> = {
  "En Tránsito": "bg-amber-50 text-amber-700 border border-amber-200",
  Recibida: "bg-green-50 text-green-700 border border-green-200",
  Pendiente: "bg-gray-100 text-gray-600 border border-gray-300",
};

const GONDOLA_COLUMNS: AIDataTableColumn<GondolaRecord, GondolaColumnKey>[] = [
  {
    key: "gondola_id",
    label: "Góndola",
    className:
      "px-4 py-3 font-mono text-xs text-[#F37021] font-semibold whitespace-nowrap",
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
    render: (r) => r.fecha_recepcion_estimada ?? "-",
  },
];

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

const CSV_COLUMNS = [
  { label: "ID", value: (r: GondolaRecord) => r.id },
  { label: "Góndola", value: (r: GondolaRecord) => r.gondola_id },
  { label: "Proveedor", value: (r: GondolaRecord) => r.proveedor },
  { label: "Material", value: (r: GondolaRecord) => r.material },
  { label: "Peso (Tons)", value: (r: GondolaRecord) => r.peso_tons },
  { label: "Estado", value: (r: GondolaRecord) => r.estado },
  { label: "Origen", value: (r: GondolaRecord) => r.origen },
  { label: "Destino", value: (r: GondolaRecord) => r.destino },
  { label: "Fecha Despacho", value: (r: GondolaRecord) => r.fecha_despacho },
  {
    label: "Recepción Estimada",
    value: (r: GondolaRecord) => r.fecha_recepcion_estimada,
  },
  {
    label: "Recepción Real",
    value: (r: GondolaRecord) => r.fecha_recepcion_real,
  },
];

const SUGGESTED = [
  "¿Cuántas cargas tengo en tránsito?",
  "Mostrame solo góndola, estado y peso",
  "Mostrá columnas de origen y destino",
  "Mostrame las de más de 80 toneladas",
  "¿Qué proveedor tiene mayor volumen?",
  "Exportá todas las góndolas a Excel",
];

export default function AITable() {
  return (
    <AIDataTable<GondolaRecord, GondolaColumnKey>
      title="Registro de Góndolas"
      aiTitle="Registro de Góndolas"
      columns={GONDOLA_COLUMNS}
      fetchData={getGondolaData}
      queryData={queryGondolas}
      getRowKey={(record) => record.id}
      suggestedQueries={SUGGESTED}
      csvFilename="gondolas-ternium.csv"
      csvColumns={CSV_COLUMNS}
      aiButtonLabel="Consultar con IA"
      columnLabels={COLUMN_LABEL}
      color="sky"
      renderSubtitle={({
        displayData,
        isFetching,
        isFiltered,
        isColumnsCustom,
        activeColumnCount,
      }) =>
        isFetching
          ? "Cargando..."
          : `${displayData.length} registro${
              displayData.length !== 1 ? "s" : ""
            }${isFiltered ? " - filtrado" : ""}${
              isColumnsCustom ? ` - ${activeColumnCount} columnas` : ""
            }`
      }
      renderFooter={(displayData) => (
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
    />
  );
}
