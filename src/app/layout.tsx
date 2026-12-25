import type { Metadata, Viewport } from "next";
import { displayFont, bodyFont, monoFont } from "./fonts";
import { getBootstrapData } from "@/lib/dashboard";
import { getActiveUserId } from "@/lib/session";
import { verifyActiveSession } from "@/lib/auth";
import { BakiyeProvider } from "@/components/BakiyeProvider";
import { BakiyeShell } from "@/components/BakiyeShell";
import { LoginScreen } from "@/components/LoginScreen";
import { Motion } from "@/components/Motion";
import "./globals.css";

export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://127.0.0.1:4400";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Bakiye | Kişisel Finans ve Portföy Merkezi",
    template: "%s | Bakiye",
  },
  description:
    "BIST, ABD hisseleri, kripto, TEFAS fonları, banka nakitleri, bütçe, taksit ve kumbara hedeflerini tek ekranda yönetin.",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icon-dark.svg", type: "image/svg+xml" }],
  },
  alternates: { canonical: "./" },
  openGraph: {
    type: "website",
    locale: "tr_TR",
    siteName: "Bakiye",
    title: "Bakiye | Kişisel Finans ve Portföy Merkezi",
    description:
      "BIST, ABD hisseleri, kripto, TEFAS fonları, bütçe, taksit ve kumbara hedefleriniz tek ekranda.",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Bakiye | Kişisel Finans ve Portföy Merkezi",
    description:
      "Çoklu piyasa portföy, bütçe, taksit ve kumbara takibi için kişisel finans merkezi.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#E7E6F0" },
    { media: "(prefers-color-scheme: dark)", color: "#070A13" },
  ],
};

// Runs before first paint: applies saved theme/privacy and motion flags with zero flash
const prePaintScript = `(function(){try{var d=document.documentElement;d.classList.add('js');if(!matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('motion');var t=localStorage.getItem('bakiye-theme');d.dataset.theme=(t==='lavanta'||t==='indigo'||t==='gece')?t:'lavanta';if(localStorage.getItem('bakiye-privacy')==='true')d.dataset.privacy='true';}catch(e){}})();`;

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Bakiye",
  applicationCategory: "FinanceApplication",
  operatingSystem: "Web",
  inLanguage: "tr-TR",
  url: SITE_URL,
  description:
    "BIST, ABD hisseleri, kripto, TEFAS fonları, banka nakitleri, bütçe, taksit ve kumbara hedeflerini tek ekranda yöneten kişisel finans uygulaması.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isAuthed = await verifyActiveSession();
  const initialData = isAuthed
    ? await getBootstrapData(await getActiveUserId())
    : null;

  return (
    <html
      lang="tr"
      data-theme="lavanta"
      className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: prePaintScript }} />
      </head>
      <body>
        {isAuthed && initialData ? (
          <>
            <a className="skip-link" href="#main">
              İçeriğe geç
            </a>
            <div id="route-bar" aria-hidden="true" />
            <BakiyeProvider initialData={initialData}>
              <BakiyeShell>{children}</BakiyeShell>
            </BakiyeProvider>
            <Motion />
          </>
        ) : (
          <LoginScreen />
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      </body>
    </html>
  );
}
