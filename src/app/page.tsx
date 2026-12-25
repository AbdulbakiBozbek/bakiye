import type { Metadata } from "next";
import { OverviewView } from "@/components/views/OverviewView";

export const metadata: Metadata = {
  title: { absolute: "Genel Bakış | Bakiye" },
  description:
    "Toplam net varlığınızı, günlük kâr ve zararınızı, serbest nakdinizi, portföy performansınızı ve varlık dağılımınızı tek bakışta izleyin.",
};

export default function HomePage() {
  return <OverviewView />;
}
