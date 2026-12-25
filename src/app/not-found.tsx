"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { AuraCanvas } from "@/components/AuraCanvas";
import { useBakiye } from "@/components/BakiyeProvider";

export default function NotFound() {
  const { theme } = useBakiye();

  useEffect(() => {
    document.title = "Sayfa Bulunamadı | Bakiye";
  }, []);

  return (
    <div className="flex min-h-[70vh] items-center justify-center py-10">
      <section className="aura-card relative w-full max-w-xl p-8 text-center sm:p-12">
        <AuraCanvas theme={theme} momentum={1} seed={4.04} />
        <div className="relative z-10 flex flex-col items-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-mono-num text-xs font-semibold text-white/90">
            <Compass className="h-3.5 w-3.5" />
            404 · Denge Dışı Hesap
          </span>
          <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Aradığınız sayfa bulunamadı
          </h1>
          <p className="mt-3 max-w-md text-sm text-white/75">
            Bu bağlantı taşınmış ya da hiç oluşturulmamış olabilir. Portföyünüz ve bütçeniz Genel
            Bakış ekranında güvende.
          </p>
          <Link
            href="/"
            className="group mt-7 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#171530] shadow-md transition-all duration-250 hover:-translate-y-0.5 hover:bg-[#E3DFFF] hover:shadow-xl active:scale-95"
          >
            <ArrowLeft className="h-4 w-4 transition-transform duration-250 group-hover:-translate-x-1" />
            Genel Bakışa Dön
          </Link>
        </div>
      </section>
    </div>
  );
}
