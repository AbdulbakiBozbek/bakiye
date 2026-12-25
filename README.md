# Bakiye

Kişisel finans, bütçe ve yatırım portföyünü tek bir yerden takip etmek için geliştirilmiş modern bir web uygulaması.

## Özellikler

- **Genel Bakış:** Toplam bakiye, varlık dağılımı (halka grafik) ve dönemlik performans özeti
- **Portföy Yönetimi:** BIST, ABD hisseleri, kripto, fon ve nakit varlıkların banka/aracı kurum bazlı takibi ve güncel fiyat desteği
- **İşlemler:** Alım, satım, gelir, gider, temettü, taksit ödemesi ve kumbara aktarımı kayıtları
- **Bütçe & Taksitler:** Aylık gelir, sabit/planlı gider kalemleri ve taksit takibi
- **Kumbara (Birikim Hedefleri):** Hedef belirleme ve hedefe yönelik birikim takibi
- **Analiz:** İnteraktif grafiklerle varlık ve harcama analizleri
- **Çoklu Para Birimi & Kurumlar:** TRY / USD desteği, banka, aracı kurum, kripto borsa ve cüzdan tanımlama
- **Gizlilik Modu & Giriş Koruması:** İsteğe bağlı tutar gizleme ve parola korumalı oturum yönetimi

## Kullanılan Teknolojiler

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS v4
- **Veritabanı & ORM:** PostgreSQL, Prisma
- **Grafik & Arayüz:** Recharts, Lucide React, GSAP, Lenis, OGL

## Kurulum ve Çalıştırma

1. Depoyu klonlayın:
   ```bash
   git clone https://github.com/AbdulbakiBozbek/bakiye.git
   cd bakiye
   ```

2. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```

3. Proje kök dizininde `.env` dosyası oluşturun ve veritabanı bağlantınızı tanımlayın:
   ```env
   DATABASE_URL="postgresql://KULLANICI:SIFRE@HOST:PORT/VERITABANI"
   ```

4. Prisma istemcisini ve veritabanı şemasını hazırlayın:
   ```bash
   npx prisma generate
   npx prisma db push
   ```

5. Geliştirme sunucusunu başlatın:
   ```bash
   npm run dev
   ```

Tarayıcıda `http://localhost:3000` adresini açın.

## Proje Yapısı

```text
prisma/            # Veritabanı şeması (Prisma)
public/            # Statik dosyalar ve ikonlar
src/
  app/             # Sayfalar ve API route'ları
    analiz/        # Analiz ekranı
    butce/         # Bütçe ve taksit ekranı
    giris/         # Giriş ekranı
    islemler/      # İşlem geçmişi
    kumbara/       # Birikim hedefleri
    portfoy/       # Portföy yönetimi
    api/           # Backend API uç noktaları
  components/      # Arayüz bileşenleri ve grafikler
  lib/             # Yardımcı fonksiyonlar, oturum ve fiyat servisleri
```
