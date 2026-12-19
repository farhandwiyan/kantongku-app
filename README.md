<div align="center">

# Kantongku

**Aplikasi pelacak keuangan pribadi (*personal finance tracker*) berbasis web yang terintegrasi dengan AI & Model Context Protocol (MCP).**

Catat pemasukan dan pengeluaran, pindai struk otomatis, buat grafik wawasan dinamis, konsultasi dengan asisten keuangan AI (*Fina*), dan hubungkan data keuanganmu langsung ke aplikasi AI eksternal melalui MCP.

<p>
  <img src="https://img.shields.io/badge/Next.js-16.2.6-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19.2.4-149ECA?style=for-the-badge&logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL_%2B_pgvector-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Google_Gemini-GenAI_SDK-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Google Gemini" />
  <img src="https://img.shields.io/badge/MCP-Server_Enabled-111827?style=for-the-badge&logo=modelcontextprotocol&logoColor=white" alt="MCP Server" />
</p>

<p>
  <a href="#fitur-utama">Fitur</a> •
  <a href="#mcp-server-model-context-protocol">MCP Server</a> •
  <a href="#model-ai-yang-digunakan">Model AI</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#struktur-folder">Struktur Folder</a> •
  <a href="#cara-menjalankan-secara-lokal">Instalasi</a> •
  <a href="#skrip-yang-tersedia">Skrip</a>
</p>

</div>

---

## Fitur Utama

### 1. Autentikasi, Profil & Keamanan Akun
- **Registrasi & Login** (`/auth/register`, `/auth/login`): Pendaftaran akun (nama lengkap, email, nomor telepon, kata sandi) dan masuk menggunakan Supabase Auth.
- **Verifikasi Email Callback** (`/auth/callback`): Penukaran kode autentikasi sesi dari tautan verifikasi email.
- **Manajemen Profil & Keamanan** (`/dashboard/profile`): Ubah informasi akun (*Account Information*) dan kata sandi (*Security Settings*), lengkap dengan info akun aktif & tombol *Sign Out* di sidebar.
- **Proteksi Rute Otomatis** (`src/proxy.ts` & `src/lib/supabase/proxy.ts`): Mengarahkan pengguna yang belum login ke `/auth/login` saat mengakses `/dashboard/*`, dan mengarahkan pengguna yang sudah login ke `/dashboard` saat membuka `/auth/*`.
- **Row Level Security (RLS) Per Pengguna**: Isolasi data berbasis `auth.uid() = user_id` pada tabel `transactions` dan `chat_sessions` di Supabase.

### 2. Dashboard Keuangan (`/dashboard`)
- **Ringkasan Saldo (*Balance Card*)**: Menampilkan total **Saving** (tabungan bersih), **Income** (pemasukan), dan **Expenses** (pengeluaran) dalam format Rupiah (IDR).
- **AI Wizard Input (Teks & Suara)**: Kolom input pintar di Dashboard dan halaman Transaksi. Mendukung perintah bahasa alami maupun rekaman suara (`MediaRecorder`) untuk menambah, mengubah, atau menghapus transaksi secara otomatis.
- **Generative AI Insight (Grafik Dinamis)**: Menghasilkan visualisasi **Bar Chart** atau **Pie Chart** secara otomatis dari riwayat transaksi berdasarkan permintaan pengguna.
- **One-Click Financial Audit *(Supabase Remote MCP)***: Fitur pembelajaran pada branch `kantongku-with-mcp-supabase` yang menghubungkan Gemini ke Supabase Remote MCP (`read_only=true&features=database`) dengan guardrail validasi SQL per `user_id` untuk menghasilkan skor kesehatan keuangan (`0–100`), perbandingan cashflow antar periode, breakdown kategori, temuan anomali/pola, rekomendasi penghematan, serta inspektor query SQL.

