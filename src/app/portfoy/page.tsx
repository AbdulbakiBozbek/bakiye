import type { Metadata } from "next";
import { PortfolioView } from "@/components/views/PortfolioView";

export const metadata: Metadata = {
  title: "Portföyüm",
  description:
    "BIST, ABD hisseleri, kripto, TEFAS fonları ve banka nakitlerinizi kategoriye veya kuruma göre gruplayarak canlı kâr ve zarar takibi yapın.",
};

export default function PortfolioPage() {
  return <PortfolioView />;
}
