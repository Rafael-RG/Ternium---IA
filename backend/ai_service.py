import os
import re
import json
from datetime import date, timedelta
from data import GONDOLA_DATA, DASHBOARD_KPIS, CHART_DATA, DOCUMENTS

# ─── Client initialization: Azure AI Foundry > OpenAI > Demo Mode ────────────

AZURE_ENDPOINT     = os.getenv("AZURE_OPENAI_ENDPOINT", "").rstrip("/")
AZURE_API_KEY      = os.getenv("AZURE_OPENAI_API_KEY", "")
AZURE_DEPLOYMENT   = os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o-mini")
AZURE_API_VERSION  = os.getenv("AZURE_OPENAI_API_VERSION", "2025-04-01-preview")

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL   = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

USE_AZURE = bool(AZURE_ENDPOINT and AZURE_API_KEY)
USE_OPENAI = (not USE_AZURE) and OPENAI_API_KEY.startswith("sk-")
DEMO_MODE = not (USE_AZURE or USE_OPENAI)

# Deployment/model name used in chat.completions.create(model=...)
MODEL = AZURE_DEPLOYMENT if USE_AZURE else OPENAI_MODEL

if USE_AZURE:
    from openai import AzureOpenAI
    _client = AzureOpenAI(
        azure_endpoint=AZURE_ENDPOINT,
        api_key=AZURE_API_KEY,
        api_version=AZURE_API_VERSION,
    )
elif USE_OPENAI:
    from openai import OpenAI
    _client = OpenAI(api_key=OPENAI_API_KEY)


# ─── Helpers ────────────────────────────────────────────────────────────────

def _apply_conditions(data: list, conditions: list) -> list:
    result = list(data)
    for cond in conditions:
        field = cond.get("field", "")
        op = cond.get("operator", "")
        value = cond.get("value")
        filtered = []
        for record in result:
            rv = record.get(field)
            try:
                if op == "eq":
                    match = str(rv).lower() == str(value).lower() if isinstance(rv, str) else rv == value
                elif op == "neq":
                    match = rv != value
                elif op == "gt":
                    match = rv is not None and float(rv) > float(value)
                elif op == "gte":
                    match = rv is not None and float(rv) >= float(value)
                elif op == "lt":
                    match = rv is not None and float(rv) < float(value)
                elif op == "lte":
                    match = rv is not None and float(rv) <= float(value)
                elif op == "contains":
                    match = str(value).lower() in str(rv).lower()
                elif op == "is_null":
                    match = rv is None
                elif op == "is_not_null":
                    match = rv is not None
                elif op == "date_gte":
                    match = rv is not None and rv >= value
                elif op == "date_lte":
                    match = rv is not None and rv <= value
                else:
                    match = True
            except (ValueError, TypeError):
                match = True
            if match:
                filtered.append(record)
        result = filtered
    return result


# ─── Demo Mode (sin API key) ─────────────────────────────────────────────────

def _demo_table_query(query: str) -> dict:
    q = query.lower()

    # Column control
    ALL_COLUMNS = ["gondola_id", "proveedor", "material", "peso_tons", "estado", "origen", "destino", "fecha_recepcion_estimada"]
    COLUMN_ALIASES = {
        "góndola": "gondola_id", "gondola": "gondola_id",
        "proveedor": "proveedor",
        "material": "material",
        "peso": "peso_tons", "tonelada": "peso_tons", "ton": "peso_tons",
        "estado": "estado",
        "origen": "origen",
        "destino": "destino",
        "recepción": "fecha_recepcion_estimada", "recepcion": "fecha_recepcion_estimada", "fecha": "fecha_recepcion_estimada",
    }

    if any(w in q for w in ["columna", "mostrar solo", "solo muestra", "solo mostrar", "ocultar", "show column"]):
        if any(w in q for w in ["todas", "todo", "todas las", "restaurar", "original"]):
            return {
                "type": "columns",
                "message": "✅ Mostrando todas las columnas de la tabla.",
                "columns": ALL_COLUMNS,
                "data": None,
            }
        cols = []
        for alias, key in COLUMN_ALIASES.items():
            if alias in q and key not in cols:
                cols.append(key)
        # Always include gondola_id as anchor
        if cols and "gondola_id" not in cols:
            cols.insert(0, "gondola_id")
        if not cols:
            cols = ALL_COLUMNS
        col_labels = {"gondola_id": "Góndola", "proveedor": "Proveedor", "material": "Material",
                      "peso_tons": "Peso", "estado": "Estado", "origen": "Origen",
                      "destino": "Destino", "fecha_recepcion_estimada": "Recep. Estimada"}
        shown = ", ".join(col_labels.get(c, c) for c in cols)
        return {
            "type": "columns",
            "message": f"Mostrando solo las columnas: **{shown}**. Podés pedirme que muestre más columnas o todas cuando quieras.",
            "columns": cols,
            "data": None,
        }

        filtered = [r for r in GONDOLA_DATA if r["estado"] == "En Tránsito"]
        return {
            "type": "filter",
            "message": f"Encontré **{len(filtered)} góndolas en tránsito** actualmente. "
                       f"El peso total en tránsito es de {sum(r['peso_tons'] for r in filtered):.1f} toneladas.",
            "data": filtered,
        }

    if "80" in q and any(w in q for w in ["tonelada", "ton", "peso", "más", "mas"]):
        filtered = [r for r in GONDOLA_DATA if r["peso_tons"] > 80]
        return {
            "type": "filter",
            "message": f"Se encontraron **{len(filtered)} góndolas con más de 80 toneladas**. "
                       f"La más pesada es {max(filtered, key=lambda r: r['peso_tons'])['gondola_id']} "
                       f"con {max(r['peso_tons'] for r in filtered):.1f} toneladas.",
            "data": filtered,
        }

    if any(w in q for w in ["export", "excel", "descarg"]):
        return {
            "type": "export",
            "message": "✅ Se prepararon los datos para exportar. Descargando archivo...",
            "data": GONDOLA_DATA,
        }

    if "proveedor" in q and any(w in q for w in ["mayor", "más", "frecuente", "volumen"]):
        from collections import Counter
        counts = Counter(r["proveedor"] for r in GONDOLA_DATA)
        top = counts.most_common(1)[0]
        return {
            "type": "answer",
            "message": f"**{top[0]}** es el proveedor con mayor presencia, con **{top[1]} góndolas** en el período actual. "
                       f"Le sigue AHMSA con {counts.get('AHMSA', 0)} góndolas.",
            "data": None,
        }

    if any(w in q for w in ["pendiente"]):
        filtered = [r for r in GONDOLA_DATA if r["estado"] == "Pendiente"]
        return {
            "type": "filter",
            "message": f"Hay **{len(filtered)} góndolas pendientes** de despacho.",
            "data": filtered,
        }

    if any(w in q for w in ["recibida", "recibido", "esta semana", "semana"]):
        filtered = [r for r in GONDOLA_DATA if r["estado"] == "Recibida"]
        return {
            "type": "filter",
            "message": f"Se encontraron **{len(filtered)} góndolas recibidas** en el período.",
            "data": filtered,
        }

    total = len(GONDOLA_DATA)
    en_transito = sum(1 for r in GONDOLA_DATA if r["estado"] == "En Tránsito")
    recibidas = sum(1 for r in GONDOLA_DATA if r["estado"] == "Recibida")
    pendientes = sum(1 for r in GONDOLA_DATA if r["estado"] == "Pendiente")
    return {
        "type": "answer",
        "message": f"La tabla contiene **{total} góndolas** en total: "
                   f"{en_transito} en tránsito, {recibidas} recibidas y {pendientes} pendientes. "
                   f"¿Querés filtrar por algún estado o criterio específico?",
        "data": None,
    }