### 3. Manajemen Transaksi (`/dashboard/transaction`)
- **CRUD Transaksi Lengkap**: Tambah, lihat, ubah (*Update Dialog*), dan hapus (*Delete Dialog*) transaksi dengan validasi skema Zod.
- **8 Kategori Bawaan**: `Food & Drink`, `Shopping`, `Housing`, `Transportation`, `Entertainment`, `Salary`, `Education`, dan `Others`.
- **Pencarian & Paginasi**: Pencarian deskripsi (*debounced search*), navigasi halaman (*pagination*), serta pilihan jumlah baris (`1`, `10`, `20`, `50`, `100`).
- **Pemindai Struk Multimodal (*Receipt Scanner*)**: Unggah atau *drag & drop* berkas **PDF, gambar, audio, maupun video** (maks. 5 MB) untuk mengekstrak nominal, tipe, kategori, tanggal, dan deskripsi langsung ke formulir.
- **Embedding Otomatis**: Setiap transaksi yang dibuat atau diperbarui otomatis dikonversi menjadi vektor *embedding* **768 dimensi** di `pgvector` untuk pencarian semantik.

### 4. AI Financial Advisor Chatbot (*Fina*)
- Dapat diakses dari seluruh halaman dashboard melalui tombol mengambang di pojok kanan bawah (*Drawer*).
- **Mode Personal *(default)***: Menganalisis data transaksi pribadi pengguna menggunakan *Multi-Turn Function Calling* (`get_transaction`) dan pencarian vektor Supabase (`match_transactions`).
- **Mode General**: Konsultasi keuangan umum (dana darurat, tabungan, utang, investasi) dengan bahasa Indonesia yang santai, sopan, dan profesional.
- **Riwayat & Persistensi Sesi Chat**: Percakapan tersimpan otomatis di tabel `chat_sessions` (lengkap dengan tampilan *Chat History*, *New Chat*, highlight sesi aktif, dan dialog konfirmasi hapus sesi).
- **Streaming & Thinking Mode**: Jawaban tampil *real-time* dalam format Markdown, dilengkapi tombol *toggle* **Thinking Mode** untuk melihat alur berpikir AI dalam komponen *Collapsible*.
- **Safety Settings**: Penyaringan konten berbahaya dari Google GenAI pada seluruh fungsi percakapan.

---

## MCP Server (Model Context Protocol)

Kantongku menyediakan **MCP Server** (`kantongku-app-mcp` `v1.0.0`) agar aplikasi AI eksternal (seperti **Claude Desktop**, **Cursor**, **Antigravity**, atau **MCP Inspector**) dapat terhubung langsung untuk memeriksa saldo, mengelola transaksi (tambah, lihat, ubah, hapus), dan melakukan pencarian semantik.

```mermaid
flowchart LR
  Client["AI Client / MCP Inspector"]
  Client -->|"STDIO (Lokal)"| Stdio["src/mcp/index.ts"]
  Client -->|"Streamable HTTP (/mcp)"| Http["src/app/mcp/route.ts"]
  Stdio --> Server["createMcpServer (src/mcp/server.ts)"]
  Http --> Server
  Server --> Tools["tools.ts (9 Tools)"]
  Server --> Resources["resources.ts (2 Resources)"]
  Server --> Prompts["prompts.ts (1 Prompt)"]
  Tools --> McpClient["src/mcp/client.ts"]
  Resources --> McpClient
  McpClient --> Supabase[("Supabase Auth, DB & pgvector")]
  McpClient --> Gemini["Gemini Embedding 2"]
```

### Mode Transport yang Didukung

| Transport | Entry Point | Keterangan |
| :--- | :--- | :--- |
| **Streamable HTTP** | `src/app/mcp/route.ts` (`/mcp`) | Endpoint Next.js (`GET`, `POST`, `DELETE`) bersifat *stateless* (`sessionIdGenerator: undefined`, `enableJsonResponse: true`) menggunakan `WebStandardStreamableHTTPServerTransport`. Cocok untuk akses jarak jauh/deployment. |
| **STDIO** | `src/mcp/index.ts` | Berjalan sebagai proses lokal via `StdioServerTransport` (memuat `.env.local` dan `.env` melalui `dotenv`). Cocok untuk integrasi desktop lokal tanpa perlu server HTTP. |

### Daftar MCP Tools (`src/mcp/tools.ts`)

