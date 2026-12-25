"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  ArrowUpRight,
  ArrowDownLeft,
  TrendingDown,
  PiggyBank,
  CreditCard,
  Trash2,
  Pencil,
  LineChart,
} from "lucide-react";
import { useBakiye } from "../BakiyeProvider";
import { AuraCanvas } from "../AuraCanvas";
import { AnimatedMoney } from "../AnimatedMoney";
import { BentoSpotlightCard } from "../BentoSpotlightCard";
import { MobileAuraHeader } from "../MobileAuraHeader";
import { ModalFrame } from "../ModalFrame";
import { mutateJson, parseTrNumber } from "@/lib/client-api";
import {
  KIND_LABELS,
  convertCurrency,
  formatDayTimeTR,
  type TransactionKind,
} from "@/lib/format";

type FilterGroup = "ALL" | "TRADE" | "INCOME" | "EXPENSE" | "KUMBARA";

export function TransactionsView() {
  const { data, currency, theme, refreshData, notify } = useBakiye();
  const usdTry = data.market.usdTry;

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterGroup>("ALL");
  const [instFilter, setInstFilter] = useState("ALL");

  // Edit transaction state
  const [editingTx, setEditingTx] = useState<null | {
    id: string;
    title: string;
    category: string;
    amount: string;
    note: string;
  }>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr-TR");
    return data.transactions.filter((tx) => {
      if (instFilter !== "ALL" && tx.institutionId !== instFilter) return false;
      if (filter === "TRADE" && tx.kind !== "ALIM" && tx.kind !== "SATIM") return false;
      if (filter === "INCOME" && tx.kind !== "GELIR" && tx.kind !== "TEMETTU") return false;
      if (filter === "EXPENSE" && tx.kind !== "GIDER" && tx.kind !== "TAKSIT_ODEME") return false;
      if (filter === "KUMBARA" && tx.kind !== "KUMBARA_AKTARIM") return false;
      if (q) {
        const hay = `${tx.title} ${tx.category} ${tx.symbol ?? ""} ${tx.institutionName ?? ""} ${tx.note ?? ""}`.toLocaleLowerCase("tr-TR");
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.transactions, query, filter, instFilter]);

  const { inflowTRY, outflowTRY, netTRY } = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    for (const tx of filtered) {
      if (tx.kind === "GELIR" || tx.kind === "TEMETTU" || tx.kind === "SATIM") {
        inflow += tx.amountTRY;
      } else {
        outflow += tx.amountTRY;
      }
    }
    return { inflowTRY: inflow, outflowTRY: outflow, netTRY: inflow - outflow };
  }, [filtered]);

  const netVal = convertCurrency(netTRY, "TRY", currency, usdTry);
  const inflowVal = convertCurrency(inflowTRY, "TRY", currency, usdTry);
  const outflowVal = convertCurrency(outflowTRY, "TRY", currency, usdTry);

  const handleDelete = async (id: string) => {
    try {
      await mutateJson(
        `/api/transactions?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
        "İşlem silinemedi"
      );
      await refreshData(false);
      notify("İşlem kaydı silindi");
    } catch (err) {
      notify(err instanceof Error ? err.message : "İşlem silinemedi", "error");
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    setSavingEdit(true);
    try {
      await mutateJson(
        "/api/transactions",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingTx.id,
            title: editingTx.title,
            category: editingTx.category,
            amount: parseTrNumber(editingTx.amount),
            note: editingTx.note,
          }),
        },
        "İşlem güncellenemedi"
      );
      await refreshData(false);
      notify("İşlem güncellendi");
      setEditingTx(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : "İşlem güncellenemedi", "error");
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* MOBILE AURA SUMMARY */}
      <MobileAuraHeader
        title="Net Nakit Akışı"
        subtitle={`${filtered.length} işlem listeleniyor`}
        amount={netVal}
        signed
        badgeText={netTRY >= 0 ? "Pozitif akış" : "Yatırım & çıkış ağırlıklı"}
        badgePositive={netTRY >= 0}
        seed={6.1}
        footer={
          <div className="flex items-center justify-between text-xs text-white/85">
            <span>Giriş / Çıkış özeti</span>
            <Link
              href="/analiz"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-[11.5px] font-semibold text-white"
            >
              <LineChart className="h-3.5 w-3.5" />
              Analiz
            </Link>
          </div>
        }
      />

      {/* DESKTOP HEADER (single <h1> on page; clean 24px breathing room; top bar has primary CTA) */}
      <div
        data-reveal
        data-intro
        className="mobile-sr-only flex flex-wrap items-end justify-between gap-3"
      >
        <div>
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
            MERKEZİ HAREKET DEFTERİ
          </p>
          <h1 className="mt-1 font-display text-[28px] font-bold tracking-[-0.03em] text-[var(--text)]">
            İşlem Geçmişi
          </h1>
        </div>
        <p className="text-[13px] text-[var(--muted)]">
          Satır içi düzenleme, arama ve kurum bazlı filtreleme
        </p>
      </div>

      {/* DESKTOP 3 SUMMARY KPI CARDS */}
      <section aria-label="Nakit akışı özeti" className="hidden gap-4 lg:grid lg:grid-cols-3">
        <article data-reveal data-intro className="aura-card flex flex-col justify-between p-5">
          <AuraCanvas theme={theme} momentum={netTRY} seed={6.2} />
          <div className="relative z-10 flex items-start justify-between">
            <span className="text-[13px] font-medium text-white/80">Net Nakit Akışı</span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 font-mono-num text-[11.5px] font-semibold text-white">
              {filtered.length} işlem
            </span>
          </div>
          <div className="relative z-10 mt-5">
            <AnimatedMoney
              value={netVal}
              currency={currency}
              signed
              className="font-display text-[clamp(1.4rem,1.85vw,1.9rem)] font-bold leading-none text-white"
            />
            <p className="mt-2.5 text-xs text-white/75">Seçili filtrelere göre net bakiye akışı</p>
          </div>
        </article>

        <BentoSpotlightCard data-reveal data-intro className="flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-[13px] font-medium text-[var(--muted)]">Toplam Giriş</span>
            <span
              className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold"
              style={{ backgroundColor: "var(--positive-bg)", color: "var(--positive)" }}
            >
              Gelir & Satım
            </span>
          </div>
          <div className="mt-5">
            <AnimatedMoney
              value={inflowVal}
              currency={currency}
              signed
              className="font-display text-[clamp(1.3rem,1.7vw,1.75rem)] font-bold leading-none text-[var(--positive)]"
            />
            <p className="mt-2.5 text-xs text-[var(--muted)]">Maaş, temettü, ek gelir ve satışlar</p>
          </div>
        </BentoSpotlightCard>

        <BentoSpotlightCard data-reveal data-intro className="flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-[13px] font-medium text-[var(--muted)]">
              Toplam Çıkış & Yatırım
            </span>
            <span
              className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold"
              style={{ backgroundColor: "var(--negative-bg)", color: "var(--negative)" }}
            >
              Gider & Alım
            </span>
          </div>
          <div className="mt-5">
            <AnimatedMoney
              value={-outflowVal}
              currency={currency}
              signed
              className="font-display text-[clamp(1.3rem,1.7vw,1.75rem)] font-bold leading-none text-[var(--text)]"
            />
            <p className="mt-2.5 text-xs text-[var(--muted)]">
              Yatırım alımları, taksit, sabit gider ve kumbara
            </p>
          </div>
        </BentoSpotlightCard>
      </section>

      {/* SEARCH + FILTER BAR */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="İşlem, sembol, kurum veya not ara..."
            aria-label="İşlem geçmişinde ara"
            className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-4 text-sm text-[var(--text)] placeholder:text-[var(--muted)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="no-scrollbar scroll-fade-x flex items-center gap-1.5 overflow-x-auto pb-0.5 pr-6 sm:pr-0">
            {(
              [
                { id: "ALL", label: "Tümü" },
                { id: "TRADE", label: "Alım / Satım" },
                { id: "INCOME", label: "Gelir" },
                { id: "EXPENSE", label: "Gider & Taksit" },
                { id: "KUMBARA", label: "Kumbara" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                  filter === f.id
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <select
            value={instFilter}
            onChange={(e) => setInstFilter(e.target.value)}
            aria-label="Kuruma göre filtrele"
            className="bakiye-select rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text)]"
          >
            <option value="ALL">Tüm Kurumlar</option>
            {data.institutions.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* CHRONOLOGICAL BORDERLESS HAIRLINE LEDGER */}
      <section aria-label="Kronolojik işlem listesi">
        {filtered.length === 0 ? (
          <div className="border-t border-[var(--border)] py-12 text-center text-sm text-[var(--muted)]">
            Aramanızla eşleşen işlem bulunamadı.
          </div>
        ) : (
          <ul className="editorial-list border-t border-[var(--border-strong)]" role="list">
            {filtered.map((tx) => {
              const isInflow =
                tx.kind === "GELIR" || tx.kind === "TEMETTU" || tx.kind === "SATIM";
              const converted = convertCurrency(tx.amountTRY, "TRY", currency, usdTry);
              const signedAmount = isInflow ? converted : -converted;

              const iconMeta =
                tx.kind === "KUMBARA_AKTARIM"
                  ? { icon: PiggyBank, bg: "var(--accent-soft)", color: "var(--accent)" }
                  : tx.kind === "TAKSIT_ODEME"
                  ? { icon: CreditCard, bg: "var(--warning-bg)", color: "var(--warning)" }
                  : tx.kind === "ALIM" || tx.kind === "SATIM"
                  ? { icon: ArrowUpRight, bg: "var(--accent-soft)", color: "var(--accent)" }
                  : isInflow
                  ? { icon: ArrowDownLeft, bg: "var(--positive-bg)", color: "var(--positive)" }
                  : { icon: TrendingDown, bg: "var(--negative-bg)", color: "var(--negative)" };

              const Icon = iconMeta.icon;

              return (
                <li
                  key={tx.id}
                  className="editorial-row flex flex-col gap-2.5 px-2 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-3"
                >
                  <div className="flex min-w-0 flex-1 items-start justify-between gap-3 sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]"
                        style={{ backgroundColor: iconMeta.bg, color: iconMeta.color }}
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display text-[14.5px] font-semibold leading-snug text-[var(--text)]">
                            {tx.title}
                          </span>
                          <span className="hidden rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--muted)] sm:inline-block">
                            {KIND_LABELS[tx.kind as TransactionKind] ?? tx.kind}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--muted)]">
                          {tx.institutionName ? `${tx.institutionName} · ` : ""}
                          {tx.category}
                          {tx.note ? ` · ${tx.note}` : ""}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <AnimatedMoney
                        value={signedAmount}
                        currency={currency}
                        signed
                        className="text-[14.5px] font-bold"
                      />
                      <div className="mt-0.5 text-[11px] tabular-nums text-[var(--muted)]">
                        {formatDayTimeTR(tx.date)}
                      </div>
                    </div>
                  </div>

                  {/* Mobile Compact Action Bar + Desktop Inline Actions */}
                  <div className="flex items-center justify-between border-t border-[var(--border)]/60 pt-2 sm:justify-end sm:border-0 sm:pt-0">
                    <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--muted)] sm:hidden">
                      {KIND_LABELS[tx.kind as TransactionKind] ?? tx.kind}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingTx({
                            id: tx.id,
                            title: tx.title,
                            category: tx.category,
                            amount: String(tx.amount),
                            note: tx.note ?? "",
                          })
                        }
                        aria-label={`${tx.title} işlemini düzenle`}
                        className="ghost-pill flex h-9 items-center gap-1 rounded-full px-2.5 text-xs text-[var(--muted)] sm:w-9 sm:justify-center sm:px-0"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span className="sm:hidden">Düzenle</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tx.id)}
                        aria-label={`${tx.title} işlemini sil`}
                        className="ghost-pill flex h-9 items-center gap-1 rounded-full px-2.5 text-xs text-[var(--muted)] hover:text-[var(--negative)] sm:w-9 sm:justify-center sm:px-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span className="sm:hidden">Sil</span>
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* INLINE EDIT TRANSACTION MODAL (ModalFrame) */}
      <ModalFrame
        open={Boolean(editingTx)}
        onClose={() => setEditingTx(null)}
        titleId="edit-tx-title"
        maxWidthClass="max-w-[440px]"
        title="İşlemi Düzenle"
      >
        {editingTx && (
          <form onSubmit={handleSaveEdit} className="space-y-3.5">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Başlık</span>
              <input
                required
                value={editingTx.title}
                onChange={(e) => setEditingTx({ ...editingTx, title: e.target.value })}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Kategori</span>
                <input
                  required
                  value={editingTx.category}
                  onChange={(e) => setEditingTx({ ...editingTx, category: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Tutar</span>
                <input
                  required
                  type="number"
                  step="any"
                  min="0.01"
                  value={editingTx.amount}
                  onChange={(e) => setEditingTx({ ...editingTx, amount: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Not</span>
              <input
                value={editingTx.note}
                onChange={(e) => setEditingTx({ ...editingTx, note: e.target.value })}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="ghost-pill rounded-full px-4 py-2 text-sm text-[var(--muted)]"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="bakiye-cta rounded-full px-5 py-2 text-sm font-semibold"
              >
                {savingEdit ? "Kaydediliyor..." : "Güncelle"}
              </button>
            </div>
          </form>
        )}
      </ModalFrame>
    </div>
  );
}