def _demo_dashboard_query(query: str) -> dict:
    q = query.lower()

    # Check filter intent first
    filter_result = _demo_dashboard_filter(q)
    if filter_result:
        return filter_result

    if any(w in q for w in ["explicame", "explicá", "explica", "dashboard", "resumen", "todo"]):
        return {
            "message": (
                "📊 **Resumen del Dashboard — Mayo 2026**\n\n"
                "El cumplimiento de **Toneladas** y **Piezas** se mantiene dentro del objetivo. "
                "Sin embargo, existen dos indicadores en rojo que requieren atención:\n\n"
                "🔴 **Overcasting (3.2% vs objetivo ≤2%)**: La desviación viene creciendo desde S1 (2.1%) "
                "hasta un pico en S3 (3.5%), con leve mejora en S4. Es el desvío más crítico del período.\n\n"
                "🔴 **Scrap (1.1% vs objetivo ≤1%)**: Supera el objetivo por 0.1 p.p., con comportamiento estable.\n\n"
                "⚠️ **Asignación a Orden (97.5% vs objetivo ≥98%)** y **Eficiencia de Programa (96.8% vs 97%)** "
                "están cerca del objetivo pero aún por debajo."
            ),
            "highlighted_kpis": ["overcasting", "scrap", "asignacion_orden", "eficiencia_programa"],
        }

    if "overcasting" in q:
        return {
            "message": (
                "🔴 **Overcasting — Análisis de Desvío**\n\n"
                "El indicador se encuentra en **3.2%** contra un objetivo de ≤2.0%, lo que representa "
                "una desviación de +1.2 puntos porcentuales.\n\n"
                "**Evolución semanal**: S1: 2.1% → S2: 2.8% → S3: 3.5% (pico) → S4: 3.2%\n\n"
                "El deterioro comenzó en S2 y alcanzó su punto máximo en S3. "
                "La leve mejora en S4 sugiere que las acciones correctivas están teniendo efecto, "
                "pero aún no es suficiente para alcanzar el objetivo."
            ),
            "highlighted_kpis": ["overcasting"],
        }

    if any(w in q for w in ["scrap", "desperdicio", "descarte"]):
        return {
            "message": (
                "🔴 **Scrap — Análisis**\n\n"
                "El scrap se encuentra en **1.1%** contra un objetivo de ≤1.0%. "
                "Si bien la desviación es pequeña (0.1 p.p.), el comportamiento es estable "
                "sin señales de mejora. Se recomienda revisar las causas raíz en el proceso de laminación."
            ),
            "highlighted_kpis": ["scrap"],
        }

    if any(w in q for w in ["desvío", "desvio", "problema", "crítico", "critico", "atención"]):
        return {
            "message": (
                "⚠️ **KPIs con desvío que requieren atención:**\n\n"
                "1. 🔴 **Overcasting** (+1.2 p.p. sobre objetivo) — Prioridad ALTA\n"
                "2. 🔴 **Scrap** (+0.1 p.p. sobre objetivo) — Prioridad MEDIA\n"
                "3. ⚠️ **Asignación a Orden** (-0.5 p.p. bajo objetivo) — En seguimiento\n"
                "4. ⚠️ **Eficiencia de Programa** (-0.2 p.p. bajo objetivo) — En seguimiento\n\n"
                "El Overcasting es el principal foco de acción para este período."
            ),
            "highlighted_kpis": ["overcasting", "scrap", "asignacion_orden", "eficiencia_programa"],
        }

    return {
        "message": (
            "Puedo explicarte cualquier indicador del dashboard. "
            "Intentá preguntar: '¿Por qué el Overcasting está en rojo?' o 'Explicame este dashboard'."
        ),
        "highlighted_kpis": [],
        "filtered_kpis": None,
    }


def _demo_dashboard_filter(q: str) -> dict | None:
    """Returns a filter response if the query is about showing specific KPIs, else None."""
    ALL_IDS = ["toneladas", "overcasting", "scrap", "asignacion_orden", "cumplimiento_piezas", "eficiencia_programa"]

    if any(w in q for w in ["solo", "solamente", "únicamente", "unicamente", "filtrar", "mostrar solo", "ver solo", "mostrame solo"]):
        if any(w in q for w in ["rojo", "roja", "desvío", "desvio", "fuera", "mal", "problema", "crítico", "critico"]):
            ids = ["overcasting", "scrap"]
            return {
                "message": "Mostrando solo los **KPIs con desvío** (en rojo). Hay 2 indicadores fuera de objetivo: Overcasting y Scrap.",
                "highlighted_kpis": ids,
                "filtered_kpis": ids,
            }
        if any(w in q for w in ["verde", "objetivo", "bien", "cumpliendo", "cumple"]):
            ids = ["toneladas", "cumplimiento_piezas"]
            return {
                "message": "Mostrando solo los **KPIs en objetivo** (en verde). Toneladas y Cumplimiento de Piezas están dentro del objetivo.",
                "highlighted_kpis": ids,
                "filtered_kpis": ids,
            }
        if any(w in q for w in ["overcasting"]):
            return {
                "message": "Mostrando solo el KPI de **Overcasting**.",
                "highlighted_kpis": ["overcasting"],
                "filtered_kpis": ["overcasting"],
            }
        if any(w in q for w in ["scrap", "desperdicio"]):
            return {
                "message": "Mostrando solo el KPI de **Scrap**.",
                "highlighted_kpis": ["scrap"],
                "filtered_kpis": ["scrap"],
            }
        if any(w in q for w in ["calidad", "process", "proceso"]):
            ids = ["overcasting", "scrap"]
            return {
                "message": "Mostrando los **KPIs de calidad**: Overcasting y Scrap.",
                "highlighted_kpis": ids,
                "filtered_kpis": ids,
            }
        if any(w in q for w in ["producción", "produccion", "tonelada", "volumen"]):
            ids = ["toneladas", "eficiencia_programa"]
            return {
                "message": "Mostrando los **KPIs de producción**: Toneladas y Eficiencia de Programa.",
                "highlighted_kpis": ids,
                "filtered_kpis": ids,
            }

    if any(w in q for w in ["todos", "todas", "todo", "restaurar", "ver todos", "mostrar todos"]):
        return {
            "message": "✅ Mostrando **todos los KPIs** del dashboard.",
            "highlighted_kpis": [],
            "filtered_kpis": None,
        }

    return None


# ─── OpenAI Mode ─────────────────────────────────────────────────────────────

TABLE_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "filter_records",
            "description": "Filtra los registros de la tabla según criterios. Usalo cuando el usuario quiere ver un subconjunto o contar registros.",
            "parameters": {
                "type": "object",
                "properties": {
                    "conditions": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "field": {"type": "string"},
                                "operator": {"type": "string", "enum": ["eq", "neq", "gt", "gte", "lt", "lte", "contains", "is_null", "is_not_null", "date_gte", "date_lte"]},
                                "value": {},
                            },
                            "required": ["field", "operator"],
                        },
                    },
                    "message": {"type": "string", "description": "Mensaje en español para mostrar al usuario"},
                },
                "required": ["conditions", "message"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "answer_question",
            "description": "Responde una pregunta sobre los datos sin cambiar la tabla (para resúmenes, análisis, comparaciones).",
            "parameters": {
                "type": "object",
                "properties": {
                    "message": {"type": "string"},
                },
                "required": ["message"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "export_records",
            "description": "Prepara registros para exportar a Excel/CSV, opcionalmente con filtros.",
            "parameters": {
                "type": "object",
                "properties": {
                    "conditions": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "field": {"type": "string"},
                                "operator": {"type": "string", "enum": ["eq", "neq", "gt", "gte", "lt", "lte", "contains", "is_null", "is_not_null", "date_gte", "date_lte"]},
                                "value": {},
                            },
                            "required": ["field", "operator"],
                        },
                    },
                    "message": {"type": "string"},
                },
                "required": ["message"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "show_columns",
            "description": "Muestra u oculta columnas de la tabla. Usalo cuando el usuario pida ver solo ciertas columnas, ocultar columnas, o mostrar columnas específicas.",
            "parameters": {
                "type": "object",
                "properties": {
                    "columns": {
                        "type": "array",
                        "items": {"type": "string", "enum": ["gondola_id", "proveedor", "material", "peso_tons", "estado", "origen", "destino", "fecha_recepcion_estimada"]},
                        "description": "Lista de columnas a mostrar. Si el usuario pide 'todas', devuelve todas las columnas.",
                    },
                    "message": {"type": "string", "description": "Mensaje en español explicando el cambio de columnas"},
                },
                "required": ["columns", "message"],
            },
        },
    },
]