| Tool | Parameter | Deskripsi |
| :--- | :--- | :--- |
| `login` | `email` *(wajib)*, `password` *(wajib)* | Masuk ke akun Kantongku via Supabase Auth untuk mengaktifkan sesi MCP. |
| `logout` | — | Keluar dan menghapus sesi MCP aktif. |
| `get_auth_status` | — | Mengecek status autentikasi sesi MCP saat ini. |
| `get_balance_summary` | — | Mengambil ringkasan total pemasukan (`totalIncome`), pengeluaran (`totalExpense`), dan tabungan bersih (`savings`). |
| `get_transactions` | `search?`, `category?`, `type?` (`income` \| `expense`), `page?` *(default: `1`)*, `limit?` *(default: `10`, maks: `100`)* | Mengambil daftar transaksi dengan filter kata kunci, kategori, tipe, dan paginasi. |
| `semantic_search_transactions` | `query` *(wajib)*, `limit?` *(default: `10`, maks: `50`)* | Mencari transaksi secara semantik menggunakan *vector embedding* (`match_threshold: 0.6`). Otomatis *fallback* ke pencarian teks `getTransactions` jika embedding tidak tersedia. |
| `create_transactions` | `amount` *(wajib)*, `category` *(wajib)*, `type` *(wajib: `income` \| `expense`)*, `date` *(wajib: `YYYY-MM-DD`)*, `description` *(wajib)* | Menambahkan transaksi pemasukan atau pengeluaran baru lengkap dengan pembuatan *vector embedding* otomatis. |
| `update_transactions` | `id` *(wajib: UUID)*, `amount?`, `category?`, `type?` (`income` \| `expense`), `date?` (`YYYY-MM-DD`), `description?` | Memperbarui data transaksi milik pengguna secara parsial berdasarkan UUID beserta pembaruan *vector embedding*. |
| `delete_transactions` | `id` *(wajib: UUID)* | Menghapus transaksi milik pengguna dari riwayat keuangan berdasarkan UUID. |

### Daftar MCP Resources (`src/mcp/resources.ts`)

| Resource | URI | MIME Type | Deskripsi |
| :--- | :--- | :--- | :--- |
| `balance` | `kantongku://balance` | `application/json` | Mengembalikan ringkasan saldo terkini (`totalIncome`, `totalExpense`, `savings`). |
| `recent-transactions` | `kantongku://transactions/recent` | `application/json` | Mengembalikan daftar 10 transaksi terbaru milik pengguna. |

### Daftar MCP Prompts (`src/mcp/prompts.ts`)

| Prompt | Parameter | Deskripsi |
| :--- | :--- | :--- |
| `kantongku-health-check` | `focus?` *(opsional, misal: `food spending`, `savings goal`, `entertainment`)* | Template prompt untuk mengaudit kondisi keuangan pengguna menggunakan `get_balance_summary` dan `get_transactions` serta memberikan 3 tips penghematan yang terstruktur. |

### Menguji MCP Server dengan MCP Inspector

**1. Via Streamable HTTP**
```bash
# Terminal 1 — jalankan server Next.js
npm run dev

# Terminal 2 — buka MCP Inspector
npm run test-mcp
```
Di UI Inspector, pastikan **Transport Type** diset ke **Streamable HTTP** dengan URL `http://localhost:3000/mcp`, lalu klik **Connect**.

**2. Via STDIO**
```bash
npm run test-mcp:stdio
```

> [!TIP]
> Karena transport STDIO hanya menerima JSON-RPC murni pada `stdout`, pastikan tidak ada output banner `npm` yang ikut tercetak. Jika muncul error parsing JSON di Inspector, ubah **Command** menjadi `npx` dan **Arguments** menjadi `tsx src/mcp/index.ts` (atau jalankan `npm` dengan argumen `run --silent mcp`).

---

## Model AI yang Digunakan

Kantongku memanfaatkan SDK `@google/genai` dengan pemilihan model yang disesuaikan untuk masing-masing fitur:

