import type {
  GondolaRecord,
  KPI,
  TableQueryResponse,
  DashboardQueryResponse,
  ChartDataPoint,
  ChartQueryResponse,
  FormData,
  FormQueryResponse,
  DocumentRecord,
  DocumentQueryResponse,
  PageQueryResponse,
} from "../types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function getGondolaData(): Promise<GondolaRecord[]> {
  const res = await fetch(`${API_URL}/api/gondolas`);
  if (!res.ok) throw new Error("Error al obtener datos de góndolas");
  return res.json();
}

export async function queryGondolas(
  query: string
): Promise<TableQueryResponse> {
  const res = await fetch(`${API_URL}/api/gondolas/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error("Error al procesar consulta");
  return res.json();
}

export async function getDashboardKPIs(): Promise<KPI[]> {
  const res = await fetch(`${API_URL}/api/kpis`);
  if (!res.ok) throw new Error("Error al obtener KPIs");
  return res.json();
}

export async function queryDashboard(
  query: string
): Promise<DashboardQueryResponse> {
  const res = await fetch(`${API_URL}/api/dashboard/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error("Error al procesar consulta de dashboard");
  return res.json();
}

// ─── Chart ────────────────────────────────────────────────────────────────────

export async function getChartData(): Promise<ChartDataPoint[]> {
  const res = await fetch(`${API_URL}/api/chart`);
  if (!res.ok) throw new Error("Error al obtener datos del gráfico");
  return res.json();
}

export async function queryChart(query: string): Promise<ChartQueryResponse> {
  const res = await fetch(`${API_URL}/api/chart/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error("Error al consultar el gráfico");
  return res.json();
}

// ─── Form ─────────────────────────────────────────────────────────────────────

export async function queryForm(
  query: string,
  formData: Partial<FormData>
): Promise<FormQueryResponse> {
  const res = await fetch(`${API_URL}/api/form/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, form_data: formData }),
  });
  if (!res.ok) throw new Error("Error al consultar el formulario");
  return res.json();
}

// ─── Document ─────────────────────────────────────────────────────────────────

export async function getDocuments(): Promise<DocumentRecord[]> {
  const res = await fetch(`${API_URL}/api/documents`);
  if (!res.ok) throw new Error("Error al obtener documentos");
  return res.json();
}

export async function queryDocument(
  query: string,
  documentId: string
): Promise<DocumentQueryResponse> {
  const res = await fetch(
    `${API_URL}/api/document/query?document_id=${encodeURIComponent(documentId)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    }
  );
  if (!res.ok) throw new Error("Error al consultar el documento");
  return res.json();
}

export async function analyzeDocument(file: File): Promise<FormQueryResponse> {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch(`${API_URL}/api/form/analyze-document`, {
    method: "POST",
    body,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Error desconocido" }));
    throw new Error(err.detail ?? "Error al analizar el documento");
  }
  return res.json();
}

// ─── Page Assistant ───────────────────────────────────────────────────────────

export async function queryPageSection(
  question: string,
  section: string,
  contextData: Record<string, unknown>
): Promise<PageQueryResponse> {
  const res = await fetch(`${API_URL}/api/page/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, section, context_data: contextData }),
  });
  if (!res.ok) throw new Error("Error al consultar la sección");
  return res.json();
}