DASHBOARD_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "explain_dashboard",
            "description": "Genera una explicación o análisis del dashboard basado en los KPIs.",
            "parameters": {
                "type": "object",
                "properties": {
                    "message": {"type": "string", "description": "Explicación detallada en español"},
                    "highlighted_kpis": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "IDs de KPIs a resaltar (toneladas, overcasting, scrap, asignacion_orden, cumplimiento_piezas, eficiencia_programa)",
                    },
                    "filtered_kpis": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "Si el usuario pide ver SOLO ciertos KPIs, listá aquí sus IDs. Si debe mostrar todos, devolvé lista vacía. IDs: toneladas, overcasting, scrap, asignacion_orden, cumplimiento_piezas, eficiencia_programa",
                    },
                },
                "required": ["message", "highlighted_kpis"],
            },
        },
    },
]


def _build_table_system_prompt() -> str:
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    en_transito = [r for r in GONDOLA_DATA if r["estado"] == "En Tránsito"]
    recibidas = [r for r in GONDOLA_DATA if r["estado"] == "Recibida"]
    pendientes = [r for r in GONDOLA_DATA if r["estado"] == "Pendiente"]
    from collections import Counter
    proveedores = Counter(r["proveedor"] for r in GONDOLA_DATA)

    return f"""Eres un asistente de IA integrado en la tabla "Registro de Góndolas" de Ternium — Planta Pesquería.
Responde siempre en español, de forma concisa y profesional. Usa markdown para dar formato a las respuestas.

=== ESQUEMA DE DATOS ===
Campos: gondola_id, proveedor, material (Planchón de Acero | Rollo Laminado en Caliente | Rollo Laminado en Frío),
peso_tons (número decimal), estado (En Tránsito | Recibida | Pendiente),
origen, destino, fecha_despacho (YYYY-MM-DD|null), fecha_recepcion_estimada, fecha_recepcion_real (null=no recibida)

=== COLUMNAS DISPONIBLES PARA show_columns ===
gondola_id | proveedor | material | peso_tons | estado | origen | destino | fecha_recepcion_estimada
Siempre incluí gondola_id cuando mostrés columnas parciales. Si el usuario pide "todas", devolvé las 8 columnas.

=== RESUMEN DE DATOS ACTUALES ===
Total registros: {len(GONDOLA_DATA)}
- En Tránsito: {len(en_transito)} góndolas | Peso total: {sum(r['peso_tons'] for r in en_transito):.1f} t
- Recibidas: {len(recibidas)} góndolas
- Pendientes: {len(pendientes)} góndolas

Peso promedio: {sum(r['peso_tons'] for r in GONDOLA_DATA)/len(GONDOLA_DATA):.1f} t
Peso máximo: {max(r['peso_tons'] for r in GONDOLA_DATA):.1f} t
Peso mínimo: {min(r['peso_tons'] for r in GONDOLA_DATA):.1f} t

Proveedores: {dict(proveedores)}
Hoy: {today} | Semana actual desde: {week_start}
"""


def _build_dashboard_system_prompt() -> str:
    kpi_lines = []
    for k in DASHBOARD_KPIS:
        hist = " → ".join(f"{h['semana']}: {h['valor']}%" for h in k["historico"])
        kpi_lines.append(
            f"- {k['nombre']} [{k['id']}]: {k['valor_actual']}% (Obj: {k['objetivo']}%) → {k['estado'].upper()}\n  Tendencia: {k['tendencia']} | {hist}"
        )

    return """Eres un asistente de IA integrado en el Dashboard Operacional de Ternium — Planta Pesquería.
Genera explicaciones ejecutivas, identifica desvíos y proporciona insights accionables.
Responde en español con markdown. Sé conciso y directo.

=== KPIs ACTUALES (Mayo 2026) ===
""" + "\n".join(kpi_lines)


# ─── Public API ──────────────────────────────────────────────────────────────

def process_table_query(query: str) -> dict:
    if DEMO_MODE:
        return _demo_table_query(query)

    response = _client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": _build_table_system_prompt()},
            {"role": "user", "content": query},
        ],
        tools=TABLE_TOOLS,
        tool_choice="required",
    )

    tool_call = response.choices[0].message.tool_calls[0]
    func_name = tool_call.function.name
    args = json.loads(tool_call.function.arguments)

    if func_name == "filter_records":
        filtered = _apply_conditions(GONDOLA_DATA, args.get("conditions", []))
        return {"type": "filter", "message": args["message"], "data": filtered}
    elif func_name == "export_records":
        filtered = _apply_conditions(GONDOLA_DATA, args.get("conditions", []))
        return {"type": "export", "message": args["message"], "data": filtered}
    elif func_name == "show_columns":
        return {"type": "columns", "message": args["message"], "columns": args["columns"], "data": None}
    else:
        return {"type": "answer", "message": args["message"], "data": None}


def process_dashboard_query(query: str) -> dict:
    if DEMO_MODE:
        return _demo_dashboard_query(query)

    response = _client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": _build_dashboard_system_prompt()},
            {"role": "user", "content": query},
        ],
        tools=DASHBOARD_TOOLS,
        tool_choice="required",
    )

    tool_call = response.choices[0].message.tool_calls[0]
    args = json.loads(tool_call.function.arguments)
    return {
        "message": args["message"],
        "highlighted_kpis": args.get("highlighted_kpis", []),
        "filtered_kpis": args.get("filtered_kpis") or None,
    }


# ─── AI Chart ────────────────────────────────────────────────────────────────

