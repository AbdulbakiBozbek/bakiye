import type { Metadata } from "next";
import { BudgetView } from "@/components/views/BudgetView";

export const metadata: Metadata = {
  title: "Bütçe & Taksit",
  description:
    "Aylık gelirlerinizi, sabit ve planlı giderlerinizi, aktif kredi kartı taksitlerinizi ve bu ay kalan serbest nakdinizi planlayın.",
};

export default function BudgetPage() {
  return <BudgetView />;
}
