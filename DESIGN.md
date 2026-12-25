# Bakiye — Design System & Creative Direction (`DESIGN.md`)

## Phase 0: Brief
- **Subject:** **Bakiye** — Turkish personal finance, multi-market investment portfolio (BIST, US equities, Crypto, TEFAS funds, bank cash), budget & installment tracker, savings goals (Kumbara), financial analytics, and transaction ledger web application.
- **Audience:** Daily mobile-first individual investor & budget manager (quick glances, privacy in public, rapid `+` transaction entry) + desktop deep-analysis user.
- **Job:** Deliver immediate 3-second clarity over net worth, P/L, free monthly cash, and upcoming installments, while letting the owner record trades, income/expenses, installments, and kumbara transfers with automatic average-cost recalculation and live market pricing.
- **Language:** 100% natural Turkish (`tr-TR`), tabular figures everywhere (`₺1.248.620,40`, `$5.244,00`, `%18,4`).
- **Stack:** Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + Prisma ORM (SQLite, `userId`-ready multi-user schema) + GSAP + Lenis + OGL WebGL + Recharts + React Bits.
  - *Why Next.js:* Full-stack application with Prisma database persistence, live server-cached market price API routes (`/api/prices`), CRUD endpoints, App Router transitions, and PWA responsiveness.
- **Honest Assumptions / Sample Data:** Pre-seeded with realistic Turkish sample accounts (Midas, İş Bankası, Garanti BBVA, Binance TR, Enpara) and sample transactions clearly labeled as `Örnek Veri`, with a one-click **Sıfırla & Kendi Verilerinle Başla** and **Örnek Verileri Yükle** switch.

---

## Phase 1: Concept Exploration (3 Territories)

| Dimension | A. Işık Dengesi / Luminous Equilibrium (Name + Physics) | B. Kasa Diyaframı / Vault Aperture (Material) | C. Kırılma Prizması / Asset Prism (Formal) |
| :--- | :--- | :--- | :--- |
| **Idea** | *Bakiye* means balance: deep indigo Aura lenses (Hero Net Worth & Donut Allocation) glow gently with live OGL shader light driven by portfolio momentum and pointer motion, anchored into quiet matte editorial ledgers. | Precision mechanical aperture shutters dial open over balances and click closed when privacy mode engages. | Every asset class is a refractive faceted prism that shifts its facet angle with market performance. |
| **Anchor** | The literal Turkish word *Bakiye* (balance/remainder) + the Stitch design's dramatic contrast between matte Lavanta Gri surfaces and deep indigo-violet Hero/Donut cards. | Traditional bank vault dials (could fit any banking app). | Geometric prism visuals (could fit any crypto/NFT showcase). |
| **Signature Moment** | Live OGL Ambient Aura shader inside the Hero Net Worth & Donut Allocation cards (idle breathing + pointer parallax + momentum hue shift), paired with interactive Donut-to-Glass-Row sync and rolling tabular currency transitions. | Rotating aperture mask over balances on load and privacy toggle. | 3D tilted prism cards per asset. |
| **Motion Verb** | *Settle & illuminate* (`expo.out` calm arrival, subtle specular light sweep, crisp sliding pills). | *Click & lock* (mechanical detents). | *Refract & tilt* (3D parallax). |
| **Screenshot Frame** | Desktop Genel Bakış: single-line Aura Net Worth KPI + smooth area curve + dark Aura Donut with translucent glass rows + hairline ledgers below. | Vault dial mid-opening over total balance. | Floating 3D cards on dark field. |
| **Scores (O / F / Fe / P↓)** | **4 / 5 / 5 / 2** | 3 / 3 / 4 / 4 | 3 / 2 / 3 / 5 |

**Selected Concept: A — Işık Dengesi (Luminous Equilibrium)**, stealing the clean **Privacy Iris Veil** detail from B for the `👁️` balance-hiding button.

### Concept Card
```text
Idea:        Bakiye presents your complete multi-currency balance sheet as a calm matte editorial ledger illuminated by living deep-indigo Aura lenses that breathe with portfolio momentum.
Metaphor:    An observatory balance instrument: luminous twilight indigo optics (Hero Net Worth, Donut Allocation, Mobile Aura cards) inlaid into tactile matte lavender or obsidian stone (hairline 1px tables).
Signature:   Live OGL WebGL Aura Field inside Hero & Donut cards (on GSAP's single clock: gentle idle drift + pointer parallax + momentum tint) synced with interactive Donut segment/glass-row highlighting and rolling tabular currency/theme morphing.
Emotion:     Calm command within 3 seconds — immediate certainty of net worth, zero clutter, unmistakably bespoke craft.
Motion verb: Settle and illuminate (expo.out 0.65s settles, power3.out 0.3s tactile feedback, sliding pill thumbs, pointer-reactive bento specular sheen).
Screenshot:  Genel Bakış desktop poster frame: crisp 4-card bento header (Aura Net Worth single-line), interactive smooth area chart with dark callout pill, luminous Aura Donut card with 4 glass rows, and borderless hairline Son İşlemler + Kumbara Özeti below.
```

