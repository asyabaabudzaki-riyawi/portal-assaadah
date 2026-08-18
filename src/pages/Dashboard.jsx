import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

const monthlyData = [42, 56, 51, 68, 74, 72, 84, 88, 81, 90, 94, 97];
const dailyData = [72, 80, 86, 78, 88, 91, 95];

const fallbackHafalan = [
  {
    id: 1,
    nama: "Ahmad",
    surah: "Al-Fatihah",
    ayat: 7,
    totalAyat: 7,
    target: "Selesai",
    warna: "bg-green-100 text-green-700",
    tanggal: "2026-08-18",
  },
  {
    id: 2,
    nama: "Bilal",
    surah: "Al-Mulk",
    ayat: 15,
    totalAyat: 30,
    target: "Proses",
    warna: "bg-yellow-100 text-yellow-700",
    tanggal: "2026-08-16",
  },
  {
    id: 3,
    nama: "Citra",
    surah: "An-Naba'",
    ayat: 8,
    totalAyat: 40,
    target: "Baru",
    warna: "bg-blue-100 text-blue-700",
    tanggal: "2026-08-15",
  },
  {
    id: 4,
    nama: "Dani",
    surah: "Az-Zalzalah",
    ayat: 8,
    totalAyat: 8,
    target: "Selesai",
    warna: "bg-green-100 text-green-700",
    tanggal: "2026-08-14",
  },
];

const CLASS_OPTIONS = [
  "Tahsin Al-Qur'an",
  "Tahfizh Al-Qur'an",
  "Aisar",
  "1",
  "2",
  "3",
  "4",
  "5",
];

function getStatusColor(target) {
  if (target === "Selesai") return "bg-green-100 text-green-700";
  if (target === "Proses") return "bg-yellow-100 text-yellow-700";
  return "bg-blue-100 text-blue-700";
}

