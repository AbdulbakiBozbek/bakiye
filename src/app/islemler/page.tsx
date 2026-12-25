import type { Metadata } from "next";
import { TransactionsView } from "@/components/views/TransactionsView";

export const metadata: Metadata = {
  title: "İşlem Geçmişi",
  description:
    "Tüm alım, satım, gelir, gider, taksit ödemesi ve kumbara aktarımlarınızı arayın, filtreleyin, satır içinde düzenleyin veya silin.",
};

export default function TransactionsPage() {
  return <TransactionsView />;
}
