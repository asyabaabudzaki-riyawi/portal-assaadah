import { supabase } from "./supabase";

/**
 * Sign in by role+identifier+password.
 * The client sends only role, username/WhatsApp number, and password.
 * Email resolution and password verification happen inside the server API.
 */
export async function signInWithRoleCredentials({ role, identifier, password }) {
  // Development-only fake-login path if enabled via VITE_DEV_FAKE_LOGIN in .env.local
  try {
    const devFlag = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_DEV_FAKE_LOGIN : false;
    const devUsername = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_DEV_ADMIN_USERNAME : undefined;
    const devPassword = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_DEV_ADMIN_PASSWORD : undefined;

    if (devFlag === 'true' || devFlag === true) {
      // Allow a fast local login without Supabase when enabled.
      const normalizedIdentifier = String(identifier || '').trim();
      if (String(role) === 'admin' && normalizedIdentifier === String(devUsername || 'admin')) {
        if (String(password) === String(devPassword || 'admin')) {
          const user = { id: 'dev-admin', email: devUsername ? `${devUsername}@local` : 'admin@local', nama: 'Dev Admin', role: 'admin' };
          return { user };
        }
        return { user: null, reason: 'auth_failed', message: 'Password salah (dev mode).' };
      }
      // If dev mode enabled but identifier not matched, continue to normal flow (may still call API)
    }
  } catch {
    // ignore dev-mode check errors and continue
  }

  if (!password) {
    return { user: null, reason: 'no_password', message: 'Password wajib diisi.' };
  }

  try {
    const response = await fetch('/api/login-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, identifier, password }),
    });
    const body = await response.json();

    if (!response.ok) {
      return { user: null, reason: 'auth_failed', message: body.error || 'Autentikasi gagal.' };
    }

    if (body.session) {
      const { error: sessionError } = await supabase.auth.setSession(body.session);
      if (sessionError) throw sessionError;
    }

    return { user: body.user };
  } catch (err) {
    console.error('signInWithRoleCredentials error:', err);
    return { user: null, reason: 'exception', message: err?.message || 'Terjadi kesalahan saat mencoba login.' };
  }
}