| Fitur | Fungsi & Lokasi File | Model AI | Peran / Kapabilitas |
| :--- | :--- | :--- | :--- |
| **AI Financial Advisor Chatbot** *(General & Personal)* | `handleChat`, `generalChat`, `handleChatStreaming` (`src/features/ai/chat.ts`) | `gemini-3.5-flash` | Respons *streaming*, riwayat *multi-turn*, *Thinking Mode*, *Safety Settings*, dan *Function Calling* (`get_transaction`). |
| **AI Wizard Input** *(Teks & Suara)* | `handleWizardInput`, `handleWizardTools` (`src/features/ai/wizard.ts`) | `gemini-3.5-flash` | Memproses input teks dan audio (*inlineData*) untuk eksekusi CRUD transaksi dengan *Multi-Turn Function Calling*. |
| **Generative AI Insight** *(Bar & Pie Chart)* | `generateChart` (`src/features/ai/generative-content.ts`) | `gemini-3.5-flash` | Menganalisis transaksi relevan dan menghasilkan JSON terstruktur (*responseSchema*) untuk grafik. |
| **One-Click Financial Audit** *(Supabase Remote MCP)* | `generateFinancialAudit` (`src/features/ai/audit.ts`) | `gemini-3.5-flash` | *Multi-turn* agregasi SQL read-only via Supabase Remote MCP (`execute_sql`) + sintesis laporan JSON terstruktur (*responseSchema*). |
| **Pemindai Struk** *(Receipt Scanner)* | `extractReceiptData` (`src/features/ai/multimodal.ts`) | `gemini-3.5-flash-lite` | Ekstraksi data transaksi cepat dari berkas multimodal (PDF, gambar, audio, video). |
| **Vector Embedding & Pencarian Semantik** | `generateEmbedding`, `findEmbedding` (`src/features/ai/embedding.ts`), `generateEmbeddingMCP` (`src/mcp/client.ts`) | `gemini-embedding-2` | Menghasilkan vektor berdimensi `768` untuk `pgvector` dan dicocokkan melalui RPC `match_transactions`. |

---

## Tech Stack

| Kategori | Teknologi |
| :--- | :--- |
| **Framework & Bahasa** | **Next.js 16.2.6** (App Router, Turbopack, Server Actions, Proxy convention, React Compiler), **React 19.2.4**, **TypeScript 5** |
| **Styling & UI** | **Tailwind CSS v4**, **tw-animate-css**, **Shadcn UI**, **Radix UI** (Dialog, Select, Collapsible, Popover, Sidebar, Table, Toggle, Tooltip, dll.), **Vaul** (Drawer), **Lucide React**, **Recharts**, **React Markdown**, **Sonner** |
| **State, Form & Validasi** | **TanStack React Query v5**, **React Hook Form**, **@hookform/resolvers**, **Zod v4**, **date-fns**, **react-day-picker** |
| **Backend, DB & AI** | **Supabase** (`@supabase/supabase-js`, `@supabase/ssr` — PostgreSQL, Auth, RLS, `pgvector`), **Google GenAI SDK** (`@google/genai`) |
| **MCP & Tooling** | **@modelcontextprotocol/sdk**, **@modelcontextprotocol/inspector**, **dotenv**, **tsx** |

---

## Struktur Folder

<details>
<summary>Klik untuk melihat struktur direktori lengkap</summary>