def _demo_chart_query(query: str) -> dict:
    q = query.lower()

    if any(w in q for w in ["tendencia", "trend", "evolución", "evolucion", "comportamiento", "general"]):
        return {
            "message": (
                "📈 **Tendencia de Producción — Ene a May 2026**\n\n"
                "La producción muestra una recuperación tras la caída de **abril (93.3%)**. "
                "Marzo fue el mejor mes, superando el objetivo con **100.1%**.\n\n"
                "⚠️ El punto más preocupante es el **Overcasting**, que empeoró mes a mes: "
                "1.8% en enero → 3.2% en mayo (+1.4 p.p.). Esta tendencia es independiente "
                "del volumen y sugiere una causa raíz en el proceso de laminación.\n\n"
                "El **Scrap** tuvo su pico en abril (1.4%) y mejoró a 1.1% en mayo, "
                "aunque aún por encima del objetivo de ≤1.0%."
            ),
            "highlighted_months": ["Ene", "Feb", "Mar", "Abr", "May"],
            "focus_metric": "toneladas",
        }

    if any(w in q for w in ["anomalía", "anomalia", "abril", "caída", "caida", "baja", "mínimo", "minimo"]):
        return {
            "message": (
                "⚠️ **Anomalía Detectada — Abril 2026**\n\n"
                "Abril registró el valor más bajo del período: **91,400 t producidas (93.3% del objetivo)**, "
                "una caída de 6.8 p.p. respecto a marzo.\n\n"
                "**Causa**: parada de mantenimiento preventivo en trenes de laminación 3 y 4. "
                "Si bien el volumen cayó, el mayor downtime también coincidió con el pico de **Scrap (1.4%)** "
                "por condiciones de arranque de campaña.\n\n"
                "La recuperación en mayo fue sólida, alcanzando **98,900 t (99.9% del objetivo)**."
            ),
            "highlighted_months": ["Abr"],
            "focus_metric": "toneladas",
        }

    if "overcasting" in q:
        return {
            "message": (
                "🔴 **Tendencia Overcasting — Ene a May 2026**\n\n"
                "El Overcasting muestra una tendencia de **deterioro continuo**:\n"
                "Ene: 1.8% → Feb: 2.1% → Mar: 1.9% → Abr: 2.8% → May: 3.2%\n\n"
                "El indicador superó el objetivo de ≤2.0% a partir de febrero y no ha regresado. "
                "El pico en abril coincide con la parada de mantenimiento, pero el deterioro "
                "continuó en mayo incluso con producción normalizada.\n\n"
                "Según el informe de calidad, la causa raíz es la temperatura variable en los trenes 3 y 4."
            ),
            "highlighted_months": [],
            "focus_metric": "overcasting",
        }

    if any(w in q for w in ["scrap", "desperdicio", "descarte"]):
        return {
            "message": (
                "📊 **Tendencia Scrap — Ene a May 2026**\n\n"
                "El Scrap tuvo un pico en **abril (1.4%)** por condiciones de arranque "
                "tras la parada de mantenimiento. En mayo mejoró a **1.1%**, aunque "
                "aún por encima del objetivo de ≤1.0%.\n\n"
                "El mejor mes fue **marzo con 0.8%**, el único período dentro del objetivo. "
                "La correlación con eventos de mantenimiento sugiere que las acciones "
                "correctivas planificadas para junio deberían ayudar a normalizarlo."
            ),
            "highlighted_months": ["Abr"],
            "focus_metric": "scrap",
        }

    if any(w in q for w in ["comparar", "vs", "versus", "anterior", "período", "periodo"]):
        return {
            "message": (
                "📊 **Comparación Abril vs Mayo 2026**\n\n"
                "| Indicador      | Abril   | Mayo    | Δ       |\n"
                "| -------------- | ------- | ------- | ------- |\n"
                "| Toneladas      | 93.3%   | 99.9%   | +6.6 pp |\n"
                "| Overcasting    | 2.8%    | 3.2%    | +0.4 pp |\n"
                "| Scrap          | 1.4%    | 1.1%    | -0.3 pp |\n"
                "| Eficiencia     | 92.1%   | 96.8%   | +4.7 pp |\n\n"
                "La recuperación de volumen en mayo fue notable. Sin embargo, "
                "el Overcasting empeoró, lo que indica que son causas raíz distintas "
                "y el problema de calidad requiere atención separada."
            ),
            "highlighted_months": ["Abr", "May"],
            "focus_metric": "toneladas",
        }

    # Month zoom / range filter
    MONTH_ALIASES = {
        "enero": "Ene", "ene": "Ene",
        "febrero": "Feb", "feb": "Feb",
        "marzo": "Mar", "mar": "Mar",
        "abril": "Abr", "abr": "Abr",
        "mayo": "May", "may": "May",
        "junio": "Jun", "jun": "Jun",
    }
    if any(w in q for w in ["solo", "solamente", "únicamente", "unicamente", "mostrar solo", "ver solo", "mostrame solo", "zoom", "focalizar", "focalizá", "focalizame", "últimos", "ultimos"]):
        if any(w in q for w in ["últimos 2", "ultimos 2", "últimos dos", "ultimos dos", "2 meses", "dos meses"]):
            return {"message": "Mostrando los **últimos 2 meses**: Abril y Mayo.", "highlighted_months": ["Abr", "May"], "focus_metric": "toneladas", "month_range": ["Abr", "May"]}
        if any(w in q for w in ["últimos 3", "ultimos 3", "últimos tres", "ultimos tres", "3 meses", "tres meses"]):
            return {"message": "Mostrando los **últimos 3 meses**: Marzo, Abril y Mayo.", "highlighted_months": ["Mar", "Abr", "May"], "focus_metric": "toneladas", "month_range": ["Mar", "Abr", "May"]}
        if any(w in q for w in ["últimos 4", "ultimos 4", "4 meses"]):
            return {"message": "Mostrando los **últimos 4 meses**: Feb, Mar, Abr, May.", "highlighted_months": [], "focus_metric": None, "month_range": ["Feb", "Mar", "Abr", "May"]}
        # Specific month mentions
        found = [short for alias, short in MONTH_ALIASES.items() if alias in q]
        found = list(dict.fromkeys(found))  # dedupe preserving order
        if found:
            label = " y ".join(found)
            return {"message": f"Mostrando solo: **{label}**.", "highlighted_months": found, "focus_metric": None, "month_range": found}
    if any(w in q for w in ["todos", "todo el período", "todo el periodo", "período completo", "periodo completo", "restaurar", "ver todo"]):
        return {"message": "✅ Mostrando el **período completo**: Ene–Jun 2026.", "highlighted_months": [], "focus_metric": None, "month_range": None}

    # default
    total_prod = sum(d["toneladas_prod"] for d in CHART_DATA if d["toneladas_prod"])
    avg_cumpl = sum(d["cumplimiento_pct"] for d in CHART_DATA if d["cumplimiento_pct"]) / 5
    return {
        "message": (
            f"El gráfico muestra la producción de **Ene a May 2026**. "
            f"Producción acumulada: **{total_prod:,} t** con cumplimiento promedio de **{avg_cumpl:.1f}%**.\n\n"
            "Podés preguntar sobre tendencias, anomalías, un mes específico, o comparar períodos."
        ),
        "highlighted_months": [],
        "focus_metric": None,
    }


def _build_chart_system_prompt() -> str:
    rows = "\n".join(
        f"- {d['mes_short']}: {d['toneladas_prod']} t ({d['cumplimiento_pct']}%) | OC: {d['overcasting']}% | Scrap: {d['scrap']}%"
        for d in CHART_DATA if d["toneladas_prod"] is not None
    )
    return (
        "Eres un asistente de IA integrado en el AI Chart de producción de Ternium — Planta Pesquería.\n"
        "Analiza tendencias, detecta anomalías y compara períodos. Responde en español con markdown.\n\n"
        "=== DATOS (Ene–May 2026) ===\n"
        "Formato: Mes: toneladas (cumplimiento%) | Overcasting | Scrap\n"
        + rows
    )


CHART_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "analyze_chart",
            "description": "Analiza el gráfico y responde la consulta del usuario sobre tendencias, anomalías o comparaciones.",
            "parameters": {
                "type": "object",
                "properties": {
                    "message": {"type": "string"},
                    "highlighted_months": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "Meses a resaltar en el gráfico: Ene, Feb, Mar, Abr, May, Jun",
                    },
                    "focus_metric": {
                        "type": "string",
                        "description": "Métrica a destacar: toneladas | overcasting | scrap | eficiencia | null",
                    },
                    "month_range": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "Si el usuario pide ver SOLO ciertos meses, listá sus mes_short aquí (Ene, Feb, Mar, Abr, May, Jun). Si debe mostrar todos, devolvé lista vacía.",
                    },
                },
                "required": ["message", "highlighted_months"],
            },
        },
    }
]


def process_chart_query(query: str) -> dict:
    if DEMO_MODE:
        return _demo_chart_query(query)

    response = _client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": _build_chart_system_prompt()},
            {"role": "user", "content": query},
        ],
        tools=CHART_TOOLS,
        tool_choice="required",
    )
    tool_call = response.choices[0].message.tool_calls[0]
    args = json.loads(tool_call.function.arguments)
    return {
        "message": args["message"],
        "highlighted_months": args.get("highlighted_months", []),
        "focus_metric": args.get("focus_metric"),
        "month_range": args.get("month_range") or None,
    }


# ─── AI Form ─────────────────────────────────────────────────────────────────

