"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  PieChart,
  Wallet,
  PiggyBank,
  LineChart,
  ReceiptText,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Sun,
  CloudMoon,
  Moon,
  RotateCcw,
  Sparkles,
  ChevronsUpDown,
  Users,
  Trash2,
  Check,
  ShieldCheck,
  AlertTriangle,
  Lock,
  LogOut,
  KeyRound,
} from "lucide-react";
import { useBakiye } from "./BakiyeProvider";
import { QuickEntryModal } from "./QuickEntryModal";
import { ModalFrame } from "./ModalFrame";
import { BakiyeLogo } from "./BakiyeLogo";
import { formatPercent, type ThemeName } from "@/lib/format";
import { mutateJson } from "@/lib/client-api";

const PROFILE_COLORS = ["#4338CA", "#7C3AED", "#047857", "#1D4ED8", "#BE123C", "#9A3F06"];

const NAV_ITEMS = [
  { href: "/", label: "Genel Bakış", mobileLabel: "Özet", icon: LayoutDashboard },
  { href: "/portfoy", label: "Portföyüm", mobileLabel: "Portföy", icon: PieChart },
  { href: "/butce", label: "Bütçe & Taksit", mobileLabel: "Bütçe", icon: Wallet },
  { href: "/kumbara", label: "Kumbara", mobileLabel: "Kumbara", icon: PiggyBank },
  { href: "/analiz", label: "Analiz", mobileLabel: "Analiz", icon: LineChart },
  { href: "/islemler", label: "İşlemler", mobileLabel: "İşlemler", icon: ReceiptText },
] as const;

const THEME_OPTIONS: Array<{ id: ThemeName; label: string }> = [
  { id: "lavanta", label: "Lavanta" },
  { id: "indigo", label: "İndigo" },
  { id: "gece", label: "Gece" },
];

