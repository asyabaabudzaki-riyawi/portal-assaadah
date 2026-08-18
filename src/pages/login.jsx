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
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="bg-white shadow-xl rounded-3xl p-8 w-full max-w-md border border-slate-200">
        <div className="text-center mb-6">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl font-bold mb-4">
            RA
          </div>

          <h1 className="text-3xl font-bold text-green-700">Rumah As-Sa'adah</h1>
          <p className="text-slate-500 mt-2">
            Portal login admin, ustadz, dan wali santri
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <select
            className="w-full border border-slate-300 p-3 rounded-xl focus:outline-none focus:border-emerald-500"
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
              className="w-full border border-slate-300 p-3 rounded-xl focus:outline-none focus:border-emerald-500"
              value={nomorWa}
              onChange={(e) => setNomorWa(e.target.value)}
            />
          ) : (
            <input
              type="text"
              placeholder="Username"
              className="w-full border border-slate-300 p-3 rounded-xl focus:outline-none focus:border-emerald-500"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          )}

          <input
            type="password"
            placeholder="Password"
            className="w-full border border-slate-300 p-3 rounded-xl focus:outline-none focus:border-emerald-500"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white p-3 rounded-xl font-semibold"
          >
            {loading ? "Login..." : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Login;