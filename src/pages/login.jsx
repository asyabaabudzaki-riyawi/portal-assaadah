import { useState } from "react";
import { signInWithRoleCredentials } from "../lib/auth";

function Login({ setUser }) {
  const [role, setRole] = useState("admin");
  const [username, setUsername] = useState("");
  const [nomorWa, setNomorWa] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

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

  return (
    <div className="min-h-screen flex items-center justify-center bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.12),transparent_30%),linear-gradient(135deg,#f0fdf4_0%,#ecfeff_35%,#f8fafc_100%)] p-4 sm:p-6">
      <div className="bg-white/90 shadow-[0_24px_80px_rgba(15,23,42,0.12)] backdrop-blur-sm rounded-[28px] p-5 sm:p-8 w-full max-w-md border border-emerald-100">
        <div className="text-center mb-6">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center text-2xl font-bold mb-4 shadow-lg shadow-emerald-200">
            RA
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-emerald-700 to-teal-600 bg-clip-text text-transparent">
            Rumah As-Sa'adah
          </h1>
          <p className="text-slate-500 mt-2 text-sm sm:text-base">
            Portal login admin, ustadz, dan wali santri
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <select
            className="w-full border border-slate-200 bg-slate-50 p-3 rounded-2xl focus:outline-none focus:border-emerald-500 focus:bg-white transition"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="admin">Admin</option>
            <option value="ustadz">Ustadz</option>
            <option value="wali">Wali Santri</option>
          </select>

          {role === "wali" ? (
            <input
              type="text"
              placeholder="Nomor WhatsApp"
              className="w-full border border-slate-200 bg-slate-50 p-3 rounded-2xl focus:outline-none focus:border-emerald-500 focus:bg-white transition"
              value={nomorWa}
              onChange={(e) => setNomorWa(e.target.value)}
            />
          ) : (
            <input
              type="text"
              placeholder="Username"
              className="w-full border border-slate-200 bg-slate-50 p-3 rounded-2xl focus:outline-none focus:border-emerald-500 focus:bg-white transition"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          )}

          <input
            type="password"
            placeholder="Password"
            className="w-full border border-slate-200 bg-slate-50 p-3 rounded-2xl focus:outline-none focus:border-emerald-500 focus:bg-white transition"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:via-teal-500 hover:to-emerald-400 disabled:opacity-70 text-white p-3 rounded-2xl font-semibold shadow-lg shadow-emerald-200 transition"
          >
            {loading ? "Login..." : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Login;