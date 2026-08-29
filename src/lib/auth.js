import { supabase, supabaseReady } from "./supabase";

export async function findUserByRoleAndIdentifier({ role, identifier }) {
  if (!supabaseReady) {
    return null;
  }

  const normalizedIdentifier = String(identifier || "").trim();

  if (!role || !normalizedIdentifier) {
    return null;
  }

  let query = supabase.from("users").select("*").eq("role", role);

  if (role === "wali") {
    query = query.eq("nomor_wa", normalizedIdentifier);
  } else {
    query = query.eq("username", normalizedIdentifier);
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function signInWithRoleCredentials({ role, identifier, password }) {
  if (!supabaseReady) {
    return {
      user: null,
      reason: "CONFIG_MISSING",
      message: "Konfigurasi Supabase belum diisi. Tambahkan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env.local/.env.",
    };
  }

  try {
    const profile = await findUserByRoleAndIdentifier({ role, identifier });

    if (!profile) {
      return {
        user: null,
        reason: "USER_NOT_FOUND",
        message: "Akun tidak ditemukan untuk role yang dipilih.",
      };
    }

    if (profile.email) {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: profile.email,
        password,
      });

      if (authError) {
        return {
          user: null,
          reason: "INVALID_PASSWORD",
          message: "Password salah atau akun belum aktif.",
        };
      }

      return {
        user: {
          ...profile,
          id: authData.user.id,
          email: authData.user.email,
          role: profile.role,
        },
      };
    }

    if (profile.password && profile.password === password) {
      return {
        user: profile,
        reason: "LEGACY_FALLBACK",
        message: "Login berhasil menggunakan akun legacy.",
      };
    }

    return {
      user: null,
      reason: "INVALID_PASSWORD",
      message: "Password salah.",
    };
  } catch (error) {
    console.error("signInWithRoleCredentials error:", error);
    return {
      user: null,
      reason: "AUTH_ERROR",
      message: "Terjadi kesalahan autentikasi. Silakan hubungi admin.",
    };
  }
}
