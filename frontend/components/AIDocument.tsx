"use client";

import { useState, useEffect, useCallback } from "react";
import type { AIMessage } from "../types";
import { queryPageSection } from "../lib/api";
import AIQueryPanel from "./AIQueryPanel";

const SUGGESTED = [
  "Explicame lo que estoy viendo",
  "Que significa este indicador?",
  "Cuales son los puntos clave?",
  "Que accion debo tomar?",
];

interface Props {
  readonly pageSnapshot: string;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly pageLabel?: string;
}

export default function AIDocument({ pageSnapshot, open, onClose, pageLabel }: Props) {
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Limpia mensajes cuando cambia la seccion capturada
  useEffect(() => {
    setMessages([]);
  }, [pageSnapshot]);

  const handleSubmit = useCallback(
    async (q: string) => {
      if (!q.trim() || isLoading) return;
      setMessages((prev) => [...prev, { role: "user", content: q }]);
      setQuery("");
      setIsLoading(true);
      try {
        const res = await queryPageSection(q, "page", { page_text: pageSnapshot });
        setMessages((prev) => [...prev, { role: "assistant", content: res.message }]);
      } catch {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: "Error al procesar la consulta. Verifica el servidor." },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, pageSnapshot]
  );

  return (
    <AIQueryPanel
      isOpen={open}
      onClose={onClose}
      onSubmit={handleSubmit}
      messages={messages}
      isLoading={isLoading}
      suggestedQueries={SUGGESTED}
      title="AI Reader"
      badge={pageLabel}
      onClearChat={() => setMessages([])}
      query={query}
      setQuery={setQuery}
      color="rose"
    />
  );
}