REQUIRED_FORM_FIELDS = {
    "solicitante": "Solicitante",
    "proveedor": "Proveedor",
    "material": "Material",
    "peso_estimado": "Peso Estimado",
    "origen": "Origen",
    "destino": "Destino",
    "fecha_despacho": "Fecha de Despacho",
}


def _demo_form_query(query: str, form_data: dict) -> dict:
    q = query.lower()
    missing = [k for k in REQUIRED_FORM_FIELDS if not form_data.get(k)]

    if any(w in q for w in ["falta", "completo", "revisar", "validar", "obligatorio", "revisar", "checkar"]):
        if not missing:
            return {
                "type": "validation",
                "message": "✅ El formulario está completo. Todos los campos obligatorios tienen información. Podés enviarlo.",
                "fields": {},
                "missing_fields": [],
            }
        missing_names = [REQUIRED_FORM_FIELDS[f] for f in missing]
        return {
            "type": "validation",
            "message": f"⚠️ Faltan **{len(missing)} campos obligatorios**: {', '.join(missing_names)}. Completá esos campos antes de enviar.",
            "fields": {},
            "missing_fields": missing,
        }

    # Try to pre-fill fields from natural language description
    prefill: dict = {}

    material_map = {
        "planchón": "Planchón de Acero", "planchon": "Planchón de Acero",
        "laminado en caliente": "Rollo Laminado en Caliente", "hrc": "Rollo Laminado en Caliente",
        "laminado en frío": "Rollo Laminado en Frío", "laminado en frio": "Rollo Laminado en Frío", "hrf": "Rollo Laminado en Frío",
    }
    for key, val in material_map.items():
        if key in q:
            prefill["material"] = val
            break

    weight_match = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:ton|t\b)", q)
    if weight_match:
        prefill["peso_estimado"] = weight_match.group(1).replace(",", ".")

    proveedor_map = {
        "ternium siderúrgica": "Ternium Siderúrgica", "ternium siderurgica": "Ternium Siderúrgica",
        "ahmsa": "AHMSA",
        "arcelormittal": "ArcelorMittal México",
        "gerdau": "Gerdau Corsa",
    }
    for key, val in proveedor_map.items():
        if key in q:
            prefill["proveedor"] = val
            break

    origin_map = {
        "monterrey": "Monterrey", "veracruz": "Veracruz", "monclova": "Monclova",
        "puebla": "Puebla", "lázaro cárdenas": "Lázaro Cárdenas",
        "lazaro cardenas": "Lázaro Cárdenas", "tlalnepantla": "Tlalnepantla",
    }
    for key, val in origin_map.items():
        if key in q:
            prefill["origen"] = val
            break

    dest_map = {
        "pesquería": "Pesquería", "pesqueria": "Pesquería",
        "vallejo": "Vallejo",
        "acitlán": "Acitlán", "acitlan": "Acitlán",
        "san nicolás": "San Nicolás", "san nicolas": "San Nicolás",
    }
    for key, val in dest_map.items():
        if key in q:
            prefill["destino"] = val
            break

    if prefill:
        field_list = ", ".join(f"**{REQUIRED_FORM_FIELDS.get(k, k)}**" for k in prefill)
        return {
            "type": "prefill",
            "message": f"Completé los siguientes campos con la información que me diste: {field_list}. Revisá los datos antes de enviar.",
            "fields": prefill,
            "missing_fields": [],
        }

    return {
        "type": "answer",
        "message": (
            "Podés describirme el envío y completo el formulario automáticamente. "
            "Por ejemplo: **'100 tons de planchón desde Monterrey a Pesquería, proveedor Ternium Siderúrgica'**. "
            "O preguntame '¿Qué campos faltan?' para validar el formulario."
        ),
        "fields": {},
        "missing_fields": [],
    }


def _build_form_system_prompt(form_data: dict) -> str:
    filled = {k: v for k, v in form_data.items() if v}
    empty = [k for k in REQUIRED_FORM_FIELDS if not form_data.get(k)]
    return (
        "Eres un asistente de IA integrado en el formulario 'Solicitud de Transporte Ferroviario' de Ternium.\n"
        "Podés validar campos, pre-completar desde lenguaje natural, o responder preguntas sobre el formulario.\n"
        "Responde en español con markdown.\n\n"
        f"=== ESTADO ACTUAL DEL FORMULARIO ===\n"
        f"Campos completados: {json.dumps(filled, ensure_ascii=False)}\n"
        f"Campos vacíos obligatorios: {empty}\n"
        "\nCampos del formulario: solicitante, proveedor (Ternium Siderúrgica|AHMSA|ArcelorMittal México|Gerdau Corsa), "
        "material (Planchón de Acero|Rollo Laminado en Caliente|Rollo Laminado en Frío), "
        "peso_estimado (número en toneladas), origen, destino (Pesquería|Vallejo|Acitlán|San Nicolás), "
        "fecha_despacho, fecha_recepcion, numero_orden, observaciones"
    )


FORM_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "validate_form",
            "description": "Valida el formulario y reporta campos faltantes o con errores.",
            "parameters": {
                "type": "object",
                "properties": {
                    "message": {"type": "string"},
                    "missing_fields": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["message", "missing_fields"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "prefill_form",
            "description": "Extrae datos del texto del usuario y pre-completa campos del formulario.",
            "parameters": {
                "type": "object",
                "properties": {
                    "message": {"type": "string"},
                    "fields": {
                        "type": "object",
                        "description": "Campos a completar: {campo: valor}",
                    },
                },
                "required": ["message", "fields"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "answer_question",
            "description": "Responde una pregunta sobre el formulario sin modificarlo.",
            "parameters": {
                "type": "object",
                "properties": {"message": {"type": "string"}},
                "required": ["message"],
            },
        },
    },
]


def process_form_query(query: str, form_data: dict) -> dict:
    if DEMO_MODE:
        return _demo_form_query(query, form_data)

    response = _client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": _build_form_system_prompt(form_data)},
            {"role": "user", "content": query},
        ],
        tools=FORM_TOOLS,
        tool_choice="required",
    )
    tool_call = response.choices[0].message.tool_calls[0]
    func_name = tool_call.function.name
    args = json.loads(tool_call.function.arguments)

    if func_name == "validate_form":
        return {"type": "validation", "message": args["message"], "fields": {}, "missing_fields": args.get("missing_fields", [])}
    elif func_name == "prefill_form":
        return {"type": "prefill", "message": args["message"], "fields": args.get("fields", {}), "missing_fields": []}
    else:
        return {"type": "answer", "message": args["message"], "fields": {}, "missing_fields": []}


# ─── AI Document ─────────────────────────────────────────────────────────────

