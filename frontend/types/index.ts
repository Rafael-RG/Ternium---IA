export interface GondolaRecord {
  id: number;
  gondola_id: string;
  proveedor: string;
  material: string;
  peso_tons: number;
  estado: "En Tránsito" | "Recibida" | "Pendiente";
  origen: string;
  destino: string;
  fecha_despacho: string | null;
  fecha_recepcion_estimada: string | null;
  fecha_recepcion_real: string | null;
}

export interface KPIHistorico {
  semana: string;
  valor: number;
}

export interface KPI {
  id: string;
  nombre: string;
  valor_actual: number;
  objetivo: number;
  unidad: string;
  estado: "verde" | "rojo" | "amarillo";
  descripcion: string;
  tendencia: string;
  periodo: string;
  historico: KPIHistorico[];
}

export interface AIMessage {
  role: "user" | "assistant";
  content: string;
  type?: "filter" | "answer" | "export" | "columns";
}

export type GondolaColumnKey =
  | "gondola_id"
  | "proveedor"
  | "material"
  | "peso_tons"
  | "estado"
  | "origen"
  | "destino"
  | "fecha_recepcion_estimada";

export interface TableQueryResponse {
  type: "filter" | "answer" | "export" | "columns";
  message: string;
  data: GondolaRecord[] | null;
  columns?: GondolaColumnKey[];
}

export interface DashboardQueryResponse {
  message: string;
  highlighted_kpis: string[];
  filtered_kpis?: string[] | null;
}

// ─── AI Chart ────────────────────────────────────────────────────────────────

export interface ChartDataPoint {
  mes: string;
  mes_short: string;
  toneladas_prod: number | null;
  toneladas_obj: number;
  cumplimiento_pct: number | null;
  overcasting: number | null;
  scrap: number | null;
  eficiencia: number | null;
}

export interface ChartQueryResponse {
  message: string;
  highlighted_months: string[];
  focus_metric: string | null;
  month_range?: string[] | null;
}

// ─── AI Form ─────────────────────────────────────────────────────────────────

export interface FormData {
  solicitante: string;
  proveedor: string;
  material: string;
  peso_estimado: string;
  origen: string;
  destino: string;
  fecha_despacho: string;
  fecha_recepcion: string;
  numero_orden: string;
  observaciones: string;
}

export interface FormQueryResponse {
  type: "validation" | "prefill" | "answer";
  message: string;
  fields: Partial<FormData>;
  missing_fields: string[];
}

// ─── AI Document ─────────────────────────────────────────────────────────────

export interface DocumentRecord {
  id: string;
  titulo: string;
  tipo: string;
  fecha: string;
  emisor: string;
  receptor: string;
  content_text: string;
}

export interface DocumentQueryResponse {
  message: string;
}

// ─── AI Page Assistant ────────────────────────────────────────────────────────

export interface PageQueryResponse {
  message: string;
}
