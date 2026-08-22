import { useState } from "react";
import { signInWithRoleCredentials } from "../lib/auth";

const emptyRegisterForm = {
  nama: "",
  namaSantri: "",
  email: "",
  nomorWa: "",
  password: "",
  confirmPassword: "",
};

function Login({ setUser }) {
  const [role, setRole] = useState("admin");
  const [username, setUsername] = useState("");
  const [nomorWa, setNomorWa] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [registerForm, setRegisterForm] = useState(emptyRegisterForm);
  const [registerLoading, setRegisterLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!password) {
      alert("Password wajib diisi.");
      return;
    }

    const identifier = role === "wali" ? nomorWa : username;

    if (!identifier) {
      alert(
        role === "wali"
          ? "Nomor WhatsApp wajib diisi."
          : "Username wajib diisi."
      );
      return;
    }

    setLoading(true);

    try {
      const { user: signedInUser, reason, message } = await signInWithRoleCredentials({
        role,
        identifier,
        password,
      });

      if (!signedInUser) {
        alert(message || reason || "Login gagal. Periksa username/nomor WA dan password Anda.");
        return;
      }

      localStorage.setItem("user", JSON.stringify(signedInUser));
      setUser(signedInUser);
      alert(`Login berhasil sebagai ${signedInUser.role}`);
    } catch (error) {
      console.error("Login gagal:", error);
      alert("Login gagal. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();

    if (!registerForm.nama.trim()) {
      alert("Nama wali wajib diisi.");
      return;
    }

    if (!registerForm.nomorWa.trim()) {
      alert("Nomor WhatsApp wajib diisi.");
      return;
    }

    if (!registerForm.namaSantri.trim()) {
      alert("Nama santri wajib diisi.");
      return;
    }

    if (!registerForm.password) {
      alert("Password wajib diisi.");
      return;
    }

    if (registerForm.password.length < 6) {
      alert("Password minimal 6 karakter.");
      return;
    }

    if (registerForm.password !== registerForm.confirmPassword) {
      alert("Konfirmasi password tidak cocok.");
      return;
    }

    setRegisterLoading(true);

    try {
      const response = await fetch("/api/create-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: registerForm.nama.trim(),
          nama_santri: registerForm.namaSantri.trim(),
          email: registerForm.email.trim() || null,
          role: "wali",
          nomor_wa: registerForm.nomorWa.trim(),
          password: registerForm.password,
        }),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Gagal mendaftar wali baru.");
      }

      const loginResult = await signInWithRoleCredentials({
        role: "wali",
        identifier: registerForm.nomorWa.trim(),
        password: registerForm.password,
      });

      if (!loginResult.user) {
        throw new Error(loginResult.message || "Akun berhasil dibuat, tetapi login otomatis gagal.");
      }

      localStorage.setItem("user", JSON.stringify(loginResult.user));
      setUser(loginResult.user);
      setRole("wali");
      setNomorWa(registerForm.nomorWa.trim());
      setPassword(registerForm.password);
      setShowRegister(false);
      setRegisterForm(emptyRegisterForm);
      alert("Akun wali baru berhasil dibuat dan masuk ke dashboard.");
    } catch (error) {
      console.error("Registrasi wali gagal:", error);
      alert(error.message || "Registrasi wali gagal. Silakan coba lagi.");
    } finally {
      setRegisterLoading(false);
    }
  };

  return (
    <div className="min-h-screen p-4 sm:p-6">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-[32px] border border-emerald-100 bg-white/80 shadow-[0_30px_80px_rgba(15,23,42,0.08)] backdrop-blur-sm lg:grid-cols-[1.2fr_0.8fr]">
        <div className="relative overflow-hidden bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 p-5 text-white sm:p-6 lg:flex lg:flex-col lg:justify-between lg:p-8">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(212,175,55,0.22),transparent_25%),radial-gradient(circle_at_bottom_left,_rgba(255,255,255,0.08),transparent_30%)]" />
          <div className="relative z-10">
            <div className="mb-4 inline-flex items-center gap-3 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-100 sm:mb-6 sm:px-4 sm:text-xs">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-300" />
              Portal Pendidikan Islam
            </div>
            <h1 className="max-w-md text-3xl font-extrabold leading-tight sm:text-4xl">Ahlan wa Sahlan</h1>
            <p className="mt-3 max-w-md text-base font-medium text-emerald-100 sm:text-lg">Selamat Datang</p>
            <p className="mt-4 max-w-lg text-sm leading-6 text-emerald-50/80 sm:mt-5 sm:leading-7">
              Menyiapkan Generasi Qurani, Berakhlak dan Berprestasi.
            </p>
          </div>

          <div className="relative z-10 mt-5 space-y-4 sm:mt-6 lg:mt-0">
            <div className="space-y-3 rounded-2xl border border-white/15 bg-white/5 p-4 backdrop-blur-sm sm:p-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-200 sm:text-[11px]">Visi</p>
                <p className="mt-2 text-sm leading-6 text-emerald-50 sm:text-[15px]">
                  Menciptakan generasi yang dapat membaca Al-Qur&apos;an dengan baik dan memiliki hafalan Al-Qur&apos;an.
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-200 sm:text-[11px]">Misi</p>
                <ul className="mt-2 space-y-2 text-sm leading-6 text-emerald-50/90 sm:text-[15px]">
                  <li>• Mengajarkan peserta didik membaca Al-Qur&apos;an sesuai dengan tajwid yang benar.</li>
                  <li>• Memberikan hafalan surat-surat pendek.</li>
                  <li>• Memberikan hafalan doa-doa harian.</li>
                  <li>• Mengajarkan membaca dan menulis.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-8 lg:p-10">
          <div className="mb-8 text-center lg:text-left">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-2xl font-extrabold text-white shadow-lg shadow-emerald-200 lg:mx-0">
              RA
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">Rumah As-Sa'adah</h2>
            <p className="mt-2 text-sm text-slate-500">Portal login admin, ustadz, dan wali santri</p>
          </div>

          {!showRegister ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <label className="block">
                <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Akses portal</span>
                <select
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="admin">Admin</option>
                  <option value="ustadz">Ustadz</option>
                  <option value="wali">Wali Santri</option>
                </select>
              </label>

              {role === "wali" ? (
                <input
                  type="text"
                  placeholder="Nomor WhatsApp"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white"
                  value={nomorWa}
                  onChange={(e) => setNomorWa(e.target.value)}
                />
              ) : (
                <input
                  type="text"
                  placeholder="Username"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              )}

              <input
                type="password"
                placeholder="Password"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 p-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-200 transition hover:brightness-105 disabled:opacity-70"
              >
                {loading ? "Login..." : "Login"}
              </button>

              <div className="pt-2 text-center text-sm text-slate-600">
                Belum punya akun wali?{" "}
                <button
                  type="button"
                  className="font-bold text-emerald-700 hover:text-emerald-800"
                  onClick={() => {
                    setRole("wali");
                    setShowRegister(true);
                  }}
                >
                  Daftar Wali Baru
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                Daftar sebagai wali santri baru. Akun akan dibuat otomatis dan langsung masuk ke dashboard.
              </div>

              <input
                type="text"
                placeholder="Nama lengkap wali"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white"
                value={registerForm.nama}
                onChange={(e) => setRegisterForm((current) => ({ ...current, nama: e.target.value }))}
              />

              <input
                type="text"
                placeholder="Nomor WhatsApp"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white"
                value={registerForm.nomorWa}
                onChange={(e) => setRegisterForm((current) => ({ ...current, nomorWa: e.target.value }))}
              />

              <input
                type="text"
                placeholder="Nama santri"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white"
                value={registerForm.namaSantri}
                onChange={(e) => setRegisterForm((current) => ({ ...current, namaSantri: e.target.value }))}
              />

              <input
                type="email"
                placeholder="Email (opsional)"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white"
                value={registerForm.email}
                onChange={(e) => setRegisterForm((current) => ({ ...current, email: e.target.value }))}
              />

              <input
                type="password"
                placeholder="Password"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white"
                value={registerForm.password}
                onChange={(e) => setRegisterForm((current) => ({ ...current, password: e.target.value }))}
              />

              <input
                type="password"
                placeholder="Konfirmasi password"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white"
                value={registerForm.confirmPassword}
                onChange={(e) => setRegisterForm((current) => ({ ...current, confirmPassword: e.target.value }))}
              />

              <button
                type="submit"
                disabled={registerLoading}
                className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 p-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-200 transition hover:brightness-105 disabled:opacity-70"
              >
                {registerLoading ? "Mendaftar..." : "Daftar Wali Baru"}
              </button>

              <button
                type="button"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                onClick={() => setShowRegister(false)}
              >
                Kembali ke Login
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default Login;