function normalizeClassName(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function getTeacherClasses(user) {
  const values = [
    user?.kelas_ajar,
    user?.kelas,
    user?.mengajar_kelas,
    user?.kelas_diajar,
    user?.class_name,
    user?.class,
  ];

  return values
    .filter(Boolean)
    .map((value) => String(value).trim())
    .filter((value) => value.length > 0);
}

function Dashboard({ user, setUser }) {
  const [santri, setSantri] = useState([]);
  const [users, setUsers] = useState([]);
  const [hafalan, setHafalan] = useState([]);
  const [loadingHafalan, setLoadingHafalan] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);
  const [showAddSantri, setShowAddSantri] = useState(false);
  const [waliDetail, setWaliDetail] = useState(null);
  const [selectedClassFilter, setSelectedClassFilter] = useState("Semua Kelas");
  const [newUserForm, setNewUserForm] = useState({
    nama: "",
    email: "",
    role: "wali",
    username: "",
    nomor_wa: "",
    password: "",
  });

  useEffect(() => {
    async function loadSantri() {
      const { data, error } = await supabase.from("santri").select("*");

      if (error) {
        console.error(error);
        return;
      }

      setSantri(data || []);
    }

    async function loadUsers() {
      const { data, error } = await supabase.from("users").select("*");

      if (error) {
        console.error(error);
        return;
      }

      setUsers(data || []);
    }

    async function loadHafalan() {
      try {
        const { data, error } = await supabase
          .from("hafalan")
          .select("*")
          .order("updated_at", { ascending: false });

        if (!error && data && data.length > 0) {
          const normalized = data.map((item, index) => {
            const ayat = Number(
              item.ayat ?? item.ayat_selesai ?? item.ayat_terakhir ?? 0
            );
            const totalAyat = Number(
              item.total_ayat ?? item.totalAyat ?? item.target_ayat ?? (ayat || 1)
            );
            const progress = Math.min(
              100,
              Math.max(0, Math.round((ayat / totalAyat) * 100))
            );
            const target =
              item.status ??
              item.target ??
              (progress >= 100 ? "Selesai" : progress >= 60 ? "Proses" : "Baru");

            return {
              id: item.id ?? index + 1,
              nama: item.nama ?? item.nama_santri ?? item.santri ?? `Santri ${index + 1}`,
              surah: item.surah ?? item.nama_surah ?? "Al-Qur'an",
              ayat,
              totalAyat,
              progress,
              target,
              warna: getStatusColor(target),
              tanggal: item.tanggal ?? item.updated_at ?? new Date().toISOString(),
            };
          });

          setHafalan(normalized);
          return;
        }
      } catch (err) {
        console.error("Gagal memuat hafalan:", err);
      }

      setHafalan(fallbackHafalan);
    }

    loadSantri();
    loadUsers();
    loadHafalan().finally(() => setLoadingHafalan(false));
  }, []);

  const teacherClasses = useMemo(() => getTeacherClasses(user), [user]);

  const visibleSantri = useMemo(() => {
    if (user?.role !== "ustadz") return santri;

    if (!teacherClasses.length) return santri;

    return santri.filter((item) => {
      const itemClass = normalizeClassName(item.kelas);
      return teacherClasses.some((kelas) => {
        const normalizedKelas = normalizeClassName(kelas);
        return (
          itemClass === normalizedKelas ||
          itemClass.includes(normalizedKelas) ||
          normalizedKelas.includes(itemClass)
        );
      });
    });
  }, [santri, teacherClasses, user]);

  const filteredSantri = useMemo(() => {
    const source = user?.role === "ustadz" ? visibleSantri : santri;

    if (selectedClassFilter === "Semua Kelas") {
      return source;
    }

    return source.filter((item) => normalizeClassName(item.kelas) === normalizeClassName(selectedClassFilter));
  }, [santri, selectedClassFilter, user, visibleSantri]);

  const visibleHafalan = useMemo(() => {
    if (user?.role !== "ustadz") return hafalan;

    const targetSantri = filteredSantri.length > 0 || selectedClassFilter !== "Semua Kelas" ? filteredSantri : visibleSantri;
    const visibleNames = new Set(targetSantri.map((item) => normalizeClassName(item.nama)));

    return hafalan.filter((item) => {
      const itemName = normalizeClassName(item.nama);
      return (
        visibleNames.has(itemName) ||
        targetSantri.some((santriItem) => String(santriItem.id) === String(item.id))
      );
    });
  }, [filteredSantri, hafalan, selectedClassFilter, user, visibleSantri]);

  const totalSelesai = useMemo(
    () => visibleHafalan.filter((item) => item.progress >= 100).length,
    [visibleHafalan]
  );

  const classOptions = useMemo(() => {
    const uniqueClasses = new Set(
      [...santri.map((item) => item.kelas), ...CLASS_OPTIONS].filter(Boolean)
    );

    return ["Semua Kelas", ...Array.from(uniqueClasses).sort((a, b) => a.localeCompare(b, "id"))];
  }, [santri]);

  const classSummary = useMemo(() => {
    const counts = {};

    santri.forEach((item) => {
      const kelas = item.kelas || "Belum ditentukan";
      counts[kelas] = (counts[kelas] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([kelas, total]) => ({ kelas, total }))
      .sort((a, b) => b.total - a.total);
  }, [santri]);

  const handleViewWaliDetail = (santriItem) => {
    if (!santriItem?.wali_id) {
      alert("Santri ini belum memiliki wali yang terhubung.");
      return;
    }

    const wali = users.find((item) => String(item.id) === String(santriItem.wali_id));

    if (!wali) {
      alert("Detail wali belum tersedia untuk santri ini.");
      return;
    }

    setWaliDetail(wali);
  };

  const rataRataProgress = useMemo(() => {
    if (!visibleHafalan.length) return 0;
    const total = visibleHafalan.reduce((sum, item) => sum + item.progress, 0);
    return Math.round(total / visibleHafalan.length);
  }, [visibleHafalan]);

  const updateHafalan = (id, field, value) => {
    setHafalan((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;

        const updatedItem = {
          ...item,
          [field]: field === "ayat" || field === "totalAyat" ? Number(value || 0) : value,
        };

        const safeTotal = updatedItem.totalAyat > 0 ? updatedItem.totalAyat : 1;
        const progress = Math.min(
          100,
          Math.max(0, Math.round((updatedItem.ayat / safeTotal) * 100))
        );
        const target =
          progress >= 100 ? "Selesai" : progress >= 60 ? "Proses" : "Baru";

        return {
          ...updatedItem,
          progress,
          target,
          warna: getStatusColor(target),
        };
      })
    );
  };

  const saveHafalan = () => {
    alert("Perubahan hafalan berhasil disimpan di dashboard.");
  };

  const [newSantriForm, setNewSantriForm] = useState({
    nama: "",
    kelas: "",
    alamat: "",
    createAccount: false,
    akunNama: "",
    akunEmail: "",
    akunNomorWa: "",
    akunPassword: "",
  });

  const [editingSantriId, setEditingSantriId] = useState(null);
  const [editingSantriForm, setEditingSantriForm] = useState({
    nama: "",
    kelas: "",
    alamat: "",
  });

  const refreshSantri = async () => {
    const { data, error } = await supabase.from("santri").select("*");
    if (!error) setSantri(data || []);
  };

  const refreshUsers = async () => {
    const { data, error } = await supabase.from("users").select("*");
    if (!error) setUsers(data || []);
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();

    const { nama, email, role, username, nomor_wa, password } = newUserForm;

    if (!nama || !email || !password) {
      alert("Nama, email, dan password wajib diisi.");
      return;
    }

    if ((role === "admin" || role === "ustadz") && !username) {
      alert("Username wajib diisi untuk admin dan ustadz.");
      return;
    }

    if (role === "wali" && !nomor_wa) {
      alert("Nomor WhatsApp wajib diisi untuk wali.");
      return;
    }

    try {
      const response = await fetch("/api/create-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nama,
          email,
          role,
          username: role === "wali" ? null : username,
          nomor_wa: role === "wali" ? nomor_wa : null,
          password,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result?.error || `Gagal membuat user (${response.status}).`);
      }

      setShowAddUser(false);
      setNewUserForm({
        nama: "",
        email: "",
        role: "wali",
        username: "",
        nomor_wa: "",
        password: "",
      });
      await refreshUsers();
      alert("User baru berhasil ditambahkan.");
    } catch (error) {
      console.error(error);
      alert(error.message || "Gagal menambahkan user. Pastikan email belum dipakai dan data valid.");
    }
  };

  const handleAddSantri = async (e) => {
    e.preventDefault();

    const { nama, kelas, alamat, createAccount, akunNama, akunEmail, akunNomorWa, akunPassword } = newSantriForm;

    if (!nama || !kelas || !alamat) {
      alert("Nama, kelas, dan alamat wajib diisi.");
      return;
    }

    try {
      let waliUserId = null;

      if (createAccount) {
        if (!akunNama || !akunEmail || !akunPassword) {
          alert("Untuk daftar akun wali, nama, email, dan password wajib diisi.");
          return;
        }

        const response = await fetch("/api/create-user", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            nama: akunNama,
            email: akunEmail,
            role: "wali",
            nomor_wa: akunNomorWa || null,
            username: null,
            password: akunPassword,
          }),
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(result?.error || `Gagal membuat akun wali otomatis (${response.status}).`);
        }

        waliUserId = result?.user?.id || null;
      }

      const { error } = await supabase.from("santri").insert([
        { nama, kelas, alamat, wali_id: waliUserId, created_by: user?.id || null },
      ]);

      if (error) {
        throw error;
      }

      setNewSantriForm({
        nama: "",
        kelas: "",
        alamat: "",
        createAccount: false,
        akunNama: "",
        akunEmail: "",
        akunNomorWa: "",
        akunPassword: "",
      });
      setShowAddSantri(false);
      await refreshSantri();
      alert("Data santri berhasil ditambahkan.");
    } catch (error) {
      console.error(error);
      alert(
        "Gagal menambah data santri. Pastikan tabel 'santri' ada dan RLS/Supabase permission sudah diizinkan."
      );
    }
  };

  const handleEditSantri = (item) => {
    setEditingSantriId(item.id);
    setEditingSantriForm({
      nama: item.nama,
      kelas: item.kelas,
      alamat: item.alamat,
    });
  };

  const handleSaveEditSantri = async (id) => {
    const { nama, kelas, alamat } = editingSantriForm;

    if (!nama || !kelas || !alamat) {
      alert("Nama, kelas, dan alamat wajib diisi.");
      return;
    }

    const { error } = await supabase
      .from("santri")
      .update({ nama, kelas, alamat })
      .eq("id", id);

    if (error) {
      console.error(error);
      alert("Gagal memperbarui data santri.");
      return;
    }

    setEditingSantriId(null);
    await refreshSantri();
  };

  const handleDeleteSantri = async (id) => {
    const confirmed = window.confirm("Apakah Anda yakin ingin menghapus data santri ini?");
    if (!confirmed) return;

    const { error } = await supabase.from("santri").delete().eq("id", id);

    if (error) {
      console.error(error);
      alert("Gagal menghapus data santri.");
      return;
    }

    if (editingSantriId === id) {
      setEditingSantriId(null);
    }

    await refreshSantri();
  };

  function logout() {
    localStorage.removeItem("user");
    setUser(null);
  }

  return (
    <div className="min-h-screen w-full bg-[radial-gradient(circle_at_top_left,_rgba(16,185,129,0.12),transparent_20%),radial-gradient(circle_at_bottom_right,_rgba(251,191,36,0.10),transparent_20%),#f8fafc] text-slate-800 flex">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Tutup sidebar"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
        />
      )}

      <aside
        className={[
          "fixed inset-y-0 left-0 z-40 w-72 bg-slate-950 text-white flex-col transition-transform duration-200 lg:static lg:flex shadow-2xl shadow-slate-950/20",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        ].join(" ")}
      >
        <div className="p-5 border-b border-slate-800">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center font-bold text-lg shadow-lg shadow-emerald-900/30">
                RA
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-slate-400">
                  Admin Panel
                </p>
                <h2 className="text-lg font-bold">Rumah As-Sa'adah</h2>
              </div>
            </div>

            <button
              type="button"
              aria-label="Tutup sidebar"
              onClick={() => setSidebarOpen(false)}
              className="text-slate-300 hover:text-white lg:hidden"
            >
              ✕
            </button>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-2">
          {[
            "Dashboard",
            "Santri",
            "Hafalan",
            "Jadwal",
            "Laporan",
            "Pengaturan",
          ].map((item, index) => (
            <button
              key={item}
              className={[
                "w-full flex items-center justify-between rounded-2xl px-4 py-3 text-left font-medium transition text-white/90",
                index === 0
                  ? "bg-gradient-to-r from-emerald-500/25 to-teal-500/15 text-emerald-100 border border-emerald-400/25 shadow-inner shadow-emerald-900/20"
                  : "hover:bg-slate-800 hover:text-white",
              ].join(" ")}
            >
              <span>{item}</span>
              <span className="text-xs text-slate-300">0{index + 1}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="rounded-2xl bg-slate-900/80 border border-slate-700 p-3 shadow-inner shadow-slate-950/20">
            <p className="text-[10px] uppercase tracking-[0.22em] text-slate-400">User</p>
            <p className="mt-2 font-semibold capitalize text-emerald-200">{user?.role || "admin"}</p>
            <p className="text-sm text-slate-300">{user?.nama || "Administrator"}</p>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="bg-white/80 border-b border-slate-200/80 backdrop-blur-sm px-4 sm:px-6 py-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Buka sidebar"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2.5 rounded-xl border border-slate-200 text-slate-700 bg-slate-50 hover:bg-slate-100"
              >
                ☰
              </button>

              <div className="min-w-0">
                <p className="text-sm text-slate-500">Overview</p>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-800 truncate">
                  {user?.role === "ustadz" ? "Dashboard Ustadz" : "Dashboard Admin"}
                </h1>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
              {user?.role === "admin" && (
                <button
                  type="button"
                  onClick={() => setShowAddUser(true)}
                  className="w-full sm:w-auto bg-gradient-to-r from-sky-600 to-cyan-500 hover:from-sky-500 hover:to-cyan-400 text-white px-4 py-2.5 rounded-xl font-medium shadow-sm shadow-sky-200 transition"
                >
                  + Tambah User
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddSantri(true)}
                className="w-full sm:w-auto bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white px-4 py-2.5 rounded-xl font-medium shadow-sm shadow-emerald-200 transition"
              >
                + Tambah Baru
              </button>
              <button
                onClick={logout}
                className="w-full sm:w-auto border border-slate-300 bg-white px-4 py-2.5 rounded-xl font-medium hover:bg-slate-100 transition"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        <main className="p-3 sm:p-5 lg:p-6 space-y-5 sm:space-y-6 max-w-[1600px] mx-auto">
          {showAddUser && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-4">
              <div className="w-full max-w-lg rounded-[28px] bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg sm:text-xl font-bold text-slate-800">Tambah User Baru</h3>
                  <button
                    type="button"
                    onClick={() => setShowAddUser(false)}
                    className="text-slate-500 hover:text-slate-700 text-xl leading-none"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleCreateUser} className="space-y-3 sm:space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <input
                      type="text"
                      value={newUserForm.nama}
                      onChange={(e) =>
                        setNewUserForm((prev) => ({ ...prev, nama: e.target.value }))
                      }
                      placeholder="Nama lengkap"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                    />
                    <input
                      type="email"
                      value={newUserForm.email}
                      onChange={(e) =>
                        setNewUserForm((prev) => ({ ...prev, email: e.target.value }))
                      }
                      placeholder="Email"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <select
                      value={newUserForm.role}
                      onChange={(e) =>
                        setNewUserForm((prev) => ({ ...prev, role: e.target.value }))
                      }
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                    >
                      <option value="admin">Admin</option>
                      <option value="ustadz">Ustadz</option>
                      <option value="wali">Wali</option>
                    </select>
                    <input
                      type="password"
                      value={newUserForm.password}
                      onChange={(e) =>
                        setNewUserForm((prev) => ({ ...prev, password: e.target.value }))
                      }
                      placeholder="Password"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                    />
                  </div>

                  {newUserForm.role !== "wali" ? (
                    <input
                      type="text"
                      value={newUserForm.username}
                      onChange={(e) =>
                        setNewUserForm((prev) => ({ ...prev, username: e.target.value }))
                      }
                      placeholder="Username"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                    />
                  ) : (
                    <input
                      type="text"
                      value={newUserForm.nomor_wa}
                      onChange={(e) =>
                        setNewUserForm((prev) => ({ ...prev, nomor_wa: e.target.value }))
                      }
                      placeholder="Nomor WhatsApp"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                    />
                  )}

                  <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddUser(false)}
                      className="border border-slate-300 px-4 py-2.5 rounded-2xl text-slate-700 text-sm font-medium"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="bg-gradient-to-r from-sky-600 to-cyan-500 hover:from-sky-500 hover:to-cyan-400 text-white px-4 py-2.5 rounded-2xl text-sm font-semibold shadow-sm shadow-sky-200"
                    >
                      Simpan User
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {showAddSantri && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-4">
              <div className="w-full max-w-lg rounded-[28px] bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg sm:text-xl font-bold text-slate-800">Tambah Santri Baru</h3>
                  <button
                    type="button"
                    onClick={() => setShowAddSantri(false)}
                    className="text-slate-500 hover:text-slate-700 text-xl leading-none"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleAddSantri} className="space-y-3 sm:space-y-4">
                  <input
                    type="text"
                    value={newSantriForm.nama}
                    onChange={(e) =>
                      setNewSantriForm((prev) => ({ ...prev, nama: e.target.value }))
                    }
                    placeholder="Nama santri"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />

                  <select
                    value={newSantriForm.kelas}
                    onChange={(e) =>
                      setNewSantriForm((prev) => ({ ...prev, kelas: e.target.value }))
                    }
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  >
                    <option value="">Pilih kelas</option>
                    {CLASS_OPTIONS.map((kelas) => (
                      <option key={kelas} value={kelas}>
                        {kelas}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={newSantriForm.alamat}
                    onChange={(e) =>
                      setNewSantriForm((prev) => ({ ...prev, alamat: e.target.value }))
                    }
                    placeholder="Alamat"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setNewSantriForm((prev) => ({ ...prev, createAccount: !prev.createAccount }))
                    }
                    className={[
                      "w-full rounded-2xl border px-3 py-2.5 text-sm font-medium transition",
                      newSantriForm.createAccount
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100",
                    ].join(" ")}
                  >
                    {newSantriForm.createAccount ? "✓ Buat akun wali otomatis" : "Buat akun wali otomatis"}
                  </button>

                  {newSantriForm.createAccount && (
                    <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 sm:p-4">
                      <input
                        type="text"
                        value={newSantriForm.akunNama}
                        onChange={(e) =>
                          setNewSantriForm((prev) => ({ ...prev, akunNama: e.target.value }))
                        }
                        placeholder="Nama wali / orang tua"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                      />
                      <input
                        type="email"
                        value={newSantriForm.akunEmail}
                        onChange={(e) =>
                          setNewSantriForm((prev) => ({ ...prev, akunEmail: e.target.value }))
                        }
                        placeholder="Email wali"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                      />
                      <input
                        type="text"
                        value={newSantriForm.akunNomorWa}
                        onChange={(e) =>
                          setNewSantriForm((prev) => ({ ...prev, akunNomorWa: e.target.value }))
                        }
                        placeholder="Nomor WhatsApp wali"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                      />
                      <input
                        type="password"
                        value={newSantriForm.akunPassword}
                        onChange={(e) =>
                          setNewSantriForm((prev) => ({ ...prev, akunPassword: e.target.value }))
                        }
                        placeholder="Password akun wali"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                      />
                    </div>
                  )}

                  <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddSantri(false)}
                      className="border border-slate-300 px-4 py-2.5 rounded-2xl text-slate-700 text-sm font-medium"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white px-4 py-2.5 rounded-2xl text-sm font-semibold shadow-sm shadow-emerald-200"
                    >
                      Simpan
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <section className="rounded-3xl bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 p-5 sm:p-6 text-white shadow-[0_18px_40px_rgba(16,185,129,0.25)]">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
              <div>
                <p className="text-xs sm:text-sm uppercase tracking-[0.25em] text-emerald-100">
                  Selamat datang
                </p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-bold">{user?.nama || "Administrator"}</h2>
              </div>

              <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3 backdrop-blur-sm shadow-lg shadow-emerald-900/10">
                <p className="text-[10px] uppercase tracking-[0.25em] text-emerald-100">Role</p>
                <p className="mt-1 text-lg sm:text-xl font-semibold capitalize">{user?.role || "admin"}</p>
              </div>
            </div>

            {user?.role === "ustadz" && teacherClasses.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {teacherClasses.map((kelas) => (
                  <span
                    key={kelas}
                    className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-medium text-emerald-50"
                  >
                    Kelas: {kelas}
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
            {[
              {
                label: user?.role === "ustadz" ? "Santri Diampu" : "Total Santri",
                value: filteredSantri.length,
                info: user?.role === "ustadz" ? "Berdasarkan kelas Anda" : "Aktif saat ini",
                color: "emerald",
                icon: "👥",
              },
              {
                label: "Hafalan Selesai",
                value: totalSelesai,
                info: "Santri tuntas",
                color: "blue",
                icon: "📖",
              },
              {
                label: "Rata-rata Progres",
                value: `${rataRataProgress}%`,
                info: "Per minggu",
                color: "amber",
                icon: "📈",
              },
              {
                label: "Jadwal Hari Ini",
                value: 4,
                info: "Kegiatan terjadwal",
                color: "violet",
                icon: "🕒",
              },
            ].map((item) => (
              <div key={item.label} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">{item.label}</span>
                  <span
                    className={[
                      "p-2.5 rounded-2xl text-lg shadow-sm",
                      item.color === "emerald"
                        ? "bg-emerald-100 text-emerald-700"
                        : item.color === "blue"
                          ? "bg-blue-100 text-blue-700"
                          : item.color === "amber"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-violet-100 text-violet-700",
                    ].join(" ")}
                  >
                    {item.icon}
                  </span>
                </div>

                <p className="mt-4 text-2xl sm:text-3xl font-bold text-slate-800">{item.value}</p>
                <p className="mt-1 text-sm text-slate-500">{item.info}</p>
              </div>
            ))}
          </section>

          {user?.role === "admin" && (
            <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-slate-800">Daftar User</h3>
                <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">
                  {users.length} akun
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="p-3 font-semibold">Nama</th>
                      <th className="p-3 font-semibold">Role</th>
                      <th className="p-3 font-semibold">Username / WA</th>
                      <th className="p-3 font-semibold">Email</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((item) => (
                      <tr key={item.id} className="border-t border-slate-200">
                        <td className="p-3 font-medium">{item.nama || "-"}</td>
                        <td className="p-3">
                          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700 capitalize">
                            {item.role || "wali"}
                          </span>
                        </td>
                        <td className="p-3">{item.username || item.nomor_wa || "-"}</td>
                        <td className="p-3 text-slate-600">{item.email || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-slate-800">Statistik Per Kelas</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {classSummary.map(({ kelas, total }) => (
                <div key={kelas} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-600">{kelas}</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">
                      {total} santri
                    </span>
                  </div>
                  <div className="mt-3 h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-500"
                      style={{ width: `${Math.min(100, (total / Math.max(santri.length || 1, 1)) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {waliDetail && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
              <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-slate-800">Detail Wali Santri</h3>
                  <button
                    type="button"
                    onClick={() => setWaliDetail(null)}
                    className="text-slate-500 hover:text-slate-700"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-slate-500">Nama</p>
                    <p className="font-semibold text-slate-800">{waliDetail.nama || "-"}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Email</p>
                    <p className="font-semibold text-slate-800">{waliDetail.email || "-"}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Nomor WhatsApp</p>
                    <p className="font-semibold text-slate-800">{waliDetail.nomor_wa || "-"}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Role</p>
                    <p className="font-semibold text-slate-800 capitalize">{waliDetail.role || "wali"}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <section className="grid grid-cols-1 xl:grid-cols-[1.5fr_0.8fr] gap-6">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-xl font-bold text-slate-800">Statistik Hafalan Bulanan</h3>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                  +12.4%
                </span>
              </div>

              <div className="flex items-end gap-3 h-52">
                {monthlyData.map((value, index) => (
                  <div key={index} className="flex-1 flex flex-col items-center gap-2">
                    <div className="w-full flex justify-center items-end h-40">
                      <div
                        className="w-full rounded-t-2xl bg-gradient-to-t from-emerald-600 to-green-400"
                        style={{ height: `${value}%` }}
                      />
                    </div>
                    <span className="text-xs text-slate-500">
                      {index + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-slate-800">Statistik Harian</h3>
                <span className="text-sm text-slate-500">7 hari</span>
              </div>

              <div className="space-y-4">
                {dailyData.map((value, index) => (
                  <div key={index}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-slate-600">
                        {[
                          "Sen",
                          "Sel",
                          "Rab",
                          "Kam",
                          "Jum",
                          "Sab",
                          "Min",
                        ][index]}
                      </span>
                      <span className="font-medium">{value}%</span>
                    </div>
                    <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500"
                        style={{ width: `${value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-slate-800">Tabel Hafalan Santri</h3>
              <button
                type="button"
                onClick={saveHafalan}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-medium"
              >
                Simpan Perubahan
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="p-3 font-semibold">Nama</th>
                    <th className="p-3 font-semibold">Surah</th>
                    <th className="p-3 font-semibold">Ayat</th>
                    <th className="p-3 font-semibold">Target</th>
                    <th className="p-3 font-semibold">Progress</th>
                    <th className="p-3 font-semibold">Tanggal</th>
                  </tr>
                </thead>

                <tbody>
                  {(user?.role === "ustadz" ? visibleHafalan : hafalan).map((item) => (
                    <tr key={item.id} className="border-t border-slate-200">
                      <td className="p-3">
                        <input
                          type="text"
                          value={item.nama}
                          onChange={(e) => updateHafalan(item.id, "nama", e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500"
                        />
                      </td>

                      <td className="p-3">
                        <input
                          type="text"
                          value={item.surah}
                          onChange={(e) => updateHafalan(item.id, "surah", e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500"
                        />
                      </td>

                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="0"
                            value={item.ayat}
                            onChange={(e) => updateHafalan(item.id, "ayat", e.target.value)}
                            className="w-20 rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500"
                          />
                          <span className="text-slate-500">/</span>
                          <input
                            type="number"
                            min="1"
                            value={item.totalAyat}
                            onChange={(e) => updateHafalan(item.id, "totalAyat", e.target.value)}
                            className="w-20 rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500"
                          />
                        </div>
                      </td>

                      <td className="p-3">
                        <select
                          value={item.target}
                          onChange={(e) => updateHafalan(item.id, "target", e.target.value)}
                          className="rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500"
                        >
                          <option value="Baru">Baru</option>
                          <option value="Proses">Proses</option>
                          <option value="Selesai">Selesai</option>
                        </select>
                      </td>

                      <td className="p-3 min-w-[180px]">
                        <div className="flex items-center gap-2">
                          <div className="w-28 h-2.5 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-500"
                              style={{ width: `${item.progress}%` }}
                            />
                          </div>
                          <span className="text-sm font-medium">{item.progress}%</span>
                        </div>
                      </td>

                      <td className="p-3">
                        <input
                          type="date"
                          value={item.tanggal}
                          onChange={(e) => updateHafalan(item.id, "tanggal", e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-4">
              <h3 className="text-xl font-bold text-slate-800">Data Santri</h3>
              <div className="flex items-center gap-3 w-full md:w-auto">
                <label className="text-sm font-medium text-slate-600">Filter kelas</label>
                <select
                  value={selectedClassFilter}
                  onChange={(e) => setSelectedClassFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500 min-w-[180px]"
                >
                  {classOptions.map((kelas) => (
                    <option key={kelas} value={kelas}>
                      {kelas}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="p-3 font-semibold">ID</th>
                    <th className="p-3 font-semibold">Nama</th>
                    <th className="p-3 font-semibold">Kelas</th>
                    <th className="p-3 font-semibold">Alamat</th>
                    {user?.role !== "ustadz" && <th className="p-3 font-semibold">Aksi</th>}
                  </tr>
                </thead>

                <tbody>
                  {filteredSantri.map((item) => {
                    const isEditing = editingSantriId === item.id;

                    return (
                      <tr key={item.id} className="border-t border-slate-200 hover:bg-slate-50">
                        <td className="p-3">{item.id}</td>

                        {isEditing ? (
                          <>
                            <td className="p-3">
                              <input
                                type="text"
                                value={editingSantriForm.nama}
                                onChange={(e) =>
                                  setEditingSantriForm((prev) => ({ ...prev, nama: e.target.value }))
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500"
                              />
                            </td>
                            <td className="p-3">
                              <input
                                type="text"
                                value={editingSantriForm.kelas}
                                onChange={(e) =>
                                  setEditingSantriForm((prev) => ({ ...prev, kelas: e.target.value }))
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500"
                              />
                            </td>
                            <td className="p-3">
                              <input
                                type="text"
                                value={editingSantriForm.alamat}
                                onChange={(e) =>
                                  setEditingSantriForm((prev) => ({ ...prev, alamat: e.target.value }))
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500"
                              />
                            </td>
                            <td className="p-3">
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSaveEditSantri(item.id)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-lg text-sm"
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSantriId(null)}
                                  className="border border-slate-300 px-3 py-2 rounded-lg text-sm"
                                >
                                  Batal
                                </button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="p-3 font-medium">{item.nama}</td>
                            <td className="p-3">{item.kelas}</td>
                            <td className="p-3">{item.alamat}</td>
                            {user?.role !== "ustadz" && (
                              <td className="p-3">
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleEditSantri(item)}
                                    className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-2 rounded-lg text-sm"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleViewWaliDetail(item)}
                                    className="bg-violet-500 hover:bg-violet-600 text-white px-3 py-2 rounded-lg text-sm"
                                  >
                                    Lihat Detail Wali
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSantri(item.id)}
                                    className="bg-red-500 hover:bg-red-600 text-white px-3 py-2 rounded-lg text-sm"
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </td>
                            )}
                          </>
                        )}
                      </tr>
                    );
                  })}

                  {filteredSantri.length === 0 && (
                    <tr>
                      <td colSpan={user?.role === "ustadz" ? 4 : 5} className="p-4 text-center text-slate-500">
                        Tidak ada santri yang cocok dengan filter kelas yang dipilih.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

export default Dashboard;
