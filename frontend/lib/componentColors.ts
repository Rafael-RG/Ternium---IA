export type ComponentColor = "sky" | "amber" | "violet" | "emerald" | "rose";

export const COMPONENT_COLORS: Record<
  ComponentColor,
  {
    icon: string;
    avatarBg: string;
    userBubble: string;
    typingHex: string;
    btnActive: string;
    btnIdle: string;
    tabBorder: string;
    tabBadgeActive: string;
    pulseDot: string;
    highlightRing: string;
  }
> = {
  sky: {
    icon: "text-blue-600",
    avatarBg: "bg-blue-50",
    userBubble: "bg-blue-600",
    typingHex: "#2563eb",
    btnActive: "bg-blue-600 border-blue-600 text-white",
    btnIdle: "bg-blue-50 border-blue-300 text-blue-600 hover:bg-blue-600 hover:text-white hover:border-blue-600",
    tabBorder: "border-blue-500",
    tabBadgeActive: "bg-blue-50 text-blue-600 border border-blue-200",
    pulseDot: "bg-blue-500",
    highlightRing: "ring-blue-400",
  },
  amber: {
    icon: "text-amber-600",
    avatarBg: "bg-amber-50",
    userBubble: "bg-amber-500",
    typingHex: "#d97706",
    btnActive: "bg-amber-500 border-amber-500 text-white",
    btnIdle: "bg-amber-50 border-amber-300 text-amber-600 hover:bg-amber-500 hover:text-white hover:border-amber-500",
    tabBorder: "border-amber-500",
    tabBadgeActive: "bg-amber-50 text-amber-700 border border-amber-200",
    pulseDot: "bg-amber-400",
    highlightRing: "ring-amber-400",
  },
  violet: {
    icon: "text-violet-600",
    avatarBg: "bg-violet-50",
    userBubble: "bg-violet-600",
    typingHex: "#7c3aed",
    btnActive: "bg-violet-600 border-violet-600 text-white",
    btnIdle: "bg-violet-50 border-violet-300 text-violet-600 hover:bg-violet-600 hover:text-white hover:border-violet-600",
    tabBorder: "border-violet-500",
    tabBadgeActive: "bg-violet-50 text-violet-600 border border-violet-200",
    pulseDot: "bg-violet-500",
    highlightRing: "ring-violet-400",
  },
  emerald: {
    icon: "text-emerald-600",
    avatarBg: "bg-emerald-50",
    userBubble: "bg-emerald-600",
    typingHex: "#059669",
    btnActive: "bg-emerald-600 border-emerald-600 text-white",
    btnIdle: "bg-emerald-50 border-emerald-300 text-emerald-600 hover:bg-emerald-600 hover:text-white hover:border-emerald-600",
    tabBorder: "border-emerald-500",
    tabBadgeActive: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    pulseDot: "bg-emerald-500",
    highlightRing: "ring-emerald-400",
  },
  rose: {
    icon: "text-rose-600",
    avatarBg: "bg-rose-50",
    userBubble: "bg-rose-600",
    typingHex: "#e11d48",
    btnActive: "bg-rose-600 border-rose-600 text-white",
    btnIdle: "bg-rose-50 border-rose-300 text-rose-600 hover:bg-rose-600 hover:text-white hover:border-rose-600",
    tabBorder: "border-rose-500",
    tabBadgeActive: "bg-rose-50 text-rose-600 border border-rose-200",
    pulseDot: "bg-rose-500",
    highlightRing: "ring-rose-400",
  },
};

