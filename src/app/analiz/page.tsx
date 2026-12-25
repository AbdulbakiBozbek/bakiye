import type { Metadata } from "next";
import { AnalyticsView } from "@/components/views/AnalyticsView";

export const metadata: Metadata = {
  title: "Analiz",
  description:
    "Varlık sınıfı ve kurum dağılımınızı, döviz ve TL ağırlığınızı, vadeli getiri kıyaslamalarını ve aylık tasarruf oranı trendinizi inceleyin.",
};

export default function AnalyticsPage() {
  return <AnalyticsView />;
}
