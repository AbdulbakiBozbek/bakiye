"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { startScroll, stopScroll } from "@/engine";

interface ModalFrameProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: string;
  titleId: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function ModalFrame({
  open,
  onClose,
  title,
  subtitle,
  titleId,
  maxWidthClass = "max-w-[500px]",
  children,
}: ModalFrameProps) {
  useEffect(() => {
    if (!open) return;
    stopScroll();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      startScroll();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-[130] flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-lenis-prevent
        className={`flex max-h-[90dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-[24px] border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl sm:max-h-[86dvh] sm:rounded-[24px]`}
      >
        {/* Sticky non-scrolling header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border)] px-5 pb-3.5 pt-5 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-display text-lg font-bold tracking-tight text-[var(--text)]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--muted)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Pencereyi kapat"
            className="ghost-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--muted)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Dedicated scrollable body (mouse wheel + touch drag work seamlessly!) */}
        <div
          data-lenis-prevent
          className="modal-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4 sm:px-6"
          style={{ paddingBottom: "max(24px, env(safe-area-inset-bottom))" }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
