"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { BootstrapPayload } from "@/lib/dashboard";
import type { CurrencyCode, ThemeName } from "@/lib/format";

export type QuickTab = "ALIM_SATIM" | "GELIR_GIDER" | "TAKSIT" | "KUMBARA";

export interface QuickModalState {
  open: boolean;
  tab: QuickTab;
  prefillSymbol?: string;
  prefillCategory?: string;
  prefillInstitutionId?: string;
  prefillGoalId?: string;
}

interface ToastState {
  id: number;
  message: string;
  tone: "ok" | "error";
}

interface BakiyeContextValue {
  data: BootstrapPayload;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  theme: ThemeName;
  setTheme: (t: ThemeName) => void;
  privacy: boolean;
  togglePrivacy: () => void;
  isRefreshing: boolean;
  refreshData: (forceLivePrices?: boolean, silent?: boolean) => Promise<void>;
  quickModal: QuickModalState;
  openQuickModal: (opts?: Partial<QuickModalState>) => void;
  closeQuickModal: () => void;
  settingsOpen: boolean;
  setSettingsOpen: (v: boolean) => void;
  notify: (message: string, tone?: "ok" | "error") => void;
  toast: ToastState | null;
}

const BakiyeContext = createContext<BakiyeContextValue | null>(null);

export function BakiyeProvider({
  initialData,
  children,
}: {
  initialData: BootstrapPayload;
  children: React.ReactNode;
}) {
  const [data, setData] = useState<BootstrapPayload>(initialData);
  const [currency, setCurrencyState] = useState<CurrencyCode>("TRY");
  const [theme, setThemeState] = useState<ThemeName>("lavanta");
  const [privacy, setPrivacy] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [quickModal, setQuickModal] = useState<QuickModalState>({
    open: false,
    tab: "ALIM_SATIM",
  });

  // Hydrate persisted preferences from localStorage without hydration mismatch
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("bakiye-theme") as ThemeName | null;
      if (savedTheme === "lavanta" || savedTheme === "indigo" || savedTheme === "gece") {
        setThemeState(savedTheme);
        document.documentElement.dataset.theme = savedTheme;
      } else {
        document.documentElement.dataset.theme = "lavanta";
      }
      const savedCurr = localStorage.getItem("bakiye-currency") as CurrencyCode | null;
      if (savedCurr === "TRY" || savedCurr === "USD") {
        setCurrencyState(savedCurr);
      }
      const savedPrivacy = localStorage.getItem("bakiye-privacy");
      if (savedPrivacy === "true") {
        setPrivacy(true);
        document.documentElement.dataset.privacy = "true";
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setTheme = useCallback((t: ThemeName) => {
    setThemeState(t);
    document.documentElement.dataset.theme = t;
    try {
      localStorage.setItem("bakiye-theme", t);
    } catch {
      // ignore
    }
  }, []);

  const setCurrency = useCallback((c: CurrencyCode) => {
    setCurrencyState(c);
    try {
      localStorage.setItem("bakiye-currency", c);
    } catch {
      // ignore
    }
  }, []);

  const togglePrivacy = useCallback(() => {
    setPrivacy((prev) => {
      const next = !prev;
      document.documentElement.dataset.privacy = next ? "true" : "false";
      try {
        localStorage.setItem("bakiye-privacy", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const notify = useCallback((message: string, tone: "ok" | "error" = "ok") => {
    const id = Date.now();
    setToast({ id, message, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  const refreshInFlightRef = useRef<Promise<void> | null>(null);
  const modalOpenRef = useRef<boolean>(false);

  useEffect(() => {
    modalOpenRef.current = quickModal.open || settingsOpen;
  }, [quickModal.open, settingsOpen]);

  const refreshData = useCallback(
    async (forceLivePrices = false, silent = false) => {
      // If a silent background poll fires while another refresh is already in flight, reuse it
      if (silent && refreshInFlightRef.current) {
        return refreshInFlightRef.current;
      }

      const task = (async () => {
        if (!silent) setIsRefreshing(true);
        try {
          if (forceLivePrices) {
            await fetch("/api/prices?refresh=1", { cache: "no-store" });
          }
          const res = await fetch(
            `/api/bootstrap${forceLivePrices ? "?refresh=1" : ""}`,
            { cache: "no-store" }
          );
          if (res.ok) {
            const fresh: BootstrapPayload = await res.json();
            setData(fresh);
            if (forceLivePrices && !silent) {
              notify("Piyasa fiyatları ve döviz kuru güncellendi");
            }
          }
        } catch {
          if (forceLivePrices && !silent) {
            notify("Canlı fiyatlara ulaşılamadı, önbellek kullanılıyor", "error");
          }
        } finally {
          if (!silent) setIsRefreshing(false);
        }
      })();

      refreshInFlightRef.current = task;
      try {
        await task;
      } finally {
        if (refreshInFlightRef.current === task) {
          refreshInFlightRef.current = null;
        }
      }
    },
    [notify]
  );

  // Automatic continuous live market refresh every 60s while tab is visible & idle
  useEffect(() => {
    let lastRun = Date.now();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && !modalOpenRef.current) {
        lastRun = Date.now();
        refreshData(false, true);
      }
    }, 60_000);

    const onVisibility = () => {
      if (
        document.visibilityState === "visible" &&
        !modalOpenRef.current &&
        Date.now() - lastRun > 60_000
      ) {
        lastRun = Date.now();
        refreshData(false, true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refreshData]);

  const openQuickModal = useCallback((opts?: Partial<QuickModalState>) => {
    setQuickModal({
      open: true,
      tab: opts?.tab ?? "ALIM_SATIM",
      prefillSymbol: opts?.prefillSymbol,
      prefillCategory: opts?.prefillCategory,
      prefillInstitutionId: opts?.prefillInstitutionId,
      prefillGoalId: opts?.prefillGoalId,
    });
  }, []);

  const closeQuickModal = useCallback(() => {
    setQuickModal((prev) => ({ ...prev, open: false }));
  }, []);

  return (
    <BakiyeContext.Provider
      value={{
        data,
        currency,
        setCurrency,
        theme,
        setTheme,
        privacy,
        togglePrivacy,
        isRefreshing,
        refreshData,
        quickModal,
        openQuickModal,
        closeQuickModal,
        settingsOpen,
        setSettingsOpen,
        notify,
        toast,
      }}
    >
      {children}
    </BakiyeContext.Provider>
  );
}

export function useBakiye() {
  const ctx = useContext(BakiyeContext);
  if (!ctx) throw new Error("useBakiye must be used within BakiyeProvider");
  return ctx;
}
