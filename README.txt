========================================================================
CHRONOVA - AI-Powered Daily Life & Time Optimization
Submission for YCWC 2026 (Young Coder World Cup)
Theme: AI for Daily Life
========================================================================

1. OVERVIEW
Chronova adalah platform asisten manajemen waktu dan rutinitas harian cerdas. 
Aplikasi ini memanfaatkan kecerdasan buatan (AI) untuk menganalisis pola 
aktivitas harian pengguna, memberikan rekomendasi penjadwalan yang realistis, 
serta membantu mengoptimalkan produktivitas tanpa memicu burnout.

2. ARCHITECTURE & TECH STACK
Chronova dibangun dengan pendekatan modern, ultra-ringan, dan berkinerja tinggi:
- Frontend : Vanilla HTML5, CSS3 (Custom Component System via chronova-ui), Vanilla JavaScript.
- Backend  : Cloudflare Workers (Serverless Edge Architecture).
- AI Engine: Integrated LLM Processing API via Edge Worker.

Mengapa Vanilla JS & Cloudflare Workers?
Kami memilih untuk tidak menggunakan framework berat (seperti React/Vue/Angular) 
maupun ketergantungan library node_modules yang membengkak. Hal ini memastikan:
- First Contentful Paint (FCP) super cepat (< 0.8 detik).
- Efisiensi memori yang sangat tinggi di sisi klien.
- Eksekusi AI di tingkat Edge (terdekat dengan pengguna) untuk latensi rendah.

3. KEY FEATURES (AI FOR DAILY LIFE)
- Smart Daily Scheduler: Mengatur jadwal harian otomatis berdasarkan tingkat energi & prioritas.
- Real-time AI Assistant: Responsif memberikan saran adaptif saat jadwal terganggu.
- Adaptive UX: Antarmuka yang bersih, intuitif, dan responsif di seluruh perangkat.

4. STRUCTURE
- index.html        : Halaman utama & antarmuka aplikasi
- style.css         : Styling utama & variabel tema
- chronova-ui.css   : Custom UI Component Library
- chronova-ui.js    : Logika komponen UI interaktif
- script.js         : Logika utama aplikasi & pengolah state lokal
- worker.js         : Backend Cloudflare Worker untuk API AI & CORS Handler
- wrangler.jsonc    : Konfigurasi deployment Cloudflare Workers

5. LOCAL SETUP
- Cukup buka `index.html` di browser web apa pun, atau gunakan Live Server.
- Untuk backend worker, jalankan `npx wrangler dev` pada lingkungan Cloudflare.

========================================================================
Developed with focus on Performance, Clean Code, and Real AI Utility.
Author : "Vincent William"