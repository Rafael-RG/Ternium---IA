"use client";

import { useState } from "react";
import clsx from "clsx";
import {
  Table2,
  LayoutDashboard,
  BarChart2,
  ClipboardList,
  ScanSearch,
  ChevronRight,
  Cpu,
} from "lucide-react";
import AITable from "../components/AITable";
import AIDashboard from "../components/AIDashboard";
import AIChart from "../components/AIChart";
import AIForm from "../components/AIForm";
import AIDocument from "../components/AIDocument";

type TabId = "table" | "dashboard" | "chart" | "form";

const NAV_ITEMS: {
  id: TabId;
  label: string;
  sublabel: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "table",
    label: "AI Table",
    sublabel: "Registro de Góndolas",
    icon: <Table2 size={17} />,
  },
  {
    id: "dashboard",
    label: "AI Dashboard",
    sublabel: "KPIs Operacionales",
    icon: <LayoutDashboard size={17} />,
  },
  {
    id: "chart",
    label: "AI Chart",
    sublabel: "Producción Histórica",
    icon: <BarChart2 size={17} />,
  },
  {
    id: "form",
    label: "AI Form",
    sublabel: "Solicitud de Transporte",
    icon: <ClipboardList size={17} />,
  },
];

export default function Home() {
  const [activeTab, setActiveTab] = useState<TabId>("table");
  const [pageSnapshot, setPageSnapshot] = useState<string>("");
  const [readerOpen, setReaderOpen] = useState(false);

  const handleReaderOpen = () => {
    const mainEl = document.querySelector("[data-active-content]");
    if (mainEl) {
      const text = (mainEl as HTMLElement).innerText.trim().slice(0, 4000);
      setPageSnapshot(text);
    }
    setReaderOpen(true);
  };

  const activeItem = NAV_ITEMS.find((t) => t.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#F5F6F8]">

      {/* ── Top Header ─────────────────────────────────────────────── */}
      <header className="fixed top-0 left-0 right-0 z-30 h-14 bg-white border-b border-[#D9DDE3] flex items-center px-6 shadow-sm">
        {/* Logo */}
        <div className="flex items-center flex-shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/bannerlogo.jpg"
            alt="Ternium"
            className="h-9 w-auto object-contain"
          />
        </div>

        <div className="h-5 w-px bg-[#D9DDE3] mx-4" />

        <div className="flex items-center gap-2.5">
          <span className="text-sm text-[#6B7280]">
            Plataforma de Componentes Inteligentes
          </span>
          <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-orange-50 text-[#F37021] rounded border border-orange-200">
            Demo IA
          </span>
        </div>

        
      </header>

      {/* ── Sidebar ────────────────────────────────────────────────── */}
      <aside className="fixed left-0 top-14 bottom-0 w-56 bg-white border-r border-[#D9DDE3] z-20 flex flex-col">
        <nav className="flex-1 py-5 px-3 overflow-y-auto">
          <div className="text-[10px] font-semibold text-[#9CA3AF] uppercase tracking-wider px-3 mb-2.5">
            Componentes IA
          </div>

          <div className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={clsx(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all group",
                    isActive
                      ? "bg-orange-50 text-[#F37021]"
                      : "text-[#6B7280] hover:bg-[#F5F6F8] hover:text-[#333333]"
                  )}
                >
                  <span
                    className={clsx(
                      "flex-shrink-0 transition-colors",
                      isActive
                        ? "text-[#F37021]"
                        : "text-[#9CA3AF] group-hover:text-[#6B7280]"
                    )}
                  >
                    {item.icon}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div
                      className={clsx(
                        "text-sm font-medium leading-none mb-0.5",
                        isActive ? "text-[#F37021]" : "text-[#333333]"
                      )}
                    >
                      {item.label}
                    </div>
                    <div className="text-[10px] text-[#9CA3AF] leading-none truncate">
                      {item.sublabel}
                    </div>
                  </div>
                  {isActive && (
                    <ChevronRight
                      size={13}
                      className="text-[#F37021] flex-shrink-0"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-6 text-[10px] font-semibold text-[#9CA3AF] uppercase tracking-wider px-3 mb-2.5">
            Herramientas
          </div>

          <button
            onClick={handleReaderOpen}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all group text-[#6B7280] hover:bg-[#F5F6F8] hover:text-[#333333]"
          >
            <span className="flex-shrink-0 text-[#9CA3AF] group-hover:text-[#6B7280]">
              <ScanSearch size={17} />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-[#333333] leading-none mb-0.5">
                AI Reader
              </div>
              <div className="text-[10px] text-[#9CA3AF] leading-none">
                Analizar esta vista
              </div>
            </div>
          </button>
        </nav>

        {/* Sidebar footer */}
        
      </aside>

      {/* ── Main content ───────────────────────────────────────────── */}
      <div className="pl-56 pt-14 min-h-screen flex flex-col">
        {/* Page header / breadcrumb */}
        <div className="bg-white border-b border-[#D9DDE3] px-8 py-4 flex-shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF] mb-1">
            <span>Plataforma</span>
            <ChevronRight size={11} />
            <span className="text-[#F37021] font-medium">
              {activeItem.label}
            </span>
          </div>
          <h1 className="text-lg font-semibold text-[#333333]">
            {activeItem.sublabel}
          </h1>
        </div>

        {/* Component content */}
        <main data-active-content className="flex-1 px-8 py-6">
          {activeTab === "table" && <AITable />}
          {activeTab === "dashboard" && <AIDashboard />}
          {activeTab === "chart" && <AIChart />}
          {activeTab === "form" && <AIForm />}
        </main>
      </div>

      {/* AI Reader — drawer */}
      <AIDocument
        pageSnapshot={pageSnapshot}
        open={readerOpen}
        onClose={() => setReaderOpen(false)}
        pageLabel={activeItem.label}
      />
    </div>
  );
}

