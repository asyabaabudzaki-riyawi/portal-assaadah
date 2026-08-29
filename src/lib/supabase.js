import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const hasSupabaseConfig = Boolean(supabaseUrl && supabaseKey);

const createFallbackClient = () => ({
  auth: {
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({
      data: {
        subscription: { unsubscribe: () => {} },
      },
    }),
    signInWithPassword: async () => ({
      data: null,
      error: { message: "Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY." },
    }),
  },
  from: () => ({
    select: () => ({
      eq: () => ({
        maybeSingle: async () => ({ data: null, error: null }),
      }),
    }),
    insert: async () => ({ error: { message: "Supabase belum dikonfigurasi." } }),
    update: () => ({
      eq: async () => ({ error: { message: "Supabase belum dikonfigurasi." } }),
    }),
    delete: () => ({
      eq: async () => ({ error: { message: "Supabase belum dikonfigurasi." } }),
    }),
    order: () => ({
      then: () => ({ data: [], error: null }),
    }),
  }),
});

export const supabaseReady = hasSupabaseConfig;
export const supabase = hasSupabaseConfig
  ? createClient(supabaseUrl, supabaseKey)
  : createFallbackClient();