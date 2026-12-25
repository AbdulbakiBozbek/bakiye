import type { Metadata } from "next";
import { KumbaraView } from "@/components/views/KumbaraView";

export const metadata: Metadata = {
  title: "Kumbara & Hedefler",
  description:
    "Acil durum fonu, tatil veya istek listesi hedeflerinize tek tıkla para aktarın, birikim ilerlemenizi ve tamamlanan hedeflerinizi görün.",
};

export default function KumbaraPage() {
  return <KumbaraView />;
}