export function BakiyeShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    data,
    currency,
    setCurrency,
    theme,
    setTheme,
    privacy,
    togglePrivacy,
    isRefreshing,
    refreshData,
    openQuickModal,
    settingsOpen,
    setSettingsOpen,
    notify,
    toast,
  } = useBakiye();

  const [modalTab, setModalTab] = useState<"PROFILES" | "DATA" | "SECURITY">("PROFILES");
  const [ownerNameInput, setOwnerNameInput] = useState(data.user.ownerName);
  const [portfolioLabelInput, setPortfolioLabelInput] = useState(data.user.portfolioLabel);
  const [resetting, setResetting] = useState(false);
  const [confirmDanger, setConfirmDanger] = useState<"clear_user" | "clear_all" | null>(null);
  const [confirmDeleteProfileId, setConfirmDeleteProfileId] = useState<string | null>(null);

  // Security / Password Change state
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmNewPass, setConfirmNewPass] = useState("");
  const [savingPass, setSavingPass] = useState(false);

  // Create new profile / portfolio state
  const [newOwnerName, setNewOwnerName] = useState(data.user.ownerName);
  const [newPortfolioLabel, setNewPortfolioLabel] = useState("");
  const [newAvatarColor, setNewAvatarColor] = useState("#047857");
  const [newStartWithDemo, setNewStartWithDemo] = useState(false);
  const [creatingProfile, setCreatingProfile] = useState(false);

  const initials = (data.user.ownerName || data.user.name || "BK")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const openProfileModal = (initialTab: "PROFILES" | "DATA" | "SECURITY" = "PROFILES") => {
    setOwnerNameInput(data.user.ownerName);
    setPortfolioLabelInput(data.user.portfolioLabel);
    setNewOwnerName(data.user.ownerName);
    setNewPortfolioLabel("");
    setConfirmDanger(null);
    setConfirmDeleteProfileId(null);
    setCurrentPass("");
    setNewPass("");
    setConfirmNewPass("");
    setModalTab(initialTab);
    setSettingsOpen(true);
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/giris");
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 4) {
      notify("Yeni şifre en az 4 karakter olmalıdır", "error");
      return;
    }
    if (newPass !== confirmNewPass) {
      notify("Yeni şifreler eşleşmiyor", "error");
      return;
    }
    setSavingPass(true);
    try {
      await mutateJson(
        "/api/auth/password",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentPassword: currentPass,
            newPassword: newPass,
          }),
        },
        "Şifre güncellenemedi"
      );
      setCurrentPass("");
      setNewPass("");
      setConfirmNewPass("");
      notify("Şifre güncellendi, diğer tüm cihazlardaki oturumlar kapatıldı");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Şifre güncellenemedi", "error");
    } finally {
      setSavingPass(false);
    }
  };

  const uniqueOwners = Array.from(new Set(data.profiles.map((p) => p.ownerName)));
  const groupedProfiles = uniqueOwners.map((owner) => ({
    owner,
    items: data.profiles.filter((p) => p.ownerName === owner),
  }));

  const cycleTheme = () => {
    const order: ThemeName[] = ["lavanta", "indigo", "gece"];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  const handleSwitchProfile = async (userId: string, label: string) => {
    if (userId === data.user.id) return;
    setResetting(true);
    try {
      await mutateJson(
        "/api/profiles",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "switch", userId }),
        },
        "Profil değiştirilemedi"
      );
      await refreshData(false);
      notify(`${label} portföyüne geçildi`);
      setSettingsOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Profil değiştirilemedi", "error");
    } finally {
      setResetting(false);
    }
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOwnerName.trim() || !newPortfolioLabel.trim()) return;
    setCreatingProfile(true);
    try {
      await mutateJson(
        "/api/profiles",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ownerName: newOwnerName.trim(),
            portfolioLabel: newPortfolioLabel.trim(),
            avatarColor: newAvatarColor,
            startWithDemo: newStartWithDemo,
          }),
        },
        "Yeni portföy oluşturulamadı"
      );
      await refreshData(false);
      notify(`${newOwnerName.trim()} · ${newPortfolioLabel.trim()} oluşturuldu ve aktif edildi`);
      setNewPortfolioLabel("");
      setSettingsOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Yeni portföy oluşturulamadı", "error");
    } finally {
      setCreatingProfile(false);
    }
  };

  const handleDeleteProfile = async (id: string, label: string) => {
    setResetting(true);
    try {
      await mutateJson(
        `/api/profiles?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
        "Profil silinemedi"
      );
      await refreshData(false);
      setConfirmDeleteProfileId(null);
      notify(`${label} silindi`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Profil silinemedi", "error");
    } finally {
      setResetting(false);
    }
  };

  const handleReset = async (
    mode: "clear_demo" | "load_demo" | "clear_user" | "clear_all" | "profile"
  ) => {
    setResetting(true);
    try {
      await mutateJson(
        "/api/reset",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            ownerName: ownerNameInput,
            portfolioLabel: portfolioLabelInput,
          }),
        },
        "İşlem gerçekleştirilemedi"
      );
      await refreshData(false);
      setConfirmDanger(null);
      if (mode === "clear_demo") {
        notify("Sadece örnek veriler silindi, senin eklediklerin korundu");
      } else if (mode === "load_demo") {
        notify("Örnek veriler yüklendi, kendi kayıtlarına dokunulmadı");
      } else if (mode === "clear_user") {
        notify("Bu profilde senin eklediğin veriler silindi");
      } else if (mode === "clear_all") {
        notify("Aktif profil tamamen sıfırlandı");
      } else {
        notify("Profil bilgileri güncellendi");
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Ayarlar kaydedilemedi", "error");
    } finally {
      setResetting(false);
    }
  };

  const isActivePath = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="flex min-h-dvh w-full bg-[var(--bg)] text-[var(--text)]">
      {/* =================================================================
          DESKTOP LEFT SIDEBAR (240px, Stitch tonal rail)
         ================================================================= */}
      <aside
        aria-label="Ana menü"
        className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col justify-between border-r border-[var(--border)] bg-[var(--surface)] px-4 py-5 lg:flex"
      >
        <div>
          {/* Brand Mark */}
          <Link
            href="/"
            className="group mb-6 flex flex-col items-center gap-2 rounded-2xl px-2 py-2 text-center transition-transform duration-200 hover:-translate-y-0.5"
          >
            <BakiyeLogo
              variant="badge"
              theme={theme === "lavanta" ? "gece" : "lavanta"}
              height={42}
              className="rounded-[11px] shadow-md"
            />
            <div className="flex flex-col items-center gap-0.5">
              <BakiyeLogo variant="wordmark" height={24} />
              <span className="text-[10.5px] font-medium tracking-[0.06em] text-[var(--muted)]">
                Kişisel Finans
              </span>
            </div>
          </Link>

          {/* 6 Module Links */}
          <nav aria-label="Modül navigasyonu" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActivePath(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="nav-link"
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom: Theme 3-Pill Switcher + User Profile */}
        <div className="space-y-4 border-t border-[var(--border)] pt-4">
          <div>
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Tema
              </span>
              <span className="text-[11px] text-[var(--muted)]">
                {theme === "lavanta" ? "Lavanta Gri" : theme === "indigo" ? "Küllü İndigo" : "Obsidyen"}
              </span>
            </div>
            <div className="seg-track grid grid-cols-3 gap-0.5" role="group" aria-label="Tema seçici">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  aria-pressed={theme === t.id}
                  className="seg-btn py-1.5 text-[11.5px]"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => openProfileModal("PROFILES")}
            className="ghost-pill flex w-full items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 px-2.5 py-2 text-left hover:border-[var(--accent)]/40"
          >
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs"
              style={{ backgroundColor: data.user.avatarColor || "#4338CA" }}
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-[var(--text)]">
                {data.user.ownerName}
              </div>
              <div className="truncate text-[11px] text-[var(--muted)]">
                {data.user.portfolioLabel}
              </div>
            </div>
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
          </button>
        </div>
      </aside>

      {/* =================================================================
          MAIN CONTENT COLUMN
         ================================================================= */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop Top Header Bar — live scrolling market ticker marquee + pinned controls */}
        <header className="sticky top-0 z-40 hidden h-16 items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--bg)]/88 px-6 backdrop-blur-md lg:flex xl:px-8">
          {/* Live Status Pill + Continuous Scrolling Market Marquee */}
          <div className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)]">
              <span
                className="live-dot h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: "var(--positive)" }}
              />
              {data.market.source === "live" ? "Canlı Piyasa" : "BIST & Küresel"}
            </span>

            <div className="ticker-viewport min-w-0 flex-1 py-1" aria-label="Canlı piyasa bandı">
              <div className="ticker-track">
                {[0, 1].map((copyIdx) => (
                  <div
                    key={copyIdx}
                    aria-hidden={copyIdx === 1 ? "true" : undefined}
                    className="flex shrink-0 items-center gap-6 pr-6 text-[12px]"
                  >
                    {data.market.tickers.map((tk) => {
                      const pos = tk.changePct >= 0;
                      const priceStr =
                        tk.currency === "USD"
                          ? `$${tk.price.toLocaleString("tr-TR", { maximumFractionDigits: tk.price >= 1000 ? 0 : 2 })}`
                          : tk.price.toLocaleString("tr-TR", {
                              minimumFractionDigits: tk.symbol.includes("TRY") ? 2 : 1,
                              maximumFractionDigits: 2,
                            });
                      return (
                        <div
                          key={`${copyIdx}-${tk.symbol}`}
                          className="flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <span className="font-medium text-[var(--muted)]">{tk.label}</span>
                          <span className="font-mono-num font-semibold text-[var(--text)]">
                            {priceStr}
                          </span>
                          <span
                            className="font-mono-num text-[11px] font-semibold"
                            style={{ color: pos ? "var(--positive)" : "var(--negative)" }}
                          >
                            {formatPercent(tk.changePct)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => refreshData(true)}
              disabled={isRefreshing}
              aria-label="Piyasa fiyatlarını yenile"
              title="Canlı piyasa fiyatlarını yenile"
              className="ghost-pill flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--muted)]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            </button>
          </div>

          {/* Right Pinned Controls (never wrap!) */}
          <div className="flex shrink-0 items-center gap-2.5">
            {/* Global Currency Switch */}
            <div className="seg-track inline-flex items-center" role="group" aria-label="Para birimi">
              <button
                type="button"
                onClick={() => setCurrency("TRY")}
                aria-pressed={currency === "TRY"}
                className="seg-btn px-2.5 py-1 text-xs"
              >
                ₺ TRY
              </button>
              <button
                type="button"
                onClick={() => setCurrency("USD")}
                aria-pressed={currency === "USD"}
                className="seg-btn px-2.5 py-1 text-xs"
              >
                $ USD
              </button>
            </div>

            {/* Privacy Toggle */}
            <button
              type="button"
              onClick={togglePrivacy}
              aria-pressed={privacy}
              aria-label={privacy ? "Bakiyeleri göster" : "Bakiyeleri gizle"}
              title={privacy ? "Bakiyeleri göster" : "Bakiyeleri gizle"}
              className="ghost-pill flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
            >
              {privacy ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>

            {/* Primary CTA */}
            <button
              type="button"
              onClick={() => openQuickModal({ tab: "ALIM_SATIM" })}
              data-fill
              data-magnetic="0.14"
              className="bakiye-cta inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold"
            >
              <span className="cta-fill" aria-hidden="true" />
              <Plus className="h-4 w-4" strokeWidth={2.4} />
              <span>İşlem Ekle</span>
            </button>
          </div>
        </header>

        {/* Mobile Top Utility Bar (< 1024px) */}
        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg)]/92 px-4 py-2.5 backdrop-blur-md lg:hidden">
          <Link href="/" className="flex items-center" aria-label="Bakiye Ana Sayfa">
            <BakiyeLogo variant="wordmark" height={24} />
          </Link>

          <div className="flex items-center gap-1.5">
            <Link
              href="/analiz"
              aria-current={isActivePath("/analiz") ? "page" : undefined}
              className={`flex h-10 items-center gap-1 rounded-full px-2.5 text-xs font-medium ${
                isActivePath("/analiz")
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--muted)]"
              }`}
            >
              <LineChart className="h-3.5 w-3.5" />
              <span>Analiz</span>
            </Link>
            <Link
              href="/islemler"
              aria-current={isActivePath("/islemler") ? "page" : undefined}
              className={`flex h-10 items-center gap-1 rounded-full px-2.5 text-xs font-medium ${
                isActivePath("/islemler")
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--muted)]"
              }`}
            >
              <ReceiptText className="h-3.5 w-3.5" />
              <span>İşlem</span>
            </Link>
            <button
              type="button"
              onClick={cycleTheme}
              aria-label="Temayı değiştir"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
            >
              {theme === "lavanta" ? (
                <Sun className="h-4 w-4" />
              ) : theme === "indigo" ? (
                <CloudMoon className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => openProfileModal("PROFILES")}
              aria-label="Profiller, portföyler ve veri ayarları"
              className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs"
              style={{ backgroundColor: data.user.avatarColor || "#4338CA" }}
            >
              {initials}
            </button>
          </div>
        </header>

        {/* Mobile Compact Scrolling Market Ribbon (< 1024px) */}
        <div className="border-b border-[var(--border)] bg-[var(--surface)]/75 py-1.5 lg:hidden">
          <div className="ticker-viewport px-2" aria-label="Mobil canlı piyasa bandı">
            <div className="ticker-track" style={{ animationDuration: "28s" }}>
              {[0, 1].map((copyIdx) => (
                <div
                  key={copyIdx}
                  aria-hidden={copyIdx === 1 ? "true" : undefined}
                  className="flex shrink-0 items-center gap-5 pr-5 text-[11px]"
                >
                  {data.market.tickers.map((tk) => {
                    const pos = tk.changePct >= 0;
                    const priceStr =
                      tk.currency === "USD"
                        ? `$${tk.price.toLocaleString("tr-TR", { maximumFractionDigits: tk.price >= 1000 ? 0 : 2 })}`
                        : tk.price.toLocaleString("tr-TR", {
                            minimumFractionDigits: tk.symbol.includes("TRY") ? 2 : 1,
                            maximumFractionDigits: 2,
                          });
                    return (
                      <span
                        key={`m-${copyIdx}-${tk.symbol}`}
                        className="inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <span className="font-medium text-[var(--muted)]">{tk.label}</span>
                        <span className="font-mono-num font-semibold text-[var(--text)]">
                          {priceStr}
                        </span>
                        <span
                          className="font-mono-num font-semibold"
                          style={{ color: pos ? "var(--positive)" : "var(--negative)" }}
                        >
                          {formatPercent(tk.changePct)}
                        </span>
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Page Main Content */}
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1380px] flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-7"
        >
          {children}
        </main>
      </div>

      {/* =================================================================
          MOBILE FIXED BOTTOM NAVIGATION + CENTER ELEVATED "+" FAB
         ================================================================= */}
      <nav
        aria-label="Mobil alt gezinme"
        className="mobile-nav-bar fixed inset-x-0 bottom-0 z-50 border-t border-[var(--border)] bg-[var(--surface)]/95 px-2 pt-1.5 backdrop-blur-lg lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-end">
          {[NAV_ITEMS[0], NAV_ITEMS[1]].map((item) => {
            const Icon = item.icon;
            const active = isActivePath(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition-colors ${
                  active ? "text-[var(--accent)] font-semibold" : "text-[var(--muted)]"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.8} />
                <span>{item.mobileLabel}</span>
              </Link>
            );
          })}

          {/* Elevated Center Circular "+" FAB */}
          <div className="flex flex-col items-center justify-end">
            <button
              type="button"
              onClick={() => openQuickModal({ tab: "ALIM_SATIM" })}
              aria-label="Yeni işlem ekle"
              className="bakiye-cta -mt-6 flex h-[54px] w-[54px] items-center justify-center rounded-full text-white"
              style={{
                background: "var(--hero-gradient)",
                boxShadow: "var(--shadow-fab)",
                border: "3px solid var(--surface)",
              }}
            >
              <Plus className="h-6 w-6" strokeWidth={2.5} />
            </button>
          </div>

          {[NAV_ITEMS[2], NAV_ITEMS[3]].map((item) => {
            const Icon = item.icon;
            const active = isActivePath(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition-colors ${
                  active ? "text-[var(--accent)] font-semibold" : "text-[var(--muted)]"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.8} />
                <span>{item.mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Shared Quick Entry Sheet */}
      <QuickEntryModal />

      {/* Multi-Profile / Portfolio Switcher & Safe Data Management Modal */}
      <ModalFrame
        open={settingsOpen}
        onClose={() => {
          setConfirmDanger(null);
          setConfirmDeleteProfileId(null);
          setSettingsOpen(false);
        }}
        titleId="settings-modal-title"
        maxWidthClass="max-w-[540px]"
        title="Profiller, Portföyler & Veri Yönetimi"
        subtitle="Farklı kişi veya portföyler arasında geçin; örnek verileri kendi kayıtlarınıza dokunmadan yönetin"
      >
        <div className="space-y-4">
          {/* 3 Tabs */}
          <div className="seg-track grid grid-cols-3 gap-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === "PROFILES"}
              data-active={modalTab === "PROFILES"}
              onClick={() => setModalTab("PROFILES")}
              className="seg-btn flex items-center justify-center gap-1.5 py-2 text-xs"
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Portföyler ({data.profiles.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === "DATA"}
              data-active={modalTab === "DATA"}
              onClick={() => {
                setConfirmDanger(null);
                setModalTab("DATA");
              }}
              className="seg-btn flex items-center justify-center gap-1.5 py-2 text-xs"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Veri Modu</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === "SECURITY"}
              data-active={modalTab === "SECURITY"}
              onClick={() => setModalTab("SECURITY")}
              className="seg-btn flex items-center justify-center gap-1.5 py-2 text-xs"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Şifre &amp; Kilit</span>
            </button>
          </div>

          {modalTab === "PROFILES" && (
            <div className="space-y-4">
              {/* Grouped Profiles by Person (ownerName) */}
              <div className="space-y-3">
                {groupedProfiles.map((group) => (
                  <div
                    key={group.owner}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3"
                  >
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                        {group.owner} · {group.items.length} Portföy
                      </span>
                    </div>
                    <div className="space-y-2">
                      {group.items.map((prof) => {
                        const isCurrent = prof.id === data.user.id;
                        const confirmingDelete = confirmDeleteProfileId === prof.id;
                        return (
                          <div
                            key={prof.id}
                            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                              isCurrent
                                ? "border-[var(--accent)]/60 bg-[var(--accent-soft)]/50"
                                : "border-[var(--border)] bg-[var(--surface)]"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                                style={{ backgroundColor: prof.avatarColor }}
                              >
                                {prof.ownerName.slice(0, 2).toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-sm font-semibold text-[var(--text)]">
                                    {prof.portfolioLabel}
                                  </span>
                                  {isCurrent && (
                                    <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-semibold text-white">
                                      Aktif
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-[var(--muted)]">
                                  {prof.userRecordCount} kişisel · {prof.demoRecordCount} örnek kayıt
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {!isCurrent && (
                                <button
                                  type="button"
                                  disabled={resetting}
                                  onClick={() =>
                                    handleSwitchProfile(
                                      prof.id,
                                      `${prof.ownerName} · ${prof.portfolioLabel}`
                                    )
                                  }
                                  className="bakiye-cta rounded-full px-3 py-1.5 text-xs font-semibold"
                                >
                                  Geç
                                </button>
                              )}
                              {data.profiles.length > 1 && (
                                confirmingDelete ? (
                                  <button
                                    type="button"
                                    disabled={resetting}
                                    onClick={() =>
                                      handleDeleteProfile(
                                        prof.id,
                                        `${prof.ownerName} · ${prof.portfolioLabel}`
                                      )
                                    }
                                    className="rounded-full bg-[var(--negative)] px-2.5 py-1 text-[11px] font-semibold text-white"
                                  >
                                    Silmeyi Onayla
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteProfileId(prof.id)}
                                    title="Bu portföyü sil"
                                    aria-label={`${prof.portfolioLabel} portföyünü sil`}
                                    className="ghost-pill flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--negative)]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Create New Profile or Portfolio */}
              <form
                onSubmit={handleCreateProfile}
                className="space-y-3 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)]/60 p-4"
              >
                <div className="text-xs font-semibold text-[var(--text)]">
                  Yeni Portföy veya Kişi Ekle
                </div>
                {uniqueOwners.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[var(--muted)]">Mevcut kişi:</span>
                    {uniqueOwners.map((owner) => (
                      <button
                        key={owner}
                        type="button"
                        onClick={() => setNewOwnerName(owner)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          newOwnerName === owner
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
                        }`}
                      >
                        {owner}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-[var(--muted)]">
                      Kişi Adı (Aynı veya yeni kişi)
                    </span>
                    <input
                      required
                      value={newOwnerName}
                      onChange={(e) => setNewOwnerName(e.target.value)}
                      placeholder="Örn. Baki veya Ayşe"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)]"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-[var(--muted)]">
                      Portföy Adı
                    </span>
                    <input
                      required
                      value={newPortfolioLabel}
                      onChange={(e) => setNewPortfolioLabel(e.target.value)}
                      placeholder="Örn. Uzun Vade, Kripto, Aile"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {PROFILE_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewAvatarColor(c)}
                        aria-label={`Renk ${c}`}
                        className={`flex h-6 w-6 items-center justify-center rounded-full ${
                          newAvatarColor === c ? "ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]" : ""
                        }`}
                        style={{ backgroundColor: c }}
                      >
                        {newAvatarColor === c && <Check className="h-3 w-3 text-white" />}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setNewStartWithDemo(false)}
                      className={`rounded-full px-2.5 py-1 font-medium ${
                        !newStartWithDemo
                          ? "bg-[var(--accent)] text-white"
                          : "text-[var(--muted)]"
                      }`}
                    >
                      Boş Başla
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewStartWithDemo(true)}
                      className={`rounded-full px-2.5 py-1 font-medium ${
                        newStartWithDemo
                          ? "bg-[var(--accent)] text-white"
                          : "text-[var(--muted)]"
                      }`}
                    >
                      Örnek Veriyle
                    </button>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={creatingProfile}
                    className="bakiye-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {creatingProfile ? "Oluşturuluyor..." : "Oluştur ve Geç"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {modalTab === "DATA" && (
            <div className="space-y-4">
              {/* Active Profile Summary & Rename */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[var(--text)]">
                      Aktif Profil: {data.user.ownerName} · {data.user.portfolioLabel}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2 text-[11px]">
                      <span
                        className="rounded-full px-2.5 py-0.5 font-semibold"
                        style={{ backgroundColor: "var(--positive-bg)", color: "var(--positive)" }}
                      >
                        Senin eklediklerin: {data.user.userRecordCount} kayıt
                      </span>
                      <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--accent)]">
                        Örnek veriler: {data.user.demoRecordCount} kayıt
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    value={ownerNameInput}
                    onChange={(e) => setOwnerNameInput(e.target.value)}
                    placeholder="Kişi adı"
                    aria-label="Kişi adı"
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)]"
                  />
                  <div className="flex gap-2">
                    <input
                      value={portfolioLabelInput}
                      onChange={(e) => setPortfolioLabelInput(e.target.value)}
                      placeholder="Portföy adı"
                      aria-label="Portföy adı"
                      className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)]"
                    />
                    <button
                      type="button"
                      disabled={resetting}
                      onClick={() => handleReset("profile")}
                      className="bakiye-cta shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold"
                    >
                      Kaydet
                    </button>
                  </div>
                </div>
              </div>

              {/* SAFE DEMO DATA CONTROLS (Never deletes user-added entries!) */}
              <div className="rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/35 p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                  <ShieldCheck className="h-4 w-4" />
                  Örnek Veri Yönetimi (Senin eklediklerine dokunmaz)
                </div>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Örnek verileri dilediğin zaman temizleyip tekrar yükleyebilirsin. Senin eklediğin{" "}
                  <strong className="text-[var(--text)]">{data.user.userRecordCount} kayıt</strong>{" "}
                  güvende kalır.
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={resetting || data.user.demoRecordCount === 0}
                    onClick={() => handleReset("clear_demo")}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)] disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Sadece Örnek Verileri Sil (Benimkiler Kalsın)
                  </button>
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={() => handleReset("load_demo")}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Örnek Verileri Yükle / Yenile (Benimkileri Koru)
                  </button>
                </div>
              </div>

              {/* SEPARATE USER DATA DELETION CONTROLS (2-Step Confirmation!) */}
              <div className="rounded-2xl border border-[var(--negative)]/30 bg-[var(--negative-bg)]/35 p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--negative)]">
                  <AlertTriangle className="h-4 w-4" />
                  Kişisel Verileri Silme (Ayrı İşlem)
                </div>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Yalnızca aktif profilde (<strong className="text-[var(--text)]">{data.user.portfolioLabel}</strong>) işlem yapar; diğer portföy ve profiller etkilenmez.
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  {confirmDanger === "clear_user" ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={resetting}
                        onClick={() => handleReset("clear_user")}
                        className="flex-1 rounded-xl bg-[var(--negative)] px-3 py-2.5 text-xs font-semibold text-white"
                      >
                        Evet, Eklediğim {data.user.userRecordCount} Kaydı Sil
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDanger(null)}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-xs font-medium text-[var(--muted)]"
                      >
                        Vazgeç
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={resetting || data.user.userRecordCount === 0}
                      onClick={() => setConfirmDanger("clear_user")}
                      className="flex items-center justify-center gap-2 rounded-xl border border-[var(--negative)]/40 bg-[var(--surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--negative)] hover:bg-[var(--negative-bg)] disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Sadece Benim Eklediğim Verileri Sil ({data.user.userRecordCount})
                    </button>
                  )}

                  {confirmDanger === "clear_all" ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={resetting}
                        onClick={() => handleReset("clear_all")}
                        className="flex-1 rounded-xl bg-[var(--negative)] px-3 py-2.5 text-xs font-semibold text-white"
                      >
                        Evet, Bu Profili Tamamen Boşalt
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDanger(null)}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-xs font-medium text-[var(--muted)]"
                      >
                        Vazgeç
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={resetting}
                      onClick={() => setConfirmDanger("clear_all")}
                      className="flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--negative)]"
                    >
                      Bu Profildeki Her Şeyi Sıfırla (Örnek + Kişisel)
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {modalTab === "SECURITY" && (
            <div className="space-y-4">
              <form
                onSubmit={handleChangePassword}
                className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
                  <KeyRound className="h-4 w-4 text-[var(--accent)]" />
                  Erişim Şifresi / PIN Değiştir
                </div>
                <p className="text-xs text-[var(--muted)]">
                  Şifreyi değiştirdiğinizde bu cihaz açık kalır, diğer tüm cihazlardaki oturumlar güvenlik için kapatılır.
                </p>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-[var(--muted)]">
                    Mevcut Şifre
                  </span>
                  <input
                    required
                    type="password"
                    autoComplete="current-password"
                    value={currentPass}
                    onChange={(e) => setCurrentPass(e.target.value)}
                    placeholder="Şu anki şifreniz"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)]"
                  />
                </label>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-[var(--muted)]">
                      Yeni Şifre (en az 4 karakter)
                    </span>
                    <input
                      required
                      type="password"
                      minLength={4}
                      autoComplete="new-password"
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      placeholder="Yeni şifre veya PIN"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)]"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-[var(--muted)]">
                      Yeni Şifre (Tekrar)
                    </span>
                    <input
                      required
                      type="password"
                      minLength={4}
                      autoComplete="new-password"
                      value={confirmNewPass}
                      onChange={(e) => setConfirmNewPass(e.target.value)}
                      placeholder="Tekrar yazın"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)]"
                    />
                  </label>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={savingPass}
                    className="bakiye-cta rounded-full px-5 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    {savingPass ? "Güncelleniyor..." : "Şifreyi Güncelle"}
                  </button>
                </div>
              </form>

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
                <div>
                  <div className="text-xs font-semibold text-[var(--text)]">
                    Oturumu Kilitle
                  </div>
                  <div className="mt-0.5 text-[11.5px] text-[var(--muted)]">
                    Bu cihazdan çıkış yapıp giriş ekranına döner
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--negative)]/40 bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--negative)] hover:bg-[var(--negative-bg)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Çıkış Yap
                </button>
              </div>
            </div>
          )}
        </div>
      </ModalFrame>

      {/* Toast Pill */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-[150] -translate-x-1/2 rounded-full px-4 py-2.5 text-xs font-semibold text-white shadow-xl lg:bottom-6"
          style={{
            background: toast.tone === "error" ? "var(--negative)" : "var(--hero-start)",
            border: "1px solid rgba(255,255,255,0.16)",
          }}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