def _demo_document_query(query: str, document_id: str) -> dict:
    q = query.lower()
    doc = next((d for d in DOCUMENTS if d["id"] == document_id), None)
    if not doc:
        return {"message": "Documento no encontrado. Seleccioná uno de la lista."}

    doc_type = doc["tipo"]

    if any(w in q for w in ["resumen", "resumí", "resumi", "resumime", "explicame", "de qué trata", "de que trata"]):
        if doc_type == "Orden de Compra":
            return {"message": (
                "📋 **Resumen — Orden de Compra OC-2026-0892**\n\n"
                "Orden emitida el **15/05/2026** por Ternium México a Ternium Siderúrgica.\n\n"
                "**Ítems ordenados:**\n"
                "- 150 t de Planchón de Acero SAE 1008 a USD 520/t\n"
                "- 80 t de Rollo Laminado en Caliente a USD 480/t\n\n"
                "**Total: USD 135,024** (incluye IVA 16%). "
                "Condición FOB Planta Monterrey, pago a 30 días, entrega requerida antes del **30/06/2026**."
            )}
        elif doc_type == "Informe de Calidad":
            return {"message": (
                "📋 **Resumen — Informe de Calidad Mayo 2026**\n\n"
                "Informe de la Gerencia de Calidad de Planta Pesquería, emitido el **02/06/2026**.\n\n"
                "**Situación general**: indicadores de volumen OK, pero **Overcasting (3.2%)** y "
                "**Scrap (1.1%)** superan sus objetivos.\n\n"
                "**Causa raíz del Overcasting**: temperatura de laminación variable en trenes 3 y 4, "
                "con desgaste de rodillo en caja 7.\n\n"
                "**Acciones programadas**: calibración de rodillos semana 23 y ajuste de temperatura semana 24."
            )}
        else:  # Remito
            return {"message": (
                "📋 **Resumen — Remito de Entrega REM-2026-4521**\n\n"
                "Remito de despacho emitido el **02/06/2026** por Ternium Siderúrgica con destino Planta Vallejo.\n\n"
                "**Carga**: 6 planchones de Acero SAE 1008 — **112.7 t netas** en góndola **GON-2403**.\n\n"
                "**Estado**: En tránsito. Salió de Veracruz el 30/05/2026. "
                "Fecha estimada de llegada: **05/06/2026**. Transportista: Ferromex (guía FFCC-2026-00341)."
            )}

    if any(w in q for w in ["fecha", "fechas", "plazo", "vencimiento", "cuándo", "cuando"]):
        if doc_type == "Orden de Compra":
            return {"message": (
                "📅 **Fechas importantes — OC-2026-0892**\n\n"
                "- **Fecha de emisión**: 15 de mayo de 2026\n"
                "- **Fecha de validez**: 30 de junio de 2026\n"
                "- **Fecha de entrega requerida**: 30 de junio de 2026\n"
                "- **Vencimiento de pago** (30 días desde entrega): aprox. 30 de julio de 2026"
            )}
        elif doc_type == "Informe de Calidad":
            return {"message": (
                "📅 **Fechas importantes — Informe de Calidad**\n\n"
                "- **Período analizado**: Mayo 2026\n"
                "- **Fecha de emisión**: 02 de junio de 2026\n"
                "- **Acción 1 — Calibración de rodillos**: Semana 23 (10–14 Jun 2026)\n"
                "- **Acción 2 — Ajuste de temperatura**: Semana 24\n"
                "- **Próxima revisión**: 15 de junio de 2026"
            )}
        else:
            return {"message": (
                "📅 **Fechas importantes — REM-2026-4521**\n\n"
                "- **Fecha de emisión del remito**: 02 de junio de 2026\n"
                "- **Fecha de salida** (Veracruz): 30 de mayo de 2026\n"
                "- **Fecha estimada de llegada** (Vallejo): 05 de junio de 2026\n"
                "- **Posición registrada** (06/06): Tramo Puebla–CDMX, km 182"
            )}

    if any(w in q for w in ["extraer", "datos", "clave", "información", "informacion", "números", "numeros", "monto", "importe"]):
        if doc_type == "Orden de Compra":
            return {"message": (
                "🔢 **Datos clave — OC-2026-0892**\n\n"
                "| Campo | Valor |\n"
                "| --- | --- |\n"
                "| N° Documento | OC-2026-0892 |\n"
                "| Emisor | Ternium México S.A. de C.V. |\n"
                "| Receptor | Ternium Siderúrgica S.A. de C.V. |\n"
                "| Material 1 | Planchón SAE 1008 — 150 t |\n"
                "| Material 2 | Rollo HRC — 80 t |\n"
                "| Total sin IVA | USD 116,400 |\n"
                "| IVA | USD 18,624 |\n"
                "| **Total** | **USD 135,024** |\n"
                "| Entrega | 30/06/2026 |"
            )}
        elif doc_type == "Informe de Calidad":
            return {"message": (
                "🔢 **Datos clave — Informe de Calidad**\n\n"
                "| KPI | Real | Objetivo | Estado |\n"
                "| --- | --- | --- | --- |\n"
                "| Toneladas | 99.9% | 100% | 🟢 |\n"
                "| Overcasting | 3.2% | ≤2.0% | 🔴 |\n"
                "| Scrap | 1.1% | ≤1.0% | 🔴 |\n"
                "| Asignación a Orden | 97.5% | ≥98% | 🟡 |\n"
                "| Cumpl. Piezas | 101.2% | 100% | 🟢 |\n"
                "| Eficiencia Progr. | 96.8% | ≥97% | 🟡 |"
            )}
        else:
            return {"message": (
                "🔢 **Datos clave — REM-2026-4521**\n\n"
                "| Campo | Valor |\n"
                "| --- | --- |\n"
                "| N° Remito | REM-2026-4521 |\n"
                "| Góndola | GON-2403 |\n"
                "| Material | Planchón de Acero SAE 1008 |\n"
                "| Peso Bruto | 125.4 t |\n"
                "| **Peso Neto** | **112.7 t** |\n"
                "| N° Guía | FFCC-2026-00341 |\n"
                "| Estado | En Tránsito |\n"
                "| ETA | 05/06/2026 |"
            )}

    return {
        "message": (
            f"Tengo cargado el documento **{doc['titulo']}**. "
            "Podés preguntarme: '**Resumime este documento**', '**¿Qué fechas contiene?**' "
            "o '**Extraé los datos clave**'."
        )
    }


def _build_document_system_prompt(doc: dict) -> str:
    return (
        f"Eres un asistente de IA integrado en el visor del documento '{doc['titulo']}' de Ternium.\n"
        "Respondé preguntas, generá resúmenes y extraé información en español con markdown.\n\n"
        f"=== CONTENIDO DEL DOCUMENTO ===\n{doc['content_text']}"
    )


DOCUMENT_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "analyze_document",
            "description": "Responde una consulta sobre el documento (resumen, fechas, extracción de datos).",
            "parameters": {
                "type": "object",
                "properties": {"message": {"type": "string"}},
                "required": ["message"],
            },
        },
    }
]


def process_document_query(query: str, document_id: str) -> dict:
    if DEMO_MODE:
        return _demo_document_query(query, document_id)

    doc = next((d for d in DOCUMENTS if d["id"] == document_id), None)
    if not doc:
        return {"message": "Documento no encontrado."}

    response = _client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": _build_document_system_prompt(doc)},
            {"role": "user", "content": query},
        ],
        tools=DOCUMENT_TOOLS,
        tool_choice="required",
    )
    tool_call = response.choices[0].message.tool_calls[0]
    args = json.loads(tool_call.function.arguments)
    return {"message": args["message"]}


# ─── AI Page Assistant ────────────────────────────────────────────────────────