---

## Phase 2: Art Direction System

### 1. Locked 3-Theme Palette System (Indigo-Violet Family — zero pure `#FFFFFF` in Light Mode)
- **Açık — Lavanta Gri (`data-theme="lavanta"`, default):**
  - `--bg: #E7E6F0` | `--surface: #F1F0F7` | `--surface-2: #DDDCE9` | `--border: rgba(30, 27, 75, 0.09)`
  - `--text: #171530` | `--muted: #5C587A` | `--accent: #4338CA` | `--accent-soft: #E3DFFF`
  - `--hero-start: #11132E` | `--hero-mid: #271E61` | `--hero-end: #5A3194`
  - `--positive: #047857` (`#D1FAE5` pill) | `--negative: #BE123C` (`#FFE4E6` pill) | `--warning: #B45309` (`#FEF3C7` pill)
- **Ara — Küllü İndigo (`data-theme="indigo"`):**
  - `--bg: #232536` | `--surface: #2C2F45` | `--surface-2: #363A54` | `--border: rgba(216, 212, 242, 0.13)`
  - `--text: #F0EEF8` | `--muted: #ADAAC6` | `--accent: #B4A0FA` | `--accent-soft: rgba(180, 160, 250, 0.16)`
  - `--hero-start: #1F213B` | `--hero-mid: #3A2E75` | `--hero-end: #6D42A3`
  - `--positive: #6EE7B7` | `--negative: #FDA4AF` | `--warning: #FCD34D`
- **Koyu — Obsidian Gece (`data-theme="gece"`):**
  - `--bg: #070A13` | `--surface: #0E1322` | `--surface-2: #151C31` | `--border: rgba(148, 163, 184, 0.12)`
  - `--text: #F8FAFC` | `--muted: #8896AE` | `--accent: #A78BFA` | `--accent-soft: rgba(167, 139, 250, 0.16)`
  - `--hero-start: #090D1D` | `--hero-mid: #1F1854` | `--hero-end: #582B9E`
  - `--positive: #34D399` | `--negative: #F87171` | `--warning: #FBBF24`

### 2. Typography (Self-hosted via `next/font/google`, full Turkish diacritic support)
- **Display / Headings (`--f-display`):** `Plus Jakarta Sans` (500, 600, 700, 800) — tight tracking (`-0.03em` display, `-0.02em` headings).
- **UI / Body (`--f-body`):** `Instrument Sans` (400, 500, 600, 700) — crisp reading clarity at 14–16px.
- **Data / Tickers / Ratios (`--f-mono`):** `Red Hat Mono` (500, 600) — live market ticker bar, `4/12` installment ratios, FX rates.
- **Mandatory:** `font-variant-numeric: tabular-nums` on every monetary figure, percentage, date, and ratio.

### 3. Hybrid Layout & Grid System
- **Desktop (`>= 1024px`):** Fixed 240px `--surface` left rail (`Genel Bakış`, `Portföyüm`, `Bütçe & Taksit`, `Kumbara`, `Analiz`, `İşlemler`, Theme 3-pill switcher, User/Demo control) + fluid main column (`max-w-[1440px]`). Single-row top bar with live market ticker strip + pinned right controls (`₺ TRY / $ USD`, `👁️`, `+ İşlem Ekle`).
- **Mobile (`< 1024px`, designed specifically for 390px):** Top Aura summary card (`rounded-[20px]`), horizontal snap filter/category rails, touch-composed 1-column hairline rows (`>= 44px` tap targets), and fixed bottom navigation (`Özet`, `Portföy`, elevated circular center `+` FAB `-mt-5`, `Bütçe`, `Kumbara`) with safe-area padding + header shortcuts to `Analiz`, `İşlemler`, Theme, Currency, and Privacy.
- **Hybrid Rule ("Kutu içinde kutu yok"):**
  - *Bento Cards (`rounded-[20px]`):* Top 4 KPI strip (with wider `1.28fr` Hero Aura Net Worth card so numbers never wrap), Performance Chart card, Hero-gradient Donut Allocation card (with `bg-white/10` glass rows), Mobile Aura top cards.
  - *Borderless Hairline Editorial Lists (`1px divide-y` on canvas `--bg`):* Asset holdings list, Recent Transactions, Transaction Ledger, Active Installments, Fixed/Planned Expenses, Kumbara Goals & Archive.

