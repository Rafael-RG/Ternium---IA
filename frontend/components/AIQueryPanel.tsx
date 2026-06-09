"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  Sparkles,
  X,
  Send,
  RefreshCw,
  Download,
  Paperclip,
  Trash2,
  GripHorizontal,
  MessageSquare,
} from "lucide-react";
import clsx from "clsx";
import type { AIMessage } from "../types";
import { type ComponentColor } from "../lib/componentColors";

interface AIQueryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (query: string) => void;
  messages: AIMessage[];
  isLoading: boolean;
  suggestedQueries: string[];
  title: string;
  badge?: string;
  onReset?: () => void;
  onClearChat?: () => void;
  onFileUpload?: (file: File) => void;
  query: string;
  setQuery: (v: string) => void;
  color?: ComponentColor;
}

function renderMessage(content: string): React.ReactNode {
  const parts = content.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return part.split("\n").map((line, j) => (
      <span key={`${i}-${j}`}>
        {line}
        {j < part.split("\n").length - 1 && <br />}
      </span>
    ));
  });
}

export default function AIQueryPanel({
  isOpen,
  onClose,
  onSubmit,
  messages,
  isLoading,
  suggestedQueries,
  title,
  badge,
  onReset,
  onClearChat,
  onFileUpload,
  query,
  setQuery,
}: AIQueryPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ dragging: false, startX: 0, startY: 0, originX: 0, originY: 0 });
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button,input")) return;
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    dragState.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
    };
    e.preventDefault();
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragState.current.dragging) return;
      const dx = e.clientX - dragState.current.startX;
      const dy = e.clientY - dragState.current.startY;
      const panel = panelRef.current;
      if (!panel) return;
      const iw = document.documentElement.clientWidth;
      const ih = document.documentElement.clientHeight;
      const newX = Math.max(8, Math.min(iw - panel.offsetWidth - 8, dragState.current.originX + dx));
      const newY = Math.max(8, Math.min(ih - panel.offsetHeight - 8, dragState.current.originY + dy));
      setPos({ x: newX, y: newY });
    };
    const onUp = () => { dragState.current.dragging = false; };
    globalThis.addEventListener("mousemove", onMove);
    globalThis.addEventListener("mouseup", onUp);
    return () => {
      globalThis.removeEventListener("mousemove", onMove);
      globalThis.removeEventListener("mouseup", onUp);
    };
  }, []);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 100);
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        onSubmit(query);
      }
    },
    [query, onSubmit]
  );

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      className="fixed z-50 w-[420px] h-[520px] flex flex-col bg-white border border-[#D9DDE3] rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.12)] overflow-hidden select-none"
      style={
        pos
          ? { left: pos.x, top: pos.y, bottom: "auto", right: "auto" }
          : { bottom: 16, right: 16 }
      }
    >
      {/* Header / drag handle */}
      <div
        role="toolbar"
        aria-label="Mover panel"
        className="flex items-center justify-between px-5 py-3 border-b border-[#D9DDE3] flex-shrink-0 cursor-grab active:cursor-grabbing bg-white"
        onMouseDown={onMouseDown}
      >
        <div className="flex items-center gap-2.5">
          <GripHorizontal size={13} className="text-[#9CA3AF] flex-shrink-0" />
          <div className="w-6 h-6 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center flex-shrink-0">
            <Sparkles size={11} className="text-indigo-500" />
          </div>
          <div>
            <div className="text-[9px] font-semibold text-[#9CA3AF] uppercase tracking-wider leading-none mb-0.5">
              Ternium AI
            </div>
            <div className="text-xs font-semibold text-[#333333] leading-none">
              {title}
            </div>
          </div>
          {badge && (
            <span className="px-2 py-0.5 text-[10px] rounded-full font-medium bg-indigo-50 text-indigo-600 border border-indigo-200">
              {badge}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {onReset && (
            <button
              onClick={onReset}
              className="flex items-center gap-1 text-xs text-[#6B7280] hover:text-[#333333] transition-colors"
            >
              <RefreshCw size={11} />
              Restaurar
            </button>
          )}
          {onClearChat && messages.length > 0 && (
            <button
              onClick={onClearChat}
              title="Limpiar conversacion"
              className="flex items-center gap-1 text-xs text-[#6B7280] hover:text-red-500 transition-colors"
            >
              <Trash2 size={11} />
              Limpiar
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#9CA3AF] hover:text-[#333333] hover:bg-gray-100 transition-colors"
            aria-label="Cerrar panel"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto scrollbar-thin px-5 py-4 space-y-3 bg-[#F5F6F8]">
        {messages.length === 0 && !isLoading && (
          <div className="flex flex-col items-center justify-center h-32 text-center select-none">
            <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center mb-2.5">
              <MessageSquare size={17} className="text-indigo-400" />
            </div>
            <p className="text-xs font-medium text-[#6B7280]">Asistente Inteligente</p>
            <p className="text-[10px] text-[#9CA3AF] mt-0.5">
              Hace una pregunta en lenguaje natural
            </p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            className={clsx(
              "flex gap-2 items-start",
              msg.role === "user" ? "justify-end" : "justify-start"
            )}
          >
            {msg.role === "assistant" && (
              <div className="w-5 h-5 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Sparkles size={9} className="text-indigo-500" />
              </div>
            )}
            <div
              className={clsx(
                "max-w-[300px] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ai-message",
                msg.role === "user"
                  ? "bg-gradient-to-br from-[#074DD1] to-[#A4117D] text-white rounded-tr-sm shadow-sm"
                  : "bg-white text-[#333333] rounded-tl-sm border border-[#D9DDE3] shadow-sm"
              )}
            >
              {renderMessage(msg.content)}
              {msg.type === "export" && (
                <div className="mt-1.5 flex items-center gap-1 text-xs text-green-600 font-medium">
                  <Download size={10} />
                  Archivo CSV descargado
                </div>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-2 items-start">
            <div className="w-5 h-5 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center flex-shrink-0">
              <Sparkles size={9} className="text-indigo-500" />
            </div>
            <div className="px-3.5 py-3 rounded-2xl rounded-tl-sm bg-white border border-[#D9DDE3] flex items-center gap-1.5 shadow-sm">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested queries */}
      {messages.length === 0 && (
        <div className="px-5 pb-3 flex flex-wrap gap-1.5">
          {suggestedQueries.map((q) => (
            <button
              key={q}
              onClick={() => onSubmit(q)}
              disabled={isLoading}
              className="px-3 py-1.5 text-xs rounded-full border border-[#D9DDE3] text-[#6B7280] hover:border-indigo-300 hover:text-indigo-600 transition-colors disabled:opacity-50 bg-white"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="px-4 pb-4 pt-2 border-t border-[#D9DDE3] bg-white flex-shrink-0">
        <div className="flex gap-2">
          {onFileUpload && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) { onFileUpload(f); e.target.value = ""; }
                }}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                title="Adjuntar documento"
                className="flex-shrink-0 p-2.5 rounded-xl border border-[#D9DDE3] text-[#9CA3AF] hover:text-indigo-500 hover:border-indigo-300 transition-colors disabled:opacity-40"
              >
                <Paperclip size={15} />
              </button>
            </>
          )}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              onFileUpload ? "Consulta o adjunta un documento..." : "Consulta en lenguaje natural..."
            }
            disabled={isLoading}
            className="flex-1 bg-[#F5F6F8] border border-[#D9DDE3] rounded-xl px-4 py-2.5 text-sm text-[#333333] placeholder-[#9CA3AF] focus:outline-none focus:border-indigo-300 transition-colors disabled:opacity-60"
          />
          <button
            onClick={() => onSubmit(query)}
            disabled={!query.trim() || isLoading}
            className="px-4 py-2.5 rounded-xl text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-all flex-shrink-0 flex items-center gap-1.5 btn-ai border"
          >
            <Send size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