def _demo_page_query(question: str, section: str, context_data: dict) -> dict:
    q = question.lower()
    page_text = context_data.get("page_text", "")

    # -------- Page Reader mode (section == "page") --------
    if section == "page":
        if not page_text:
            return {"message": (
                "No se detectó contenido de página. "
                "Navegá a otra sección del portal y luego volvé a AI Reader."
            )}

        pt = page_text.lower()

        if any(w in q for w in ["explicame", "explicá", "explica", "que estoy viendo", "viendo", "resumime", "resumen"]):
            lines = [l.strip() for l in page_text.split("\n") if len(l.strip()) > 25][:6]
            bullet_list = "\n".join(f"- {l}" for l in lines[:5])
            return {"message": (
                "\ud83d\udcd6 **Contenido detectado en la página:**\n\n"
                + bullet_list +
                "\n\nPreguntaté sobre cualquier parte — explico indicadores, datos, tendencias o acciones recomendadas."
            )}

        if any(w in q for w in ["punto clave", "puntos clave", "lo importante", "destacado", "resalt"]):
            lines = [l.strip() for l in page_text.split("\n") if len(l.strip()) > 20][:8]
            keys = [l for l in lines if any(c.isdigit() or "%" in l or "\u2022" in l or ":" in l for c in l)][:4]
            if not keys:
                keys = lines[:3]
            return {"message": (
                "\u2728 **Puntos clave del contenido:**\n\n"
                + "\n".join(f"- {k}" for k in keys) +
                "\n\n\u00bfNecesitás que profundice en alguno?"
            )}

        if any(w in q for w in ["acción", "accion", "hacer", "recomienda", "siguiente paso", "qué hago", "que hago"]):
            if "rojo" in pt or "desvio" in pt or "desvío" in pt or "overcasting" in pt or "scrap" in pt:
                return {"message": (
                    "\u26a0\ufe0f Basándome en el contenido, se detectan **indicadores con desvío** (en rojo).\n\n"
                    "**Acciones recomendadas:**\n"
                    "- Revisar la causa raíz del Overcasting con el equipo de laminación\n"
                    "- Programar reunión de seguimiento para KPIs fuera de objetivo\n"
                    "- Evaluar si el Scrap requiere ajuste de proceso\n\n"
                    "Consultá al asistente del Dashboard para un análisis más detallado."
                )}
            if "tránsito" in pt or "transito" in pt or "pendiente" in pt or "góndola" in pt or "gondola" in pt:
                return {"message": (
                    "\ud83d\ude9b Según el contenido, hay **góndolas activas en tránsito o pendientes**.\n\n"
                    "**Acciones sugeridas:**\n"
                    "- Verificar las góndolas pendientes de despacho\n"
                    "- Confirmar fechas de recepción estimadas\n"
                    "- Exportar la tabla para compartir con logística"
                )}
            return {"message": (
                "Basándome en el contenido visible, recomiendo:\n\n"
                "- Revisar los indicadores que muestran valores fuera de rango\n"
                "- Consultar al asistente IA de cada sección para análisis específico\n"
                "- Exportar datos relevantes para el reporte"
            )}

        if any(w in q for w in ["kpi", "indicador", "significa", "qué es", "que es", "define"]):
            if "overcasting" in pt:
                return {"message": (
                    "\ud83d\udfe5 **Overcasting** \u2014 Exceso de dimensión en la colada continua.\n\n"
                    "Mide el % de producto que supera las dimensiones especificadas. "
                    "Objetivo: \u22642.0% \u00b7 **Valor actual: 3.2%** (desvío +1.2 p.p.)\n\n"
                    "Un Overcasting elevado impacta directamente el costo de material y puede aumentar el Scrap."
                )}
            if "scrap" in pt:
                return {"message": (
                    "\u267b\ufe0f **Scrap** \u2014 Material descartado por no cumplir especificaciones.\n\n"
                    "Objetivo: \u22641.0% \u00b7 **Valor actual: 1.1%** (leve desvío +0.1 p.p.)\n\n"
                    "Se correlaciona con paradas de mantenimiento. Mejor mes: Marzo (0.8%)."
                )}
            if "término" in q or "termino" in q or "concepto" in q:
                return {"message": (
                    "Estos son los indicadores principales visibles en la página:\n\n"
                    "- **Toneladas**: Volumen producido vs programado\n"
                    "- **Overcasting**: Exceso de dimensión en colada\n"
                    "- **Scrap**: Material descartado\n"
                    "- **Eficiencia de Programa**: % de cumplimiento del plan\n"
                    "- **Asignación a Orden**: Material asignado a órdenes específicas"
                )}

        if any(w in q for w in ["góndola", "gondola", "transporte", "proveedor"]):
            if "tránsito" in pt or "transito" in pt:
                return {"message": (
                    "La página muestra el **registro de góndolas** de transporte.\n\n"
                    "Góndola = vehículo ferroviario para transportar material entre plantas (Monterrey, Monclova, Veracruz \u2192 Pesquería/Vallejo).\n\n"
                    "Los estados posibles son: En Tránsito, Recibida y Pendiente de despacho."
                )}

        # Fallback generico
        snippet = page_text[:300].replace("\n", " ")
        return {"message": (
            f'Basándome en el contenido capturado de la página (extracto: *"{snippet}..."*)\n\n'
            "Preguntáme sobre un indicador específico, si algo está bien o mal, "
            "qué significan los datos, o qué acción tomar."
        )}
        total = context_data.get("total", 0)
        pendientes = context_data.get("pendientes", 0)
        en_transito = context_data.get("en_transito", 0)
        proveedores = context_data.get("proveedores", [])

        if any(w in q for w in ["qué es", "que es", "para qué", "para que", "sirve", "explica", "descripción", "descripcion"]):
            return {"message": (
                "📋 **AI Table — Registro de Góndolas**\n\n"
                f"Muestra el seguimiento de **{total} góndolas activas** en el sistema de transporte de Ternium.\n\n"
                "Cada fila representa un viaje de material con:\n"
                "- **Proveedor** · **Material** · **Peso** (tons)\n"
                "- **Estado**: En Tránsito, Pendiente o Recibida\n"
                "- **Origen / Destino** entre plantas\n\n"
                "La IA permite filtrar, buscar y exportar en lenguaje natural."
            )}
        if any(w in q for w in ["pendiente", "espera", "sin llegar"]):
            return {"message": (
                f"⏳ Hay **{pendientes} góndolas pendientes** de despacho.\n\n"
                "En el AI Table preguntale al asistente: *'Mostrame las góndolas pendientes'*."
            )}
        if any(w in q for w in ["tránsito", "transito", "movimiento", "viajando"]):
            return {"message": f"🚛 Hay **{en_transito} góndolas en tránsito** actualmente en camino entre origen y destino."}
        if any(w in q for w in ["proveedor", "empresa", "quién", "quien"]):
            provs = ", ".join(proveedores[:4]) if proveedores else "N/A"
            top = proveedores[0] if proveedores else "N/A"
            return {"message": (
                f"🏭 Proveedores en el sistema: **{provs}**.\n\n"
                f"El proveedor principal es **{top}**. "
                "En el AI Table podés filtrar por cualquier proveedor."
            )}
        if any(w in q for w in ["exportar", "descargar", "csv", "excel"]):
            return {"message": (
                "📥 En el AI Table decile al asistente:\n\n"
                "*'Exportá las góndolas en tránsito a CSV'*\n\n"
                "El archivo se descarga automáticamente."
            )}
        return {"message": (
            f"La **AI Table** gestiona **{total} góndolas** ({pendientes} pendientes · {en_transito} en tránsito).\n\n"
            "Preguntame sobre: qué hace, cuántas hay pendientes, los proveedores, o cómo exportar."
        )}

    elif section == "dashboard":
        total_kpis = context_data.get("total_kpis", 6)
        en_rojo = context_data.get("en_rojo", [])
        en_verde = context_data.get("en_verde", [])

        if any(w in q for w in ["qué es", "que es", "para qué", "para que", "sirve", "explica", "descripción", "descripcion", "dashboard"]):
            return {"message": (
                "📊 **AI Dashboard — Cumplimiento de Programas**\n\n"
                f"Muestra **{total_kpis} KPIs** del desempeño operacional de Planta Pesquería.\n\n"
                "Cada tarjeta tiene:\n"
                "- Valor actual vs objetivo con desvío en p.p.\n"
                "- Tendencia histórica semanal (sparkline)\n"
                "- Semáforo: 🟢 en objetivo · 🔴 con desvío\n\n"
                "La IA explica cada KPI y puede filtrar por estado."
            )}
        if any(w in q for w in ["rojo", "desvío", "desvio", "problema", "fuera", "mal"]):
            kpis_str = ", ".join(f"**{k}**" for k in en_rojo) if en_rojo else "ninguno actualmente"
            return {"message": f"🔴 KPIs con desvío: {kpis_str}.\n\nEn el AI Dashboard consultá al asistente sobre cualquiera de ellos para un análisis detallado."}
        if any(w in q for w in ["verde", "objetivo", "bien", "cumpliendo"]):
            kpis_str = ", ".join(f"**{k}**" for k in en_verde) if en_verde else "ninguno actualmente"
            return {"message": f"🟢 KPIs en objetivo: {kpis_str}."}
        if "overcasting" in q:
            return {"message": (
                "⚠️ **Overcasting** — % de producto que excede dimensiones durante la colada continua.\n\n"
                "Objetivo: ≤ 2.0% · Actual: **3.2%** (en desvío +1.2 p.p.)\n\n"
                "Es el KPI con mayor impacto en el costo de material actualmente."
            )}
        if any(w in q for w in ["scrap", "desperdicio"]):
            return {"message": (
                "♻️ **Scrap** — % de material descartado por no cumplir especificaciones.\n\n"
                "Objetivo: ≤ 1.0% · Actual: **1.1%** (leve desvío)"
            )}
        return {"message": (
            f"El **AI Dashboard** tiene **{total_kpis} KPIs** — {len(en_rojo)} en desvío · {len(en_verde)} en objetivo.\n\n"
            "Preguntame sobre: qué son los KPIs, cuáles están en rojo, qué significa Overcasting o Scrap."
        )}

    elif section == "chart":
        last_month = context_data.get("last_month", "May")
        last_prod = context_data.get("last_prod", 0)
        last_cumpl = context_data.get("last_cumpl", 0)
        best_month = context_data.get("best_month", "Mar")
        worst_month = context_data.get("worst_month", "Abr")

        if any(w in q for w in ["qué es", "que es", "para qué", "para que", "sirve", "explica", "gráfico", "grafico", "chart"]):
            return {"message": (
                "📈 **AI Chart — Producción Histórica**\n\n"
                "Muestra la evolución mensual de producción de Planta Pesquería (Ene–Jun 2026).\n\n"
                "Cada punto incluye:\n"
                "- Toneladas producidas vs objetivo · % de cumplimiento\n"
                "- Overcasting y Scrap del período\n\n"
                "La IA detecta anomalías, compara períodos y hace zoom en meses específicos."
            )}
        if any(w in q for w in ["último", "ultimo", "reciente", "mayo", "actual"]):
            return {"message": (
                f"📅 **{last_month} 2026 — Último período**\n\n"
                f"Producción: **{last_prod:,} t** · Cumplimiento: **{last_cumpl}%**\n\n"
                f"En el AI Chart pedile al asistente el análisis completo de {last_month}."
            )}
        if any(w in q for w in ["mejor", "máximo", "maximo"]):
            return {"message": f"🏆 El mejor mes fue **{best_month} 2026**, donde se superó el objetivo de producción."}
        if any(w in q for w in ["peor", "mínimo", "minimo", "caída", "caida", "anomalía"]):
            return {"message": (
                f"⚠️ El mes más bajo fue **{worst_month} 2026**, coincidiendo con una parada de mantenimiento.\n\n"
                f"En el AI Chart: *'Explicame la anomalía de {worst_month}'*."
            )}
        if any(w in q for w in ["tendencia", "trend", "evolución", "evolucion"]):
            return {"message": (
                "📊 La producción muestra recuperación progresiva. "
                "El **Overcasting** tiene tendencia creciente (preocupante), "
                "mientras el **Scrap** se estabilizó tras el pico de abril."
            )}
        return {"message": (
            f"El **AI Chart** cubre Ene–Jun 2026. "
            f"Último: **{last_prod:,} t** en {last_month} ({last_cumpl}%).\n\n"
            "Preguntame sobre: qué muestra, mejor/peor mes, tendencias, o cómo hacer zoom."
        )}

    elif section == "form":
        if any(w in q for w in ["qué es", "que es", "para qué", "para que", "sirve", "explica", "formulario"]):
            return {"message": (
                "📝 **AI Form — Solicitud de Transporte**\n\n"
                "Formulario digital para solicitar transporte de material entre plantas.\n\n"
                "**Funcionalidades IA:**\n"
                "- 🗣️ **Autocompletado**: describí el transporte en lenguaje natural y la IA llena los campos\n"
                "- 📎 **Document Intelligence**: adjuntá un PDF y la IA extrae los datos automáticamente\n"
                "- ✅ Validación inteligente antes de enviar"
            )}
        if any(w in q for w in ["autocompletado", "autocompletar", "lenguaje natural", "describe"]):
            return {"message": (
                "🗣️ Escribí una descripción en el chat del AI Form, por ejemplo:\n\n"
                "*'45 toneladas de planchón de AHMSA desde Monclova a Pesquería el 20 de junio'*\n\n"
                "La IA extrae: proveedor, material, peso, origen, destino y fecha automáticamente."
            )}
        if any(w in q for w in ["documento", "adjunto", "pdf", "remito", "orden", "intelligence"]):
            return {"message": (
                "📎 **Document Intelligence**\n\n"
                "Adjuntá un PDF o imagen (orden de compra, remito, guía) con el botón 📎 en el chat del AI Form.\n\n"
                "La IA analiza el documento y completa los campos automáticamente.\n\n"
                "Formatos: PDF, JPG, PNG, WEBP · Máx. 10 MB"
            )}
        if any(w in q for w in ["validación", "validacion", "obligatorio", "campo"]):
            return {"message": (
                "✅ El formulario valida que todos los campos obligatorios estén completos "
                "y con formato correcto antes de enviar."
            )}
        return {"message": (
            "El **AI Form** crea solicitudes de transporte con IA.\n\n"
            "Preguntame sobre: para qué sirve, cómo funciona el autocompletado, adjuntar documentos, o validación."
        )}

    return {"message": "Seleccioná una sección de arriba para preguntarme cómo funciona y qué datos muestra."}


