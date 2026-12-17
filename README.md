# Kantongku

**Kantongku** adalah aplikasi pelacak keuangan pribadi (*personal finance tracker*) berbasis web yang terintegrasi dengan kecerdasan buatan (AI). Aplikasi ini dirancang untuk membantu pengguna mencatat pemasukan dan pengeluaran, memindai struk transaksi secara otomatis, memvisualisasikan wawasan keuangan dalam bentuk grafik dinamis, serta berkonsultasi dengan asisten keuangan AI berbasis data transaksi pribadi.

---

## Fitur yang Tersedia

### 1. Autentikasi & Keamanan Akun
- **Registrasi & Login Pengguna** (`/auth/register` dan `/auth/login`): Pendaftaran akun baru (nama lengkap, email, nomor telepon, dan kata sandi) serta masuk menggunakan Supabase Auth.
- **Verifikasi Callback** (`/auth/callback`): Penanganan penukaran kode autentikasi sesi dari tautan verifikasi email.
- **Proteksi Rute Otomatis** (`src/proxy.ts` & `src/lib/supabase/proxy.ts`): Pengguna yang belum masuk akan otomatis diarahkan ke `/auth/login` saat mengakses `/dashboard/*`, dan pengguna yang sudah masuk akan diarahkan ke `/dashboard` saat membuka halaman `/auth/*`.
- **Row Level Security (RLS)**: Kebijakan akses basis data di PostgreSQL/Supabase untuk melindungi data transaksi pengguna.

### 2. Dashboard Keuangan (`/dashboard`)
- **Ringkasan Saldo (*Balance Card*)**: Menampilkan total **Saving** (tabungan bersih), **Income** (total pemasukan), dan **Expenses** (total pengeluaran) dalam format mata uang Rupiah (IDR).
- **AI Wizard Input (Teks & Suara)**: Kolom input pintar yang tersedia di Dashboard dan halaman Transaksi. Pengguna dapat mengetik perintah bahasa alami maupun merekam suara (*voice recording* via `MediaRecorder`) untuk menambah, mengubah, atau menghapus transaksi secara otomatis.
- **Generative AI Insight (Grafik Dinamis)**: Menghasilkan visualisasi grafik **Bar Chart** atau **Pie Chart** secara otomatis dari riwayat transaksi berdasarkan permintaan pengguna.

### 3. Manajemen Transaksi (`/dashboard/transaction`)
- **CRUD Transaksi Lengkap**: Menambah, melihat, mengubah (*Update Dialog*), dan menghapus (*Delete Dialog*) data transaksi dengan validasi formulir.
- **Pencarian & Paginasi**: Tabel transaksi dilengkapi pencarian berdasarkan deskripsi (*debounced search*), navigasi halaman (*pagination*), dan pengaturan jumlah baris per halaman (`1`, `10`, `20`, `50`, `100`).
- **Pemindai Struk Multimodal (*Receipt Scanner*)**: Mendukung unggah atau *drag & drop* file struk berformat **PDF, gambar, audio, maupun video** (maksimal 5 MB) untuk mengekstrak nominal, tipe, kategori, tanggal, serta deskripsi dan langsung mengisi formulir transaksi.
- **Embedding Otomatis**: Setiap transaksi yang dibuat atau diperbarui otomatis dikonversi menjadi vektor *embedding* (768 dimensi) dan disimpan di kolom `pgvector` untuk mendukung pencarian semantik AI.

### 4. AI Financial Advisor Chatbot (*Fina*)
- Dapat diakses dari seluruh halaman dashboard melalui tombol mengambang di pojok kanan bawah (*Drawer*).
- **Mode General**: Konsultasi keuangan umum (dana darurat, tabungan, pengelolaan utang, dan investasi) dengan bahasa Indonesia yang santai, sopan, dan profesional.
- **Mode Personal**: Analisis data keuangan pribadi pengguna secara langsung menggunakan *Multi-Turn Function Calling* (`get_transaction`) dan pencarian vektor Supabase (`match_transactions`).
- **Streaming & Thinking Mode**: Jawaban ditampilkan secara *real-time* (*streaming*), dirender dengan format Markdown yang rapi, serta dilengkapi tombol *toggle* **Thinking Mode** untuk menampilkan alur berpikir AI dalam komponen *Collapsible*.
- **Safety Settings**: Dilengkapi konfigurasi penyaringan konten berbahaya (*safety settings*) dari Google GenAI pada seluruh fungsi percakapan.

---

## Model AI yang Digunakan

Aplikasi ini memanfaatkan SDK `@google/genai` dengan pemilihan model yang disesuaikan untuk masing-masing fitur yang telah tersedia:

