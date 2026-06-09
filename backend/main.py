from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

from data import GONDOLA_DATA, DASHBOARD_KPIS, CHART_DATA, DOCUMENTS
from ai_service import (
    process_table_query,
    process_dashboard_query,
    process_chart_query,
    process_form_query,
    process_document_query,
    process_page_query,
    DEMO_MODE,
    USE_AZURE,
    USE_OPENAI,
    MODEL,
)

app = FastAPI(title="Ternium IA — Componentes Inteligentes", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:3002",
        "http://localhost:3003",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


class QueryRequest(BaseModel):
    query: str


class FormQueryRequest(BaseModel):
    query: str
    form_data: dict = {}


class PageQueryRequest(BaseModel):
    question: str
    section: str
    context_data: dict = {}


# ─── Endpoints ───────────────────────────────────────────────────────────────

@app.get("/")
def root():
    mode = "azure_foundry" if USE_AZURE else ("openai" if USE_OPENAI else "demo")
    return {"status": "ok", "mode": mode, "model": MODEL}


@app.get("/api/gondolas")
def get_gondolas():
    return GONDOLA_DATA


@app.post("/api/gondolas/query")
def query_gondolas(req: QueryRequest):
    try:
        result = process_table_query(req.query)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/kpis")
def get_kpis():
    return DASHBOARD_KPIS


@app.post("/api/dashboard/query")
def query_dashboard(req: QueryRequest):
    try:
        result = process_dashboard_query(req.query)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Chart endpoints ──────────────────────────────────────────────────────────

@app.get("/api/chart")
def get_chart():
    return CHART_DATA


@app.post("/api/chart/query")
def query_chart(req: QueryRequest):
    try:
        return process_chart_query(req.query)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Form endpoint ────────────────────────────────────────────────────────────

@app.post("/api/form/query")
def query_form(req: FormQueryRequest):
    try:
        return process_form_query(req.query, req.form_data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Document endpoints ───────────────────────────────────────────────────────

@app.get("/api/documents")
def get_documents():
    return DOCUMENTS


@app.post("/api/document/query")
def query_document(req: QueryRequest, document_id: str):
    try:
        return process_document_query(req.query, document_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Page Assistant ───────────────────────────────────────────────────────────

@app.post("/api/page/query")
def query_page(req: PageQueryRequest):
    try:
        return process_page_query(req.question, req.section, req.context_data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Document Intelligence — analizar archivo adjunto ────────────────────────

import random

DEMO_EXTRACTED_DOCS = [
    {
        "proveedor": "AHMSA",
        "material": "Planchón de Acero",
        "peso_estimado": "85.5",
        "origen": "Monclova",
        "destino": "Pesquería",
        "numero_orden": "OC-2026-4821",
        "fecha_despacho": "2026-06-15",
        "observaciones": "Requiere precintado especial. Extraído de remito adjunto.",
    },
    {
        "proveedor": "ArcelorMittal México",
        "material": "Rollo Laminado en Caliente",
        "peso_estimado": "42.0",
        "origen": "Lázaro Cárdenas",
        "destino": "Vallejo",
        "numero_orden": "OC-2026-3317",
        "fecha_despacho": "2026-06-20",
        "observaciones": "Carga consolidada. Extraído de orden de compra adjunta.",
    },
    {
        "proveedor": "Gerdau Corsa",
        "material": "Rollo Laminado en Frío",
        "peso_estimado": "61.2",
        "origen": "Tlalnepantla",
        "destino": "Acitlán",
        "numero_orden": "OC-2026-5503",
        "fecha_despacho": "2026-07-01",
        "observaciones": "Temperatura controlada. Extraído de guía de transporte adjunta.",
    },
]

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/tiff",
}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

@app.post("/api/form/analyze-document")
async def analyze_document(file: UploadFile = File(...)):
    """
    Simula Azure Document Intelligence para extraer campos del formulario.
    En producción, reemplazar el bloque DEMO con la llamada real al SDK de Document Intelligence.
    """
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=415,
            detail=f"Tipo de archivo no soportado: {file.content_type}. Adjuntá un PDF o imagen.",
        )

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="El archivo supera el límite de 10 MB.")

    # ── DEMO: simula extracción ─────────────────────────────────────────────
    # En producción reemplazar por:
    #   from azure.ai.documentintelligence import DocumentIntelligenceClient
    #   client = DocumentIntelligenceClient(endpoint, credential)
    #   poller = client.begin_analyze_document("prebuilt-invoice", content)
    #   result = poller.result()
    #   fields = { ... mapear result.documents[0].fields ... }
    extracted = random.choice(DEMO_EXTRACTED_DOCS)
    doc_type = "Remito" if "remito" in (file.filename or "").lower() else \
               "Orden de compra" if "orden" in (file.filename or "").lower() else \
               "Documento"
    # ── fin DEMO ────────────────────────────────────────────────────────────

    return {
        "type": "prefill",
        "message": (
            f"✦ **Document Intelligence** procesó el archivo **{file.filename}** "
            f"como *{doc_type}*.\n\n"
            f"Se extrajeron {len(extracted)} campos. Revisá los valores resaltados y completá "
            f"los que faltan antes de enviar."
        ),
        "fields": extracted,
    }
