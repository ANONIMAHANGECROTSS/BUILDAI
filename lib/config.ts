// BUILDAI — konfigurasi klien.
// Publishable key Supabase memang boleh ada di sisi klien (by design).
export const SUPABASE_URL = "https://yvrwaqfoqaowvitzmrjs.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_YGPGAeD0HAp8IF0CFotWjg_pTmPnRHM";

// Secret untuk menandatangani JWT sesi (demo-grade, satu klien).
// Ganti + pindahkan ke server jika dipakai produksi sungguhan.
export const JWT_SECRET = "buildai-voidalpha-session-secret-v1";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 hari — biar "ingat"

export const TOKEN_KEY = "buildai.session";
export const TEMP_CHECKPOINT_KEY = "buildai.voidalpha.temp-checkpoint";

export const APP_NAME = "BUILDAI";
export const MODEL_NAME = "VoidAlpha";
