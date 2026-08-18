import { useState } from "react";

function Login({ onLogin, onRegister }) {
  const [role, setRole] = useState("admin");

  function handleSubmit(event) {
    event.preventDefault();
    onLogin(role);
  }

  return (
    <main>
      <div className="card">
        <div className="logo">A</div>

        <h1>Portal As-Sa&apos;adah</h1>

        <p className="description">
          Portal laporan kehadiran, hafalan, dan tahsin santri.
        </p>

        <div className="role-options">
          <button
            type="button"
            className={role === "admin" ? "role active" : "role"}
            onClick={() => setRole("admin")}
          >
            Admin
          </button>

          <button
            type="button"
            className={role === "teacher" ? "role active" : "role"}
            onClick={() => setRole("teacher")}
          >
            Ustadz
          </button>

          <button
            type="button"
            className={role === "parent" ? "role active" : "role"}
            onClick={() => setRole("parent")}
          >
            Wali
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <label>
            {role === "parent" ? "Nomor WhatsApp" : "Email"}
          </label>

          <input
            required
            type={role === "parent" ? "tel" : "email"}
            placeholder={
              role === "parent"
                ? "081234567890"
                : "admin@assadah.id"
            }
          />

          <label>Kata sandi</label>

          <input
            required
            type="password"
            placeholder="Masukkan kata sandi"
          />

          <button type="submit" className="primary-button">
            Masuk
          </button>
        </form>

        {role === "parent" && (
          <button
            type="button"
            className="secondary-button"
            onClick={onRegister}
          >
            Daftar Santri Baru
          </button>
        )}
      </div>
    </main>
  );
}

function Registration({ onBack }) {
  function handleSubmit(event) {
    event.preventDefault();
    window.alert("Pendaftaran berhasil dikirim.");
    onBack();
  }

  return (
    <main>
      <div className="card registration-card">
        <button
          type="button"
          className="back-button"
          onClick={onBack}
        >
          Kembali
        </button>

        <h1>Pendaftaran Santri Baru</h1>

        <p className="description">
          Lengkapi data santri dan wali.
        </p>

        <form onSubmit={handleSubmit}>
          <label>Nama lengkap santri</label>
          <input
            required
            type="text"
            placeholder="Nama santri"
          />

          <label>Nama wali santri</label>
          <input
            required
            type="text"
            placeholder="Nama wali"
          />

          <label>Nomor WhatsApp wali</label>
          <input
            required
            type="tel"
            placeholder="08xxxxxxxxxx"
          />

          <label>Pilihan kelas</label>
          <select defaultValue="Al-Qur'an">
            <option value="Al-Qur'an">Al-Quran</option>
            <option value="Aisar">Aisar</option>
          </select>

          <label>Program atau tingkat</label>
          <select defaultValue="Tahsin">
            <option value="Tahsin">Tahsin</option>
            <option value="Tahfizh">Tahfizh</option>
            <option value="Aisar Tingkat 1">Aisar Tingkat 1</option>
            <option value="Aisar Tingkat 2">Aisar Tingkat 2</option>
            <option value="Aisar Tingkat 3">Aisar Tingkat 3</option>
            <option value="Aisar Tingkat 4">Aisar Tingkat 4</option>
            <option value="Aisar Tingkat 5">Aisar Tingkat 5</option>
          </select>

          <button type="submit" className="primary-button">
            Kirim Pendaftaran
          </button>
        </form>
      </div>
    </main>
  );
}

function Dashboard({ role, onLogout }) {
  const roleNames = {
    admin: "Admin",
    teacher: "Ustadz/Ustadzah",
    parent: "Wali Santri",
  };

  return (
    <div className="dashboard">
      <header>
        <div>
          <h2>Portal As-Saadah</h2>
          <p>Masuk sebagai {roleNames[role]}</p>
        </div>

        <button
          type="button"
          className="logout-button"
          onClick={onLogout}
        >
          Keluar
        </button>
      </header>

      <section className="welcome">
        <p>Assalamualaikum</p>
        <h1>Selamat datang di Portal Laporan</h1>
        <p>
          Pantau kehadiran, hafalan Al-Quran, dan perkembangan
          tahsin santri.
        </p>
      </section>

      <section className="statistics">
        <StatCard
          title="Kehadiran"
          value="92%"
          note="Rata-rata bulan ini"
        />

        <StatCard
          title="Hafalan"
          value="Juz 30"
          note="Capaian hafalan"
        />

        <StatCard
          title="Nilai Tahsin"
          value="88"
          note="Penilaian terakhir"
        />
      </section>

      <section className="access-information">
        <h2>Hak akses</h2>

        {role === "admin" && (
          <p>
            Admin memiliki akses penuh untuk mengelola santri,
            pengguna, kelas, kehadiran, hafalan, dan tahsin.
          </p>
        )}

        {role === "teacher" && (
          <p>
            Ustadz dan ustadzah dapat mengubah data santri,
            mencatat kehadiran, dan memberikan nilai.
          </p>
        )}

        {role === "parent" && (
          <p>
            Wali santri dapat melihat kehadiran, hafalan, dan
            tahsin anak yang terhubung.
          </p>
        )}
      </section>
    </div>
  );
}

function StatCard({ title, value, note }) {
  return (
    <article className="stat-card">
      <p>{title}</p>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

export default function App() {
  const [screen, setScreen] = useState("login");
  const [role, setRole] = useState(null);

  function handleLogout() {
    setRole(null);
    setScreen("login");
  }

  if (screen === "register") {
    return (
      <Registration
        onBack={() => setScreen("login")}
      />
    );
  }

  if (!role) {
    return (
      <Login
        onLogin={setRole}
        onRegister={() => setScreen("register")}
      />
    );
  }

  return (
    <Dashboard
      role={role}
      onLogout={handleLogout}
    />
  );
}