def _build_page_system_prompt(section: str, context_data: dict) -> str:
    base = (
        "Eres un asistente de IA integrado en el portal operacional de Ternium — Planta Pesquería. "
        "Ayudas a los usuarios a interpretar el contenido que ven en pantalla. "
        "Responde en español con markdown, de forma concisa y directa.\n\n"
    )
    if section == "page":
        page_text = context_data.get("page_text", "")
        if page_text:
            return (
                base +
                "=== CONTENIDO CAPTURADO DE LA PÁGINA ===\n"
                + page_text[:3000] +
                "\n\nInterpreta este contenido y responde las preguntas del usuario sobre lo que está viendo."
            )
        return base + "No hay contenido de página disponible. Indicá al usuario que navegue a otra sección primero."

    sections = {
        "table": (
            "=== SECCIÓN: AI Table — Registro de Góndolas ===\n"
            f"Datos actuales: {json.dumps(context_data, ensure_ascii=False)}\n\n"
            "Explica qué hace la tabla, cómo interpretar los datos y cómo usar el asistente IA."
        ),
        "dashboard": (
            "=== SECCIÓN: AI Dashboard — KPIs Operacionales ===\n"
            f"Estado actual de KPIs: {json.dumps(context_data, ensure_ascii=False)}\n\n"
            "Explica qué significa cada KPI, cómo interpretar los desvíos y cómo usar el dashboard."
        ),
        "chart": (
            "=== SECCIÓN: AI Chart — Producción Histórica ===\n"
            f"Datos del gráfico: {json.dumps(context_data, ensure_ascii=False)}\n\n"
            "Explica tendencias, anomalías y cómo usar el asistente del gráfico."
        ),
        "form": (
            "=== SECCIÓN: AI Form — Solicitud de Transporte ===\n"
            "Formulario con autocompletado IA y Document Intelligence (extracción desde PDFs).\n\n"
            "Explica cómo usar el formulario y sus funcionalidades de IA."
        ),
    }
    return base + sections.get(section, "Ayuda al usuario a entender las secciones disponibles del portal.")


def process_page_query(question: str, section: str, context_data: dict) -> dict:
    if DEMO_MODE:
        return _demo_page_query(question, section, context_data)

    system = _build_page_system_prompt(section, context_data)
    response = _client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": question},
        ],
    )
    return {"message": response.choices[0].message.content}