### 4. Motion Language & Micro-Interactions
- **Single Clock:** `gsap.ticker` drives Lenis (desktop smooth scroll), OGL Aura `uTime` & lagged pointer uniform, and page transitions. Disabled cleanly under `prefers-reduced-motion`.
- **Per-Role Treatments (consistent across every page):**
  - *Primary CTAs (`+ İşlem Ekle`, `+ Para Aktar`, `+` FAB):* Directional radial sheen/fill (`data-fill`) + subtle magnetic lean on fine pointer + crisp `scale(0.96)` press.
  - *Nav links (Desktop Sidebar & Mobile Bottom Bar):* Sliding tonal pill + icon spring shift + left accent rail draw.
  - *Bento KPI cards:* React Bits `SpotlightCard` radial specular wash tracking pointer + crisp `translateY(-2px)` lift.
  - *Editorial hairline rows:* Left indigo 2px indicator draw + warm tonal row wash + trailing action reveal.
  - *Route transitions:* Continuous smooth tonal curtain + content settle (`expo.out`, 0.45s — snappy for a daily finance tool, never sluggish).
  - *Numbers:* Smooth rolling numeric interpolation (`CountUp` / tabular tween) on mount, currency switch (`₺ TRY` ↔ `$ USD`), and timeframe change.

### 5. Genericness Test
- *Question:* Would a generic AI output land here?
- *Changes made to beat generic output:*
  1. Replaced generic white SaaS cards on `#F8FAFC` with the exact Stitch **Lavanta Gri** (`#E7E6F0` / `#F1F0F7`) + **Küllü İndigo** + **Obsidian Gece** tonal family.
  2. Replaced uniform card-inside-card lists with true **Hybrid Bento + Hairline Editorial** hierarchy.
  3. Replaced static CSS gradients on Hero & Donut cards with a live, pointer-responsive **OGL WebGL Aura Shader** + synchronized Donut-to-Glass-Row hover/tap interaction.
  4. Fixed Stitch's two layout flaws: prevented `₺1.248.620,40` wrapping via `1.28fr` Hero track + fluid `clamp()`, and kept the desktop top bar strictly single-row.

### 6. ASCII Wireframe (`Genel Bakış` — Desktop & Mobile 390px)
```text
DESKTOP (1440px)
+------------+------------------------------------------------------------------+
|  Bakiye    | [• BIST Açık] BIST 100 · USD/TRY · S&P 500 · BTC | [₺|$] [👁] [+]|
|            +------------------------------------------------------------------+
| • G.Bakış  | FİNANSAL ÖZET · 23 ARALIK 2026                                   |
|   Portföy  | İyi akşamlar, Baki                   Canlı kurla güncelleniyor   |
|   Bütçe    +------------------+--------------+--------------+-----------------+
|   Kumbara  | [AURA GL HERO]   | Kâr / Zarar  | Serbest Nakit| Taksit & Sabit  |
|   Analiz   | ₺1.248.620,40    | +₺194.280,00 | ₺92.450,00   | ₺28.400,00      |
|   İşlemler +------------------+--------------+--------------+-----------------+
|            | Portföy Performansı [1G..Tümü]  | [AURA GL DONUT] Varlık Dağılım |
|            |    ___/‾‾\___/‾‾‾•              |     (  TOPLAM  )               |
|            |   /              \              |   [glass row: BIST     42,0%]  |
| [Lav|İnd|G]|  /                \             |   [glass row: ABD      26,0%]  |
| [BK Baki ] +---------------------------------+--------------------------------+
|            | Son İşlemler (hairline, no box) | Kumbara Özeti (hairline)       |
|            | ─────────────────────────────── | ────────────────────────────── |
+------------+---------------------------------+--------------------------------+

MOBILE (390px)
+-----------------------------------+
| [AURA GL CARD: rounded-20]        |
| Genel Bakış     [₺TRY] [Tema] [👁]|
| ₺1.248.620,40         +2,14% ↗    |
+-----------------------------------+
| [Kâr/Zarar]       [Serbest Nakit] |
+-----------------------------------+
| [Performans Grafiği · 1G 1A 6A 1Y]|
+-----------------------------------+
| [Varlık Dağılımı — Kompakt Aura]  |
+-----------------------------------+
| Son İşlemler (1px hairline rows)  |
+-----------------------------------+
| Özet | Portföy | (+) | Bütçe | K. |  <-- Fixed bottom bar + safe-area
+-----------------------------------+
```
