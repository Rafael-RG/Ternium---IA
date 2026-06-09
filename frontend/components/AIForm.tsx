"use client";

import { useState, useCallback } from "react";
import { Sparkles, Send, CheckCircle } from "lucide-react";
import clsx from "clsx";
import type { AIMessage, FormData } from "../types";
import { queryForm, analyzeDocument } from "../lib/api";
import { COMPONENT_COLORS } from "../lib/componentColors";
import AIQueryPanel from "./AIQueryPanel";

const COLOR = COMPONENT_COLORS.emerald;

const EMPTY_FORM: FormData = {
  solicitante: "",
  proveedor: "",
  material: "",
  peso_estimado: "",
  origen: "",
  destino: "",
  fecha_despacho: "",
  fecha_recepcion: "",
  numero_orden: "",
  observaciones: "",
};

const REQUIRED_FIELDS: (keyof FormData)[] = [
  "solicitante",
  "proveedor",
  "material",
  "peso_estimado",
  "origen",
  "destino",
  "fecha_despacho",
];

const FIELD_LABELS: Record<keyof FormData, string> = {
  solicitante: "Solicitante *",
  proveedor: "Proveedor *",
  material: "Material *",
  peso_estimado: "Peso Estimado (tons) *",
  origen: "Origen *",
  destino: "Destino *",
  fecha_despacho: "Fecha de Despacho *",
  fecha_recepcion: "Fecha de Recepción",
  numero_orden: "Número de Orden",
  observaciones: "Observaciones",
};

const PROVEEDORES = [
  "Ternium Siderúrgica",
  "AHMSA",
  "ArcelorMittal México",
  "Gerdau Corsa",
];
const MATERIALES = [
  "Planchón de Acero",
  "Rollo Laminado en Caliente",
  "Rollo Laminado en Frío",
];
const DESTINOS = ["Pesquería", "Vallejo", "Acitlán", "San Nicolás"];

const SUGGESTED = [
  "100 tons de planchón desde Monterrey a Pesquería, proveedor AHMSA",
  "¿Qué campos son obligatorios?",
  "¿Falta algún dato?",
  "Revisá si el formulario está completo",
];

interface FieldProps {
  field: keyof FormData;
  value: string;
  onChange: (v: string) => void;
  isMissing: boolean;
  isJustFilled: boolean;
}