```text
kantongku-app/
├── migrations/                                 # Skrip SQL inisialisasi basis data Supabase
│   ├── 1.setup-db.sql                          # Skema tabel transactions, ekstensi vector, & kebijakan RLS
│   ├── 2.setup-vector.sql                      # Fungsi RPC match_transactions untuk pencarian vektor
│   ├── 3.auth-permission.sql                   # Kebijakan RLS per pengguna pada tabel transactions
│   └── 4.setup-session.sql                     # Skema tabel chat_sessions & kebijakan RLS per pengguna
├── public/                                     # Aset statis publik
├── src/
│   ├── proxy.ts                                # Konvensi Proxy Next.js 16 (pengganti middleware)
│   ├── app/                                    # Next.js App Router
│   │   ├── globals.css                         # Konfigurasi Tailwind v4, tema warna, & utility .response-ai
│   │   ├── layout.tsx                          # Root layout (Font, QueryProvider, TooltipProvider, Toaster)
│   │   ├── page.tsx                            # Halaman landing utama
│   │   ├── auth/                               # Rute autentikasi
│   │   │   ├── callback/route.ts               # Route handler callback verifikasi email Supabase
│   │   │   ├── login/page.tsx                  # Halaman login
│   │   │   └── register/page.tsx               # Halaman registrasi
│   │   ├── mcp/                                # Endpoint MCP Streamable HTTP
│   │   │   └── route.ts                        # Handler GET, POST, DELETE untuk /mcp
│   │   └── dashboard/                          # Rute dashboard (terproteksi autentikasi)
│   │       ├── layout.tsx                      # Layout dashboard (AppSidebar & ChatBotDrawer)
│   │       ├── page.tsx                        # Halaman utama dashboard
│   │       ├── _components/                    # Komponen khusus dashboard
│   │       │   ├── balance-card.tsx            # Kartu ringkasan Saving, Income, dan Expenses
│   │       │   ├── chatbot-drawer.tsx          # Drawer chatbot AI (riwayat sesi, streaming, thinking, mode)
│   │       │   ├── chatbot-textarea.tsx        # Input pesan chat, toggle thinking, & pemilih mode
│   │       │   ├── dashboard-content.tsx       # Kontainer konten dashboard & query ringkasan saldo
│   │       │   ├── delete-chat-session-dialog.tsx # Dialog konfirmasi hapus sesi chat
│   │       │   ├── file-dropzone-input.tsx     # Komponen drag & drop pemindai struk multimodal
│   │       │   ├── financial-audit-card.tsx    # Kartu One-Click Financial Audit via Supabase Remote MCP
│   │       │   ├── generative-content.tsx      # Komponen pembuat grafik AI (Bar & Pie Chart)
│   │       │   └── wizard-input.tsx            # Input AI Wizard (teks & perekam suara)
│   │       ├── profile/                        # Rute manajemen profil & keamanan akun
│   │       │   └── page.tsx                    # Halaman ubah info akun & kata sandi
│   │       └── transaction/                    # Rute manajemen transaksi
│   │           ├── page.tsx                    # Halaman daftar transaksi
│   │           └── _components/                # Komponen khusus transaksi
│   │               ├── create-transaction-card.tsx   # Form tambah transaksi & pemindai struk
│   │               ├── delete-transaction-dialog.tsx # Dialog konfirmasi hapus transaksi
│   │               ├── transaction-table.tsx         # Tabel transaksi, pencarian, & paginasi
│   │               ├── transaction.tsx               # Kontainer halaman transaksi
│   │               └── update-transaction-dialog.tsx # Dialog ubah transaksi
│   ├── components/
│   │   ├── layout/
│   │   │   └── app-sidebar.tsx                 # Navigasi sidebar aplikasi, info akun, & logout
│   │   └── ui/                                 # Komponen UI reusable (Shadcn UI)
│   ├── config/
│   │   └── environment.ts                      # Pengelolaan variabel lingkungan (env)
│   ├── constants/
│   │   └── transaction-constant.ts             # Daftar kategori & skema Zod transaksi
│   ├── features/                               # Logika bisnis & Server Actions
│   │   ├── ai/                                 # Modul layanan AI (Gemini)
│   │   │   ├── audit.ts                        # Server action One-Click Financial Audit via Supabase Remote MCP
│   │   │   ├── chat.ts                         # Chatbot & CRUD sesi chat (streaming + function calling)
│   │   │   ├── embedding.ts                    # Pembuatan embedding & pencarian vektor Supabase
│   │   │   ├── function-transaction.ts         # Deklarasi tool/function Gemini untuk CRUD transaksi
│   │   │   ├── generative-content.ts           # Generasi data grafik berbasis AI
│   │   │   ├── instance.ts                     # Inisialisasi klien GoogleGenAI
│   │   │   ├── multimodal.ts                   # Ekstraksi data struk dari file multimodal
│   │   │   └── wizard.ts                       # AI Wizard input & multi-turn function calling
│   │   ├── auth/
│   │   │   └── action.ts                       # Server actions registrasi, login, profil, & data user
│   │   └── transaction/
│   │       └── action.ts                       # Server actions CRUD transaksi & ringkasan saldo
│   ├── hooks/
│   │   └── use-mobile.ts                       # Hook deteksi tampilan perangkat seluler
│   ├── lib/
│   │   ├── utils.ts                            # Fungsi utilitas (cn, format mata uang convertToIDR)
│   │   └── supabase/                           # Konfigurasi klien Supabase (browser, server, & proxy)
│   ├── mcp/                                    # Modul Model Context Protocol (MCP) Server
│   │   ├── client.ts                           # Klien auth sesi MCP, CRUD & query transaksi, serta embedding semantik
│   │   ├── index.ts                            # Entry point MCP Server transport STDIO
│   │   ├── prompts.ts                          # Registrasi MCP prompt (kantongku-health-check)
│   │   ├── resources.ts                        # Registrasi MCP resources (balance & recent-transactions)
│   │   ├── server.ts                           # Inisialisasi instance McpServer (kantongku-app-mcp)
│   │   └── tools.ts                            # Registrasi 9 MCP tools (auth, saldo, CRUD transaksi, semantic search)
│   ├── providers/
│   │   └── query-client.tsx                    # Provider TanStack React Query
│   └── types/                                  # Definisi tipe TypeScript global
│       ├── ai.d.ts                             # Tipe Conversation & ChatSession
│       ├── audit.d.ts                          # Tipe AuditPeriod & FinancialAuditReport
│       ├── auth.d.ts                           # Tipe User & UserUpdated
│       └── transaction.d.ts                    # Tipe Transaction & TransactionUpdate
├── .env.example                                # Contoh konfigurasi variabel lingkungan
├── components.json                             # Konfigurasi Shadcn UI
├── next.config.ts                              # Konfigurasi Next.js (React Compiler & bodySizeLimit 5 MB)
└── package.json                                # Daftar dependensi dan skrip npm
```

