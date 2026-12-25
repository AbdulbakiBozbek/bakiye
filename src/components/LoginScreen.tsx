"use client";

import React, { useEffect, useState } from "react";
import { Lock, Eye, EyeOff, ShieldCheck, ArrowRight, Loader2 } from "lucide-react";
import { BakiyeLogo, type BakiyeTheme } from "./BakiyeLogo";

export function LoginScreen({ nextPath }: { nextPath?: string }) {
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uiTheme, setUiTheme] = useState<BakiyeTheme>("lavanta");

  useEffect(() => {
    const sync = () => {
      const attr = document.documentElement.getAttribute("data-theme");
      if (attr === "gece" || attr === "indigo" || attr === "lavanta") {
        setUiTheme(attr);
      }
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => obs.disconnect();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError("Lütfen şifrenizi girin");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, remember }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Şifre hatalı");
        setLoading(false);
        return;
      }

      // Full reload so Server Components hydrate cleanly with the authenticated session
      const target =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/";
      window.location.assign(target);
    } catch {
      setError("Bağlantı hatası. Lütfen tekrar deneyin.");
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-[var(--bg)] px-4 py-10 text-[var(--text)]">
      {/* Ambient Aura Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[620px] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{ background: "var(--hero-gradient)" }}
      />

      <main className="relative z-10 w-full max-w-[420px]">
        <div className="rounded-[28px] border border-[var(--border-strong)] bg-[var(--surface)] p-6 shadow-2xl sm:p-8">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center">
            <div className="flex flex-col items-center gap-3">
              <BakiyeLogo
                variant="badge"
                theme={uiTheme === "lavanta" ? "gece" : "lavanta"}
                height={56}
                className="rounded-[14px] shadow-lg"
              />
              <BakiyeLogo variant="wordmark" height={38} />
            </div>

            <h1 className="sr-only">Bakiye Giriş</h1>

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent)]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Kişisel Kasa Korumalı
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-[var(--muted)]">
              Portföy, nakit ve bütçe verilerinizi görüntülemek için şifrenizi girin.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                Erişim Şifresi / PIN
              </span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  autoFocus
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Şifrenizi girin"
                  className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] py-3 pl-10 pr-11 text-[16px] font-medium text-[var(--text)] outline-none transition-colors focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? "Şifreyi gizle" : "Şifreyi göster"}
                  className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--text)]"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 select-none">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--accent)]"
              />
              <span className="text-xs text-[var(--muted)]">
                Bu cihazda 30 gün boyunca oturumu açık tut
              </span>
            </label>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--negative)]/30 bg-[var(--negative-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--negative)]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="bakiye-cta flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-semibold disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Doğrulanıyor...
                </>
              ) : (
                <>
                  Kasayı Aç
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-[11px] text-[var(--muted)]">
            Giriş yaptıktan sonra şifrenizi Profil &amp; Ayarlar menüsünden istediğiniz zaman değiştirebilirsiniz.
          </p>
        </div>
      </main>
    </div>
  );
}