function FormField({ field, value, onChange, isMissing, isJustFilled }: FieldProps) {
  const label = FIELD_LABELS[field];
  const baseInput =
    "w-full bg-white border rounded-lg px-3 py-2 text-sm text-[#333333] placeholder-[#9CA3AF] focus:outline-none transition-all";
  const borderClass = isMissing
    ? "border-red-400 focus:border-red-500"
    : isJustFilled
    ? "border-green-400 focus:border-green-500"
    : "border-[#D9DDE3] focus:border-[#F37021]";

  const sharedProps = {
    className: clsx(baseInput, borderClass),
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      onChange(e.target.value),
  };

  return (
    <div>
      <label className="block text-xs font-medium text-[#6B7280] mb-1">
        {label}
        {isJustFilled && (
          <span className="ml-1.5 text-green-600 text-[10px] font-semibold">
            ✦ completado por IA
          </span>
        )}
      </label>

      {field === "proveedor" ? (
        <select {...sharedProps}>
          <option value="">Seleccioná un proveedor</option>
          {PROVEEDORES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      ) : field === "material" ? (
        <select {...sharedProps}>
          <option value="">Seleccioná un material</option>
          {MATERIALES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      ) : field === "destino" ? (
        <select {...sharedProps}>
          <option value="">Seleccioná un destino</option>
          {DESTINOS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      ) : field === "observaciones" ? (
        <textarea
          className={clsx(baseInput, borderClass, "resize-none")}
          rows={2}
          value={value}
          placeholder="Notas adicionales..."
          onChange={(e) => onChange(e.target.value)}
        />
      ) : field === "fecha_despacho" || field === "fecha_recepcion" ? (
        <input type="date" {...sharedProps} />
      ) : (
        <input
          type={field === "peso_estimado" ? "number" : "text"}
          placeholder={
            field === "solicitante"
              ? "Nombre del solicitante"
              : field === "origen"
              ? "Ciudad de origen"
              : field === "numero_orden"
              ? "OC-2026-XXXX"
              : field === "peso_estimado"
              ? "0.0"
              : ""
          }
          {...sharedProps}
        />
      )}

      {isMissing && (
        <p className="mt-1 text-xs text-red-600">Campo requerido</p>
      )}
    </div>
  );
}

export default function AIForm() {
  const [formData, setFormData] = useState<FormData>({ ...EMPTY_FORM });
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [justFilledFields, setJustFilledFields] = useState<string[]>([]);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const setField = useCallback((field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setMissingFields((prev) => prev.filter((f) => f !== field));
  }, []);

  const handleFileUpload = useCallback(
    async (file: File) => {
      setIsLoading(true);
      setMessages((prev) => [
        ...prev,
        { role: "user", content: `📎 Adjunté el archivo: **${file.name}**` },
      ]);
      setJustFilledFields([]);
      try {
        const res = await analyzeDocument(file);
        setMessages((prev) => [...prev, { role: "assistant", content: res.message }]);
        if (res.type === "prefill" && res.fields) {
          const newFields = Object.keys(res.fields) as (keyof FormData)[];
          setFormData((prev) => ({ ...prev, ...res.fields }));
          setJustFilledFields(newFields);
          setTimeout(() => setJustFilledFields([]), 5000);
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Error al procesar el documento.";
        setMessages((prev) => [...prev, { role: "assistant", content: `⚠️ ${msg}` }]);
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading]
  );

  const handleSubmit = useCallback(
    async (q: string) => {
      if (!q.trim() || isLoading) return;

      setMessages((prev) => [...prev, { role: "user", content: q }]);
      setQuery("");
      setIsLoading(true);
      setMissingFields([]);
      setJustFilledFields([]);

      try {
        const res = await queryForm(q, formData);

        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: res.message },
        ]);

        if (res.missing_fields?.length) {
          setMissingFields(res.missing_fields);
        }

        if (res.type === "prefill" && res.fields) {
          const newFields = Object.keys(res.fields) as (keyof FormData)[];
          setFormData((prev) => ({ ...prev, ...res.fields }));
          setJustFilledFields(newFields);
          setTimeout(() => setJustFilledFields([]), 4000);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              "⚠️ Error al procesar la consulta. Verificá el servidor.",
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, formData]
  );

  const handleFormSubmit = () => {
    const missing = REQUIRED_FIELDS.filter((f) => !formData[f]);
    if (missing.length) {
      setMissingFields(missing);
      return;
    }
    setIsSubmitted(true);
  };

  const completedRequired = REQUIRED_FIELDS.filter((f) => formData[f]).length;
  const progress = Math.round((completedRequired / REQUIRED_FIELDS.length) * 100);

  if (isSubmitted) {
    return (
      <div className="bg-white rounded-xl border border-[#D9DDE3] shadow-sm p-16 flex flex-col items-center justify-center gap-4 text-center">
        <div className="w-16 h-16 rounded-full bg-green-50 border border-green-200 flex items-center justify-center">
          <CheckCircle size={32} className="text-green-500" />
        </div>
        <h3 className="text-xl font-semibold text-[#333333]">
          Solicitud enviada correctamente
        </h3>
        <p className="text-[#6B7280] text-sm max-w-sm">
          La solicitud de transporte ferroviario fue registrada. El número de seguimiento
          es <span className="text-[#333333] font-mono font-semibold">#SOL-2026-{Math.floor(Math.random() * 9000 + 1000)}</span>.
        </p>
        <button
          onClick={() => {
            setFormData({ ...EMPTY_FORM });
            setIsSubmitted(false);
            setMessages([]);
            setMissingFields([]);
          }}
          className="mt-2 px-5 py-2 bg-[#F37021] text-white text-sm font-medium rounded-lg hover:bg-[#D4611A] transition-colors"
        >
          Nueva solicitud
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="bg-white rounded-xl border border-[#D9DDE3] shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#D9DDE3]">
          <div>
            <h2 className="text-base font-semibold text-[#333333]">
              Solicitud de Transporte Ferroviario
            </h2>
            <div className="flex items-center gap-3 mt-1">
              <p className="text-xs text-[#6B7280]">
                Completá los campos o describí el envío a la IA
              </p>
              <div className="flex items-center gap-2 text-xs">
                <div className="w-24 h-1.5 bg-[#D9DDE3] rounded-full overflow-hidden">
                  <div
                    className={clsx(
                      "h-full rounded-full transition-all duration-500",
                      progress === 100 ? "bg-green-500" : "bg-[#F37021]"
                    )}
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span
                  className={clsx(
                    "font-medium",
                    progress === 100 ? "text-green-600" : "text-[#6B7280]"
                  )}
                >
                  {completedRequired}/{REQUIRED_FIELDS.length} campos
                </span>
              </div>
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
            Asistente IA
          </button>
        </div>

        {/* Form */}
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(Object.keys(EMPTY_FORM) as (keyof FormData)[])
              .filter((f) => f !== "observaciones")
              .map((field) => (
                <FormField
                  key={field}
                  field={field}
                  value={formData[field]}
                  onChange={(v) => setField(field, v)}
                  isMissing={missingFields.includes(field)}
                  isJustFilled={justFilledFields.includes(field)}
                />
              ))}
          </div>

          {/* Observaciones — full width */}
          <div className="mt-4">
            <FormField
              field="observaciones"
              value={formData.observaciones}
              onChange={(v) => setField("observaciones", v)}
              isMissing={false}
              isJustFilled={justFilledFields.includes("observaciones")}
            />
          </div>

          {/* Submit */}
          <div className="mt-6 flex items-center justify-end gap-3">
            {missingFields.length > 0 && (
              <p className="text-xs text-red-600 flex-1">
                Completá los campos marcados antes de enviar
              </p>
            )}
            <button
              onClick={() => {
                setFormData({ ...EMPTY_FORM });
                setMissingFields([]);
                setJustFilledFields([]);
                setMessages([]);
              }}
              className="px-4 py-2 text-sm text-[#6B7280] hover:text-[#333333] transition-colors border border-[#D9DDE3] rounded-lg hover:border-[#F37021] hover:text-[#F37021]"
            >
              Limpiar
            </button>
            <button
              onClick={handleFormSubmit}
              className="flex items-center gap-2 px-5 py-2 bg-[#F37021] text-white text-sm font-medium rounded-lg hover:bg-[#D4611A] transition-colors"
            >
              <Send size={14} />
              Enviar Solicitud
            </button>
          </div>
        </div>
      </div>

      <AIQueryPanel
        isOpen={isAIOpen}
        onClose={() => setIsAIOpen(false)}
        onSubmit={handleSubmit}
        onFileUpload={handleFileUpload}
        messages={messages}
        isLoading={isLoading}
        suggestedQueries={SUGGESTED}
        title="AI Form — Solicitud de Transporte"
        onClearChat={() => setMessages([])}
        query={query}
        setQuery={setQuery}
        color="emerald"
      />
    </div>
  );
}
