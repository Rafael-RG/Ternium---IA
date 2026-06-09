# Ternium IA — Framework de Componentes Inteligentes

Demo interactiva del concepto: **la IA vive dentro del componente**, no como chatbot separado. Cada componente conoce sus datos, su contexto y el significado de negocio de lo que muestra.

## Componentes incluidos

| Componente | Color | Funcionalidad IA |
|---|---|---|
| **AI Table** | Azul | Filtros, búsquedas, exportación CSV en lenguaje natural. Control dinámico de columnas. |
| **AI Dashboard** | Ámbar | Explicación automática de KPIs, detección de desvíos, filtro de tarjetas por estado. |
| **AI Chart** | Violeta | Análisis de tendencias, anomalías, zoom a períodos específicos. |
| **AI Form** | Esmeralda | Autocompletado desde descripción en lenguaje natural. Document Intelligence (extracción desde PDF/imagen). |
| **AI Reader** | Rosa | Widget flotante global: captura el contenido visible de cualquier sección y responde preguntas sobre él. |

## Estructura del proyecto

```
Ternium - IA/
├── backend/                  # FastAPI (Python 3.12)
│   ├── main.py               # Endpoints REST
│   ├── data.py               # Datos mock (25 góndolas, 6 KPIs, gráfico, documentos)
│   ├── ai_service.py         # Azure AI Foundry / OpenAI / Demo Mode
│   └── requirements.txt
└── frontend/                 # Next.js 14 + TypeScript + Tailwind CSS
    ├── app/
    │   ├── page.tsx           # Layout principal con tabs y AI Reader global
    │   └── globals.css        # Variables de diseño + clases btn-ai
    ├── components/
    │   ├── AITable.tsx
    │   ├── AIDashboard.tsx
    │   ├── AIChart.tsx
    │   ├── AIForm.tsx
    │   ├── AIDocument.tsx     # AI Reader (widget flotante global)
    │   └── AIQueryPanel.tsx   # Panel de chat compartido (draggable, tamaño fijo)
    ├── lib/
    │   ├── api.ts             # Llamadas al backend
    │   └── componentColors.ts # Sistema de colores por componente
    └── types/index.ts
```

## Requisitos

- Python 3.11+
- Node.js 18+

## Levantar el backend

```powershell
cd backend

# Crear entorno virtual
python -m venv .venv
.venv\Scripts\Activate.ps1

# Instalar dependencias
pip install -r requirements.txt

# Configurar IA (opcional — funciona en modo demo sin key)
Copy-Item .env.example .env
# Editar .env con las credenciales de Azure AI Foundry u OpenAI

# Correr servidor
python -m uvicorn main:app --reload --port 8000
```

Disponible en `http://localhost:8000`.

> **Sin API key**: la app funciona en **DEMO_MODE** con respuestas pre-definidas basadas en palabras clave. Suficiente para mostrar el concepto.

## Levantar el frontend

```powershell
cd frontend
npm install
npm run dev -- --port 3002
```

Disponible en `http://localhost:3002`.

## Modos de IA

| Variable de entorno | Modo |
|---|---|
| `AZURE_OPENAI_ENDPOINT` + `AZURE_OPENAI_API_KEY` | Azure AI Foundry (GPT) |
| `OPENAI_API_KEY` | OpenAI directo |
| *(ninguna)* | Demo Mode — respuestas por palabras clave |

## Funcionalidades destacadas del chat

- **Panel flotante draggable** — se puede mover a cualquier posición de la pantalla
- **Tamaño fijo 420×520px** — no crece con las respuestas, scroll interno
- **Limpiar conversación** — botón para resetear el historial
- **Sugerencias contextuales** — preguntas sugeridas según el componente activo
- **AI Reader global** — botón flotante que captura el DOM visible y responde preguntas sobre cualquier sección

## Endpoints del backend

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/gondolas` | Lista de góndolas |
| POST | `/api/gondolas/query` | Consulta IA sobre la tabla |
| GET | `/api/kpis` | KPIs del dashboard |
| POST | `/api/dashboard/query` | Consulta IA sobre KPIs |
| GET | `/api/chart` | Datos de producción histórica |
| POST | `/api/chart/query` | Consulta IA sobre el gráfico |
| POST | `/api/form/query` | Autocompletado de formulario |
| POST | `/api/form/analyze-document` | Document Intelligence (PDF/imagen → campos) |
| GET | `/api/documents` | Lista de documentos mock |
| POST | `/api/document/query` | Consulta IA sobre un documento |
| POST | `/api/page/query` | AI Reader — interpreta contenido capturado de pantalla |


## Componentes incluidos

### AI Table — Registro de Góndolas
Tabla con 25 registros de góndolas ferroviarias. Consultas sugeridas:
- _"¿Cuántas cargas tengo en tránsito?"_ → filtra la tabla
- _"Mostrame las de más de 80 toneladas"_ → aplica filtro numérico
- _"¿Qué proveedor tiene mayor volumen?"_ → responde sin cambiar la tabla
- _"Exportá todas las góndolas a Excel"_ → descarga CSV

### AI Dashboard — Cumplimiento de Programas
6 KPIs con sparklines de tendencia semanal. Consultas sugeridas:
- _"Explicame este dashboard"_ → resumen ejecutivo completo
- _"¿Por qué el Overcasting está en rojo?"_ → análisis específico + resalta el KPI
- _"¿Cuál es el principal desvío del período?"_ → priorización de problemas

## Diferenciador de la propuesta

> No es un chatbot. Es una plataforma donde **cada componente conoce su contexto, sus datos y su significado funcional**. El usuario nunca sale de la pantalla donde está trabajando.
