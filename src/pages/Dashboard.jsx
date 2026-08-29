import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { generateHafalanPdf } from "../lib/reportPdf";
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

function sortByNamaAsc(a, b) {
  return String(a?.nama ?? "").localeCompare(String(b?.nama ?? ""), "id", {
    sensitivity: "base",
  });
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
  const navigate = useNavigate();
  const [santri, setSantri] = useState([]);
  const [hafalan, setHafalan] = useState([]);
  const [loadingHafalan, setLoadingHafalan] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activePage, setActivePage] = useState("Dashboard");

  const isReportApproved = (item) => {
    const normalizedStatus = String(
      item?.status ?? item?.target ?? item?.approval ?? ""
    )
      .trim()
      .toLowerCase();

    return (
      ["selesai", "disetujui", "approved", "acc", "accepted"].includes(
        normalizedStatus
      ) || Number(item?.progress ?? 0) >= 100
    );
  };

  const canDownloadReport = (item) => {
    if (user?.role === "admin" || user?.role === "ustadz") return true;
    if (user?.role === "wali") return isReportApproved(item);
    return false;
  };

  const handleDownloadReport = (item) => {
    if (!canDownloadReport(item)) return;

    const santriDetail = santri.find(
      (entry) => normalizeClassName(entry.nama) === normalizeClassName(item.nama)
    );

    generateHafalanPdf({
      santriName: item.nama,
      kelas: santriDetail?.kelas || "-",
      surah: item.surah,
      ayat: item.ayat,
      totalAyat: item.totalAyat,
      progress: item.progress,
      target: item.target,
      tanggal: item.tanggal,
      ustadzName: user?.nama || "Ustadz Penanggung Jawab",
    });
  };

  useEffect(() => {
    async function loadSantri() {
      const { data, error } = await supabase.from("santri").select("*");

      if (error) {
        console.error(error);
        return;
      }

      setSantri((data || []).slice().sort(sortByNamaAsc));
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
              status: target,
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
    loadHafalan().finally(() => setLoadingHafalan(false));
  }, []);

  const teacherClasses = useMemo(() => getTeacherClasses(user), [user]);

  const visibleSantri = useMemo(() => {
    if (user?.role !== "ustadz") return santri;

    if (!teacherClasses.length) return santri;

    return [...santri]
      .filter((item) => {
        const itemClass = normalizeClassName(item.kelas);
        return teacherClasses.some((kelas) => {
          const normalizedKelas = normalizeClassName(kelas);
          return (
            itemClass === normalizedKelas ||
            itemClass.includes(normalizedKelas) ||
            normalizedKelas.includes(itemClass)
          );
        });
      })
      .sort(sortByNamaAsc);
  }, [santri, teacherClasses, user]);

  const visibleHafalan = useMemo(() => {
    if (user?.role !== "ustadz") return hafalan;

    const visibleNames = new Set(
      visibleSantri.map((item) => normalizeClassName(item.nama))
    );

    return [...hafalan]
      .filter((item) => {
        const itemName = normalizeClassName(item.nama);
        return (
          visibleNames.has(itemName) ||
          visibleSantri.some((santriItem) => santriItem.id === item.id)
        );
      })
      .sort(sortByNamaAsc);
  }, [hafalan, user, visibleSantri]);

  const totalSelesai = useMemo(
    () => visibleHafalan.filter((item) => item.progress >= 100).length,
    [visibleHafalan]
  );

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

  const [showAddSantri, setShowAddSantri] = useState(false);
  const [newSantriForm, setNewSantriForm] = useState({
    nama: "",
    kelas: "Aisar",
    alamat: "",
  });

  const [editingSantriId, setEditingSantriId] = useState(null);
  const [editingSantriForm, setEditingSantriForm] = useState({
    nama: "",
    kelas: "",
    alamat: "",
  });

  const refreshSantri = async () => {
    const { data, error } = await supabase.from("santri").select("*");
    if (!error) setSantri((data || []).slice().sort(sortByNamaAsc));
  };

  const handleAddSantri = async (e) => {
    e.preventDefault();

    const { nama, kelas, alamat } = newSantriForm;

    if (!nama || !kelas || !alamat) {
      alert("Nama, kelas, dan alamat wajib diisi.");
      return;
    }

    const { error } = await supabase.from("santri").insert([
      { nama, kelas, alamat },
    ]);

    if (error) {
      console.error(error);
      alert(
        "Gagal menambah data santri. Pastikan tabel 'santri' ada dan RLS/Supabase permission sudah diizinkan."
      );
      return;
    }

    setNewSantriForm({ nama: "", kelas: "", alamat: "" });
    setShowAddSantri(false);
    await refreshSantri();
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
    <div className="min-h-screen bg-slate-100 text-slate-800 flex">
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
          "fixed inset-y-0 left-0 z-40 w-72 bg-slate-900 text-white flex-col transition-transform duration-200 lg:static lg:flex",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        ].join(" ")}
      >
        <div className="p-6 border-b border-slate-700">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold text-lg">
                RA
              </div>

              <div>
                <p className="text-[0.625rem] uppercase tracking-[0.25em] text-slate-400">
                  Admin Panel
                </p>
                <h2 className="text-xl font-bold">Rumah As-Sa'adah</h2>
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

        <nav className="flex-1 px-4 py-6 space-y-2">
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
              type="button"
              onClick={() => {
                if (item === "Dashboard") {
                  navigate("/dashboard");
                  setActivePage("Dashboard");
                  return;
                }
                if (item === "Laporan") {
                  navigate("/laporan");
                  setActivePage("Laporan");
                  return;
                }
                setActivePage(item);
              }}
              className={[
                "w-full flex items-center justify-between rounded-xl px-4 py-3 text-left font-medium transition",
                activePage === item
                  ? "bg-emerald-500/20 text-emerald-200"
                  : "text-slate-300 hover:bg-slate-800",
              ].join(" ")}
            >
              <span>{item}</span>
              <span className="text-xs">0{index + 1}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              navigate("/laporan");
              setActivePage("Laporan");
            }}
            className="mt-2 w-full rounded-xl bg-emerald-600 px-4 py-3 text-left font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            Buka Laporan
          </button>
        </nav>

        <div className="p-4 border-t border-slate-700">
          <div className="rounded-2xl bg-slate-800 p-3">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">User</p>
            <p className="mt-2 font-semibold capitalize">{user?.role || "admin"}</p>
            <p className="text-sm text-slate-300">{user?.nama || "Administrator"}</p>
          </div>
        </div>
      </aside>

      <div className="flex-1">
        <header className="bg-white border-b border-slate-200 px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Buka sidebar"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2.5 rounded-xl border border-slate-200 text-slate-700 bg-slate-50 hover:bg-slate-100"
              >
                ☰
              </button>

              <div>
                <p className="text-sm text-slate-500">Overview</p>
                <h1 className="text-2xl font-bold text-slate-800">
                  {user?.role === "ustadz" ? "Dashboard Ustadz" : "Dashboard Admin"}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowAddSantri(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl font-medium shadow-sm"
              >
                + Tambah Baru
              </button>
              <button
                onClick={logout}
                className="border border-slate-300 px-4 py-2 rounded-xl font-medium hover:bg-slate-100"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        <main className="p-6 space-y-6">
          {activePage === "Laporan" ? (
            <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm uppercase tracking-[0.25em] text-slate-500">
                    Laporan Hafalan
                  </p>
                  <h3 className="mt-2 text-2xl font-bold text-slate-800">
                    Riwayat Laporan Santri
                  </h3>
                </div>
                <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                  {user?.role === "wali" ? "Mode Wali Santri" : "Mode " + (user?.role || "Admin")}
                </span>
              </div>

              <div className="table-scroll-panel">
                <table className="w-full min-w-[680px] text-left border-collapse">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="p-3 font-semibold">Nama</th>
                      <th className="p-3 font-semibold">Kelas</th>
                      <th className="p-3 font-semibold">Surah</th>
                      <th className="p-3 font-semibold">Target</th>
                      <th className="p-3 font-semibold">Progress</th>
                      <th className="p-3 font-semibold">Tanggal</th>
                      <th className="p-3 font-semibold text-right">Download</th>
                    </tr>
                  </thead>

                  <tbody>
                    {(user?.role === "ustadz" ? visibleHafalan : hafalan).map((item) => {
                      const santriDetail = santri.find(
                        (entry) => normalizeClassName(entry.nama) === normalizeClassName(item.nama)
                      );
                      const readyForDownload = canDownloadReport(item);

                      return (
                        <tr key={item.id} className="border-t border-slate-200 align-top">
                          <td className="p-3 font-medium text-slate-700">{item.nama}</td>
                          <td className="p-3 text-slate-600">
                            {santriDetail?.kelas || "-"}
                          </td>
                          <td className="p-3 text-slate-600">{item.surah}</td>
                          <td className="p-3">
                            <span
                              className={[
                                "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
                                item.target === "Selesai"
                                  ? "bg-green-100 text-green-700"
                                  : item.target === "Proses"
                                    ? "bg-yellow-100 text-yellow-700"
                                    : "bg-blue-100 text-blue-700",
                              ].join(" ")}
                            >
                              {item.target}
                            </span>
                          </td>
                          <td className="p-3 min-w-[140px]">
                            <div className="flex items-center gap-2">
                              <div className="h-2.5 w-24 overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className="h-full rounded-full bg-linear-to-r from-emerald-500 to-green-500"
                                  style={{ width: `${item.progress}%` }}
                                />
                              </div>
                              <span className="text-sm font-medium">{item.progress}%</span>
                            </div>
                          </td>
                          <td className="p-3 text-slate-600">
                            {item.tanggal ? new Date(item.tanggal).toLocaleDateString("id-ID") : "-"}
                          </td>
                          <td className="p-3 text-right">
                            {user?.role === "wali" && !readyForDownload ? (
                              <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">
                                Belum Selesai
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleDownloadReport(item)}
                                className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                              >
                                Download PDF
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : (
            <>
              {showAddSantri && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                  <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xl font-bold text-slate-800">Tambah Santri Baru</h3>
                      <button
                        type="button"
                        onClick={() => setShowAddSantri(false)}
                        className="text-slate-500 hover:text-slate-700"
                      >
                        ✕
                      </button>
                    </div>

                    <form onSubmit={handleAddSantri} className="space-y-4">
                      <input
                        type="text"
                        value={newSantriForm.nama}
                        onChange={(e) =>
                          setNewSantriForm((prev) => ({ ...prev, nama: e.target.value }))
                        }
                        placeholder="Nama santri"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500"
                      />

                      <select
                        value={newSantriForm.kelas}
                        onChange={(e) =>
                          setNewSantriForm((prev) => ({ ...prev, kelas: e.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500"
                      >
                        <option value="Aisar">Aisar</option>
                        <option value="Al-Quran">Al-Quran</option>
                      </select>

                      <input
                        type="text"
                        value={newSantriForm.alamat}
                        onChange={(e) =>
                          setNewSantriForm((prev) => ({ ...prev, alamat: e.target.value }))
                        }
                        placeholder="Alamat"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500"
                      />

                      <div className="flex justify-end gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowAddSantri(false)}
                          className="border border-slate-300 px-4 py-2 rounded-xl text-slate-700"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl"
                        >
                          Simpan
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              <section className="rounded-3xl bg-linear-to-r from-emerald-600 via-green-600 to-teal-600 p-6 text-white shadow-lg">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
              <div>
                <p className="text-sm uppercase tracking-[0.25em] text-emerald-100">
                  Selamat datang
                </p>
                <h2 className="mt-2 text-3xl font-bold">{user?.nama || "Administrator"}</h2>
              </div>

              <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3 backdrop-blur-sm">
                <p className="text-xs uppercase tracking-[0.25em] text-emerald-100">Role</p>
                <p className="mt-1 text-xl font-semibold capitalize">{user?.role || "admin"}</p>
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

          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              {
                label: user?.role === "ustadz" ? "Santri Diampu" : "Total Santri",
                value: visibleSantri.length,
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
              <div key={item.label} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">{item.label}</span>
                  <span
                    className={[
                      "p-2 rounded-xl text-lg",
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

                <p className="mt-4 text-3xl font-bold">{item.value}</p>
                <p className="mt-1 text-sm text-slate-500">{item.info}</p>
              </div>
            ))}
          </section>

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
                        className="w-full rounded-t-2xl bg-linear-to-t from-emerald-600 to-green-400"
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
                        className="h-full rounded-full bg-linear-to-r from-sky-500 to-emerald-500"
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

            <div className="table-scroll-panel">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="p-3 font-semibold">Nama</th>
                    <th className="p-3 font-semibold">Surah</th>
                    <th className="p-3 font-semibold">Ayat</th>
                    <th className="p-3 font-semibold">Target</th>
                    <th className="p-3 font-semibold">Progress</th>
                    <th className="p-3 font-semibold">Tanggal</th>
                    <th className="p-3 font-semibold">Laporan</th>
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
                              className="h-full rounded-full bg-linear-to-r from-emerald-500 to-green-500"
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

                      <td className="p-3 align-top">
                        {user?.role === "wali" && !canDownloadReport(item) ? (
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">
                            Belum Selesai
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDownloadReport(item)}
                            disabled={!canDownloadReport(item)}
                            className={[
                              "w-full rounded-xl px-3 py-2 text-sm font-medium",
                              canDownloadReport(item)
                                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                : "cursor-not-allowed bg-slate-200 text-slate-500",
                            ].join(" ")}
                          >
                            Download PDF
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-slate-800">Data Santri</h3>
            </div>

            <div className="table-scroll-panel">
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
                  {(user?.role === "ustadz" ? visibleSantri : santri).map((item) => {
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
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleEditSantri(item)}
                                    className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-2 rounded-lg text-sm"
                                  >
                                    Edit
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

                  {(user?.role === "ustadz" && visibleSantri.length === 0) && (
                    <tr>
                      <td colSpan={user?.role === "ustadz" ? 4 : 5} className="p-4 text-center text-slate-500">
                        Tidak ada santri yang cocok dengan kelas yang Anda ampuh.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
           </>
         )}
       </main>
     </div>
   </div>
 );
}

export default Dashboard;
