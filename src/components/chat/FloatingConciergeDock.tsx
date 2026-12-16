import { useEffect, useState } from "react";
import { Sparkle } from "@phosphor-icons/react/dist/csr/Sparkle";
import { X } from "@phosphor-icons/react/dist/csr/X";
import MiranteAssistantChat from "./MiranteAssistantChat";

interface FloatingConciergeDockProps {
  fxRate?: number;
}

export default function FloatingConciergeDock({ fxRate }: FloatingConciergeDockProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      {/* Floating Editorial Atelier Concierge Trigger (bottom-left to prevent CompareDrawer bottom-right overlap) */}
      <button
        type="button"
        id="mirante-concierge-trigger"
        onClick={() => setOpen(true)}
        aria-label="Abrir Concierge IA com Canvas Animado de Universidades"
        className="fixed bottom-5 left-5 z-[60] inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-full border border-[#E6C97A]/55 bg-[#0B1F3A] px-5 text-xs font-bold text-[#F7F5F0] shadow-[0_16px_38px_-8px_rgba(11,31,58,0.55)] transition-transform duration-150 hover:scale-[1.03] hover:bg-[#13325A] active:scale-[0.98]"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#E6C97A] opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#E6C97A]" />
        </span>
        <Sparkle size={16} weight="fill" className="text-[#E6C97A]" />
        <span>Concierge IA · Canvas</span>
      </button>

      {/* Animated Split-Screen Modal Drawer */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Concierge MiranteUSA com Canvas Animado"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#061326]/70 p-3 backdrop-blur-sm sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="relative w-full max-w-6xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fechar Concierge"
              className="absolute -top-3 -right-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#D8CEBC] bg-white text-[#0B1F3A] shadow-md transition-colors hover:bg-[#F7F5F0]"
            >
              <X size={18} weight="bold" />
            </button>
            <MiranteAssistantChat fxRate={fxRate} compact />
          </div>
        </div>
      )}
    </>
  );
}