| Fitur | Fungsi & Lokasi File | Model AI | Peran / Kapabilitas |
| :--- | :--- | :--- | :--- |
| **AI Financial Advisor Chatbot** *(General & Personal)* | `handleChat`, `generalChat`, `handleChatStreaming` (`src/features/ai/chat.ts`) | `gemini-3.5-flash` | Respons *streaming*, riwayat percakapan *multi-turn*, *Thinking Mode*, *Safety Settings*, dan *Function Calling* (`get_transaction`). |
| **AI Wizard Input** *(Teks & Suara)* | `handleWizardInput`, `handleWizardTools` (`src/features/ai/wizard.ts`) | `gemini-3.5-flash` | Memproses input teks dan audio (*inlineData*) untuk eksekusi CRUD transaksi dengan *Multi-Turn Function Calling*. |
| **Generative AI Insight** *(Bar & Pie Chart)* | `generateChart` (`src/features/ai/generative-content.ts`) | `gemini-3.5-flash` | Menganalisis konteks transaksi relevan dan menghasilkan keluaran JSON terstruktur (*responseSchema*) untuk grafik. |
| **Pemindai Struk** *(Receipt Scanner)* | `extractReceiptData` (`src/features/ai/multimodal.ts`) | `gemini-3.5-flash-lite` | Ekstraksi data transaksi secara cepat dari berkas multimodal (PDF, gambar, audio, video). |
| **Vector Embedding & Pencarian Semantik** | `generateEmbedding`, `findEmbedding` (`src/features/ai/embedding.ts`) | `gemini-embedding-2` | Menghasilkan vektor berdimensi `768` untuk disimpan di `pgvector` dan dicocokkan melalui RPC `match_transactions`. |

---

## Tech Stack

### Framework & Bahasa
- **Next.js 16.2.6** (App Router, Turbopack, Server Actions, Proxy convention, React Compiler)
- **React 19.2.4** & **TypeScript 5**

### Styling & Komponen UI
- **Tailwind CSS v4** & **tw-animate-css**
- **Shadcn UI** & **Radix UI** (Dialog, Drawer via **Vaul**, Select, Collapsible, Popover, Sidebar, Table, Toggle, Tooltip, dll.)
- **Lucide React** (Ikon)
- **Recharts** (Visualisasi grafik Bar & Pie Chart)
- **React Markdown** (Rendering jawaban Markdown dari AI)
- **Sonner** (Notifikasi *toast*)

### State Management, Form & Validasi
- **TanStack React Query v5** (Manajemen *fetching*, mutasi, dan *caching* data)
- **React Hook Form** & **@hookform/resolvers**
- **Zod v4** (Validasi skema formulir dan validasi keluaran terstruktur AI)
- **date-fns** & **react-day-picker** (Pengolahan tanggal & *Date Picker*)

### Backend, Basis Data & AI
- **Supabase** (`@supabase/supabase-js`, `@supabase/ssr`) — PostgreSQL, Supabase Auth, Row Level Security (RLS), dan ekstensi **pgvector**
- **Google GenAI SDK** (`@google/genai`) — Integrasi model Gemini untuk *chat*, *function calling*, multimodal, *structured output*, dan *embedding*

---

## Struktur Folder

