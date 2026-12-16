# BUILDAI — VoidAlpha Training Console

Website React (Next.js 16) untuk **melatih model AI sungguhan dari browser**. Bukan dummy:
VoidAlpha adalah neural network char-level (embedding → tanh hidden → softmax) yang dilatih
dengan **backpropagation + optimizer Adam asli** di Web Worker, jadi UI tetap mulus 60fps.

Stack: Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Supabase (Postgres + REST) ·
JWT HS256 (WebCrypto) · Web Worker training engine.

## Fitur

- **Login** — akun disimpan di database Supabase (RPC `fn_login`, RLS aktif).
  Sesi JWT HS256 disimpan di browser dan diingat 7 hari.
- **TERMINAL** — log pelatihan real-time: epoch, step, loss train/val, learning rate,
  kecepatan (contoh/detik), kurva loss, dan **tombol ON/OFF** untuk menjalankan/menjeda latihan.
- **CHAT** — mengobrol dengan VoidAlpha hasil training (sampling dari bobot checkpoint,
  bukan template). Syarat: sudah pernah **save**.
- **SAVE** — simpan checkpoint **total** (ke database Supabase) atau **sementara**
  (localStorage). Model tetap training setelah save.

## Setup

```bash
npm install
npm run dev        # buka http://localhost:3000
```

1. Jalankan script SQL di Supabase (lihat `download/buildai_supabase.sql` atau chat) —
   membuat tabel `app_users` + `model_checkpoints`, RPC `fn_login`, dan akun seed.
2. Login: **Developer / ADMIN123**.
3. Biarkan VoidAlpha training di tab TERMINAL (makin lama, loss makin turun, chat makin
   koheren), lalu SAVE, lalu CHAT.

## Struktur

```
app/                 halaman (login + shell 3 tab)
components/          UI (TabBar, ikon SVG gaya iOS, view Terminal/Chat/Save)
lib/engine.ts       neural net + backprop + Adam (matematika asli)
lib/train.worker.ts worker pelatihan (log epoch/loss/val)
lib/trainer.ts       manager worker + fallback main-thread
lib/inference.ts    sampling jawaban dari checkpoint
lib/jwt.ts           JWT HS256 + sha256 password
lib/supabase.ts      klien database + RPC
```

## Catatan

- Arsitektur model: MLP char-level, konteks 8 token, embedding 16, hidden 192
  (± 30k parameter) — diukur, bukan angka hiasan.
- `loss (val)` dihitung dari 10% data terakhir yang **tidak pernah dilatih** — kalau naik,
  itu overfitting nyata, bukan bug.
- Credential Supabase memakai publishable key (memang boleh di klien). Secret JWT
  demo-grade — pindahkan ke server untuk produksi.