</details>

---

## Cara Menjalankan Secara Lokal

### 1. Prasyarat
- **Node.js** versi 20 atau lebih baru
- Akun **Supabase** (PostgreSQL + `pgvector` dan Supabase Auth)
- **Google Gemini API Key** dari Google AI Studio

### 2. Clone & Instalasi Dependensi
```bash
git clone https://github.com/farhandwiyan/kantongku-app.git
cd kantongku-app
npm install
```

### 3. Konfigurasi Variabel Lingkungan
Salin berkas `.env.example` menjadi `.env.local`, lalu isi kredensial Anda:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-or-anon-key>
GOOGLE_GEN_AI_API_KEY=<google-gemini-api-key>
SUPABASE_PAT=<scoped-read-only-supabase-pat>
```

> [!TIP]
> Untuk `SUPABASE_PAT`, buat **Scoped Personal Access Token** di **Supabase Dashboard → Account Settings → Access Tokens** yang dibatasi hanya untuk proyek Kantongku dengan permission **Database: Read** (read-only).

### 4. Migrasi Basis Data Supabase
Jalankan skrip SQL berikut secara berurutan melalui **SQL Editor** di dashboard Supabase:

1. `migrations/1.setup-db.sql` — Membuat ekstensi `vector`, tabel `transactions`, dan kebijakan RLS awal.
2. `migrations/2.setup-vector.sql` — Membuat fungsi RPC `match_transactions` untuk pencarian kemiripan vektor.
3. `migrations/3.auth-permission.sql` — Mengatur kebijakan RLS per pengguna pada tabel `transactions`.
4. `migrations/4.setup-session.sql` — Membuat tabel `chat_sessions` beserta kebijakan RLS per pengguna.

### 5. Jalankan Server Pengembangan
```bash
npm run dev
```
Buka [http://localhost:3000](http://localhost:3000) di peramban Anda.

---

## Skrip yang Tersedia

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server pengembangan Next.js (Turbopack) |
| `npm run build` | Membangun aplikasi untuk produksi |
| `npm run start` | Menjalankan hasil build produksi |
| `npm run lint` | Memeriksa kualitas kode menggunakan ESLint |
| `npm run mcp` | Menjalankan MCP Server secara lokal via transport **STDIO** (`tsx src/mcp/index.ts`) |
| `npm run test-mcp` | Membuka MCP Inspector untuk endpoint **Streamable HTTP** (`http://localhost:3000/mcp`) |
| `npm run test-mcp:stdio` | Membuka MCP Inspector untuk menguji MCP Server via **STDIO** |