```text
kantongku-app/
├── migrations/                          # Skrip SQL inisialisasi basis data Supabase
│   ├── 1.setup-db.sql                   # Skema tabel transactions, ekstensi vector, & kebijakan RLS
│   ├── 2.setup-vector.sql               # Fungsi RPC match_transactions untuk pencarian vektor
│   ├── 3.auth-permission.sql            # Kebijakan RLS per pengguna pada tabel transactions
│   └── 4.setup-session.sql              # Skema tabel chat_sessions & kebijakan RLS per pengguna
├── public/                              # Aset statis publik
├── src/
│   ├── proxy.ts                         # Konvensi Proxy Next.js 16 (pengganti middleware)
│   ├── app/                             # Next.js App Router
│   │   ├── globals.css                  # Konfigurasi Tailwind v4, tema warna, & utility .response-ai
│   │   ├── layout.tsx                   # Root layout (Font, QueryProvider, TooltipProvider, Toaster)
│   │   ├── page.tsx                     # Halaman landing utama
│   │   ├── auth/                        # Rute autentikasi
│   │   │   ├── callback/route.ts        # Route handler callback verifikasi email Supabase
│   │   │   ├── login/page.tsx           # Halaman login
│   │   │   └── register/page.tsx        # Halaman registrasi
│   │   └── dashboard/                   # Rute dashboard (terproteksi autentikasi)
│   │       ├── layout.tsx               # Layout dashboard (AppSidebar & ChatBotDrawer)
│   │       ├── page.tsx                 # Halaman utama dashboard
│   │       ├── _components/             # Komponen khusus dashboard
│   │       │   ├── balance-card.tsx     # Kartu ringkasan Saving, Income, dan Expenses
│   │       │   ├── chatbot-drawer.tsx   # Drawer chatbot AI (streaming, thinking, mode chat)
│   │       │   ├── chatbot-textarea.tsx # Input pesan chat, toggle thinking, & pemilih mode
│   │       │   ├── dashboard-content.tsx# Kontainer konten dashboard & query ringkasan saldo
│   │       │   ├── file-dropzone-input.tsx # Komponen drag & drop pemindai struk multimodal
│   │       │   ├── generative-content.tsx  # Komponen pembuat grafik AI (Bar & Pie Chart)
│   │       │   └── wizard-input.tsx     # Input AI Wizard (teks & perekam suara)
│   │       ├── profile/                 # Rute manajemen profil & keamanan akun
│   │       │   └── page.tsx             # Halaman ubah info akun & kata sandi
│   │       └── transaction/             # Rute manajemen transaksi
│   │           ├── page.tsx             # Halaman daftar transaksi
│   │           └── _components/         # Komponen khusus transaksi
│   │               ├── create-transaction-card.tsx  # Form tambah transaksi & pemindai struk
│   │               ├── delete-transaction-dialog.tsx# Dialog konfirmasi hapus transaksi
│   │               ├── transaction-table.tsx        # Tabel transaksi, pencarian, & paginasi
│   │               ├── transaction.tsx              # Kontainer halaman transaksi
│   │               └── update-transaction-dialog.tsx# Dialog ubah transaksi
│   ├── components/
│   │   ├── layout/
│   │   │   └── app-sidebar.tsx          # Navigasi sidebar aplikasi, info akun, & logout
│   │   └── ui/                          # Komponen UI reusable (Shadcn UI)
│   ├── config/
│   │   └── environment.ts               # Pengelolaan variabel lingkungan (env)
│   ├── constants/
│   │   └── transaction-constant.ts      # Daftar kategori & skema Zod transaksi
│   ├── features/                        # Logika bisnis & Server Actions
│   │   ├── ai/                          # Modul layanan AI (Gemini)
│   │   │   ├── chat.ts                  # Chatbot General & Personal (streaming + function calling)
│   │   │   ├── embedding.ts             # Pembuatan embedding & pencarian vektor Supabase
│   │   │   ├── function-transaction.ts  # Deklarasi tool/function Gemini untuk CRUD transaksi
│   │   │   ├── generative-content.ts    # Generasi data grafik berbasis AI
│   │   │   ├── instance.ts              # Inisialisasi klien GoogleGenAI
│   │   │   ├── multimodal.ts            # Ekstraksi data struk dari file multimodal
│   │   │   └── wizard.ts                # AI Wizard input & multi-turn function calling
│   │   ├── auth/
│   │   │   └── action.ts                # Server actions registrasi, login, profil, & data user
│   │   └── transaction/
│   │       └── action.ts                # Server actions CRUD transaksi & ringkasan saldo
│   ├── hooks/
│   │   └── use-mobile.ts                # Hook deteksi tampilan perangkat seluler
│   ├── lib/
│   │   ├── utils.ts                     # Fungsi utilitas (cn, format mata uang convertToIDR)
│   │   └── supabase/                    # Konfigurasi klien Supabase (browser, server, & proxy)
│   ├── providers/
│   │   └── query-client.tsx             # Provider TanStack React Query
│   └── types/                           # Definisi tipe TypeScript global
│       ├── ai.d.ts                      # Tipe Conversation
│       ├── auth.d.ts                    # Tipe User & UserUpdated
│       └── transaction.d.ts             # Tipe Transaction
├── .env.example                         # Contoh konfigurasi variabel lingkungan
├── components.json                      # Konfigurasi Shadcn UI
├── next.config.ts                       # Konfigurasi Next.js (React Compiler & bodySizeLimit 5 MB)
└── package.json                         # Daftar dependensi dan skrip npm
```

---

## Cara Menjalankan Proyek Secara Lokal

### 1. Prasyarat
- **Node.js** versi 20 atau lebih baru
- Akun **Supabase** (untuk basis data PostgreSQL + `pgvector` dan autentikasi)
- **Google Gemini API Key** (dari Google AI Studio)

### 2. Instalasi Dependensi
```bash
git clone https://github.com/farhandwiyan/kantongku-app.git
cd kantongku-app
npm install
```

### 3. Konfigurasi Variabel Lingkungan
Salin berkas `.env.example` menjadi `.env.local`, lalu isi nilai kredensial Anda:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-or-anon-key>
GOOGLE_GEN_AI_API_KEY=<google-gemini-api-key>
```

### 4. Migrasi Basis Data Supabase
Jalankan skrip SQL berikut secara berurutan melalui **SQL Editor** di dashboard Supabase Anda:
1. `migrations/1.setup-db.sql` — Membuat ekstensi `vector`, tabel `transactions`, dan kebijakan RLS.
2. `migrations/2.setup-vector.sql` — Membuat fungsi RPC `match_transactions` untuk pencarian kemiripan vektor.
3. `migrations/3.auth-permission.sql` — Mengatur kebijakan RLS per pengguna pada tabel `transactions`.
4. `migrations/4.setup-session.sql` — Membuat tabel `chat_sessions` beserta kebijakan RLS per pengguna.

### 5. Menjalankan Server Pengembangan
```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) pada peramban Anda.

---

## Skrip yang Tersedia

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server pengembangan Next.js (Turbopack) |
| `npm run build` | Membangun aplikasi untuk produksi |
| `npm run start` | Menjalankan hasil build produksi |
| `npm run lint` | Memeriksa kualitas kode menggunakan ESLint |
