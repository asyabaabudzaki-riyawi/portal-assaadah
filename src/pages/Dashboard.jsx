import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

const CLASS_OPTIONS = [
  "Tahfizh",
  "Tahsin",
  "Aisar",
];
const PROGRAM_OPTIONS = ["Al-Quran", "Aisar"];

const emptyUser = {
  nama: "",
  email: "",
  role: "wali",
  username: "",
  nomor_wa: "",
  password: "",
  kelas_ajar: "",
};

const emptySantri = {
  nama: "",
  kelas: "",
  alamat: "",
  wali_id: "",
  ustadz_id: "",
  program: "Al-Quran",
  program_kelas: ["Tahsin"],
};

function identity(user) {
  return user?.auth_id || user?.id || "";
}

function classList(value) {
  if (Array.isArray(value)) return value;
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function Dashboard({ user, setUser }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [users, setUsers] = useState([]);
  const [santri, setSantri] = useState([]);
  const [reports, setReports] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [userForm, setUserForm] = useState(emptyUser);
  const [santriForm, setSantriForm] = useState(emptySantri);
  const [editingUser, setEditingUser] = useState(null);
  const [editingSantri, setEditingSantri] = useState(null);
  const [showUserForm, setShowUserForm] = useState(false);
  const [showSantriForm, setShowSantriForm] = useState(false);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("Semua Kelas");
  const [reportForm, setReportForm] = useState({
    santri_id: "",
    tanggal: new Date().toISOString().slice(0, 10),
    kehadiran: "Hadir",
    hafalan: "",
    pembelajaran: "",
    catatan: "",
    nilai_kelancaran_hafalan: "",
    nilai_kelancaran_bacaan: "",
  });
  const [selectedChildId, setSelectedChildId] = useState("");

  const isAdmin = user?.role === "admin";
  const isUstadz = user?.role === "ustadz";
  const isWali = user?.role === "wali";
  const visibleSantri = useMemo(() => {
    if (isAdmin) return santri;
    const currentId = identity(user);
    if (isUstadz) return santri.filter((item) => String(item.ustadz_id) === String(currentId));
    if (isWali) return santri.filter((item) => String(item.wali_id) === String(currentId));
    return [];
  }, [isAdmin, isUstadz, isWali, santri, user]);
  const visibleReports = useMemo(() => {
    if (isAdmin) return reports;
    const ids = new Set(visibleSantri.map((item) => String(item.id)));
    return reports.filter((item) => {
      const isVisible = ids.has(String(item.santri_id));
      return isVisible && (!isWali || !selectedChildId || String(item.santri_id) === String(selectedChildId));
    });
  }, [isAdmin, isWali, reports, selectedChildId, visibleSantri]);
  const reportCharts = useMemo(() => {
    const attendanceCount = ["Hadir", "Izin", "Sakit", "Alpa"].map((status) => ({
      label: status,
      total: attendance.filter((item) => {
        const childIds = new Set(visibleSantri.map((santriItem) => String(santriItem.id)));
        return childIds.has(String(item.santri_id)) && String(item.status || "").toLowerCase() === status.toLowerCase();
      }).length,
    }));
    const activity = [...new Set(visibleReports.map((item) => item.tanggal).filter(Boolean))]
      .slice(0, 7)
      .reverse()
      .map((date) => ({
        label: new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", { day: "2-digit", month: "short" }),
        total: visibleReports.filter((item) => item.tanggal === date).length,
      }));
    const maxAttendance = Math.max(...attendanceCount.map((item) => item.total), 1);
    const maxActivity = Math.max(...activity.map((item) => item.total), 1);
    return { attendanceCount, activity, maxAttendance, maxActivity };
  }, [attendance, visibleReports, visibleSantri]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    const currentId = identity(user);
    const santriQuery = isAdmin
      ? supabase.from("santri").select("*").order("nama", { ascending: true })
      : isUstadz
        ? supabase.from("santri").select("*").eq("ustadz_id", currentId).order("nama", { ascending: true })
        : supabase.from("santri").select("*").eq("wali_id", currentId).order("nama", { ascending: true });
    const [usersResult, santriResult, reportsResult, attendanceResult] = await Promise.all([
      isAdmin
        ? supabase.from("users").select("*").order("nama", { ascending: true })
        : Promise.resolve({ data: [], error: null }),
      santriQuery,
      supabase.from("laporan").select("*").order("tanggal", { ascending: false }),
      supabase.from("kehadiran").select("*").order("tanggal", { ascending: false }),
    ]);

    if (usersResult.error || santriResult.error || reportsResult.error || attendanceResult.error) {
      const message = usersResult.error?.message || santriResult.error?.message || reportsResult.error?.message || attendanceResult.error?.message;
      setError(`Data belum dapat dimuat: ${message}`);
    } else {
      setUsers(usersResult.data || []);
      setSantri(santriResult.data || []);
      setReports(reportsResult.data || []);
      setAttendance(attendanceResult.data || []);
    }
    setLoading(false);
  }, [isAdmin, isUstadz, user]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadData();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadData]);

  const teachers = useMemo(
    () => users.filter((item) => item.role === "ustadz" && item.aktif !== false),
    [users]
  );
  const guardians = useMemo(
    () => users.filter((item) => item.role === "wali" && item.aktif !== false),
    [users]
  );
  const classes = useMemo(() => {
    const values = new Set(CLASS_OPTIONS);
    santri.forEach((item) => item.kelas && values.add(item.kelas));
    return Array.from(values);
  }, [santri]);
  const filteredSantri = useMemo(() => {
    const query = search.trim().toLowerCase();
    return visibleSantri.filter((item) => {
      const matchesClass = classFilter === "Semua Kelas" || item.kelas === classFilter;
      const matchesSearch =
        !query ||
        [item.nama, item.kelas, item.alamat].some((value) =>
          String(value || "").toLowerCase().includes(query)
        );
      return matchesClass && matchesSearch;
    });
  }, [visibleSantri, search, classFilter]);

  const userName = (id) => {
    const found = users.find((item) => String(identity(item)) === String(id));
    return found?.nama || "Belum dihubungkan";
  };

  const openCreateUser = (role = "wali") => {
    setEditingUser(null);
    setUserForm({ ...emptyUser, role });
    setShowUserForm(true);
  };

  const openEditUser = (item) => {
    setEditingUser(item);
    setUserForm({
      ...emptyUser,
      ...item,
      kelas_ajar: classList(item.kelas_ajar).join(", "),
      password: "",
    });
    setShowUserForm(true);
  };

  const openCreateSantri = () => {
    setEditingSantri(null);
    setSantriForm(emptySantri);
    setShowSantriForm(true);
  };

  const openEditSantri = (item) => {
    setEditingSantri(item);
    setSantriForm({
      nama: item.nama || "",
      kelas: item.kelas || "",
      alamat: item.alamat || "",
      wali_id: item.wali_id || "",
      ustadz_id: item.ustadz_id || "",
      program: item.program || (item.kelas === "Aisar" ? "Aisar" : "Al-Quran"),
      program_kelas: item.program_kelas || [item.kelas || "Tahsin"],
    });
    setShowSantriForm(true);
  };

  const saveUser = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const form = { ...userForm, nama: userForm.nama.trim() };
      if (!form.nama) throw new Error("Nama user wajib diisi.");

      if (!editingUser) {
        if (!form.password) throw new Error("Password wajib diisi.");
        const response = await fetch("/api/create-user", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama: form.nama,
            email: form.email || null,
            role: form.role,
            username: form.role === "wali" ? null : form.username,
            nomor_wa: form.role === "wali" ? form.nomor_wa : null,
            password: form.password,
          }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Gagal membuat akun.");

        const createdId = result.user?.id;
        if (form.role === "ustadz" && form.kelas_ajar && createdId) {
          const { error: assignmentError } = await supabase
            .from("users")
            .update({ kelas_ajar: classList(form.kelas_ajar) })
            .eq("auth_id", createdId);
          if (assignmentError) throw assignmentError;
        }
        setNotice("Akun baru berhasil dibuat.");
      } else {
        const payload = {
          nama: form.nama,
          role: form.role,
          username: form.role === "wali" ? null : form.username || null,
          nomor_wa: form.role === "wali" ? form.nomor_wa || null : null,
          kelas_ajar: form.role === "ustadz" ? classList(form.kelas_ajar) : [],
        };
        const { error: updateError } = await supabase
          .from("users")
          .update(payload)
          .eq("id", editingUser.id);
        if (updateError) throw updateError;
        setNotice("Data user berhasil diperbarui.");
      }
      setShowUserForm(false);
      await loadData();
    } catch (saveError) {
      setError(saveError.message || "Gagal menyimpan user.");
    } finally {
      setSaving(false);
    }
  };

  const toggleUser = async (item) => {
    const { error: updateError } = await supabase
      .from("users")
      .update({ aktif: item.aktif === false })
      .eq("id", item.id);
    if (updateError) setError(updateError.message);
    else {
      setNotice(item.aktif === false ? "Akun diaktifkan." : "Akun dinonaktifkan.");
      loadData();
    }
  };

  const deleteUser = async (item) => {
    if (!window.confirm(`Hapus profil ${item.nama}? Akun Auth tidak dihapus otomatis.`)) return;
    const { error: deleteError } = await supabase.from("users").delete().eq("id", item.id);
    if (deleteError) setError(deleteError.message);
    else {
      setNotice("Profil user berhasil dihapus.");
      loadData();
    }
  };

  const saveSantri = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (!santriForm.nama || !santriForm.kelas || !santriForm.alamat) {
        throw new Error("Nama, kelas, dan alamat santri wajib diisi.");
      }
      const payload = {
        nama: santriForm.nama.trim(),
        kelas: santriForm.kelas,
        alamat: santriForm.alamat.trim(),
        wali_id: santriForm.wali_id || null,
        ustadz_id: santriForm.ustadz_id || null,
        program: santriForm.program,
        program_kelas: santriForm.program === "Aisar" ? ["Aisar"] : santriForm.program_kelas,
      };
      const query = editingSantri
        ? supabase.from("santri").update(payload).eq("id", editingSantri.id)
        : supabase.from("santri").insert(payload);
      const { error: saveError } = await query;
      if (saveError) throw saveError;
      setShowSantriForm(false);
      setNotice(editingSantri ? "Data santri berhasil diperbarui." : "Santri berhasil ditambahkan.");
      await loadData();
    } catch (saveError) {
      setError(saveError.message || "Gagal menyimpan santri.");
    } finally {
      setSaving(false);
    }
  };

  const deleteSantri = async (item) => {
    if (!window.confirm(`Hapus data santri ${item.nama}?`)) return;
    const { error: deleteError } = await supabase.from("santri").delete().eq("id", item.id);
    if (deleteError) setError(deleteError.message);
    else {
      setNotice("Data santri berhasil dihapus.");
      loadData();
    }
  };

  const saveReport = async (event) => {
    event.preventDefault();
    if (!reportForm.santri_id) {
      setError("Pilih santri terlebih dahulu.");
      return;
    }
    setSaving(true);
    const payload = {
      santri_id: reportForm.santri_id,
      ustadz_id: identity(user),
      tanggal: reportForm.tanggal,
      kehadiran: reportForm.kehadiran,
      hafalan: reportForm.hafalan,
      pembelajaran: reportForm.pembelajaran,
      catatan: reportForm.catatan,
      nilai_kelancaran_hafalan: reportForm.nilai_kelancaran_hafalan || null,
      nilai_kelancaran_bacaan: reportForm.nilai_kelancaran_bacaan || null,
    };
    const [reportResult, attendanceResult] = await Promise.all([
      supabase.from("laporan").insert(payload),
      supabase.from("kehadiran").insert({
        santri_id: reportForm.santri_id,
        ustadz_id: identity(user),
        tanggal: reportForm.tanggal,
        status: reportForm.kehadiran,
        catatan: reportForm.catatan,
      }),
    ]);
    if (reportResult.error || attendanceResult.error) {
      setError(reportResult.error?.message || attendanceResult.error?.message || "Gagal menyimpan laporan.");
    } else {
      setNotice("Kehadiran dan laporan pembelajaran berhasil disimpan.");
      setReportForm({ ...reportForm, hafalan: "", pembelajaran: "", catatan: "", nilai_kelancaran_hafalan: "", nilai_kelancaran_bacaan: "" });
      loadData();
    }
    setSaving(false);
  };

  async function logout() {
    await supabase.auth.signOut();
    localStorage.removeItem("user");
    setUser(null);
  }

  const tabs = [
    ["overview", "Ringkasan"],
    ...(isAdmin ? [["users", "Akun Pengguna"], ["santri", "Data Santri"], ["relations", "Relasi Pengampu"]] : []),
    ["reports", isWali ? "Laporan Santri" : "Input Laporan"],
  ];

  return (
    <div className="portal-shell text-slate-800">
      <div className="portal-surface grid overflow-hidden lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="portal-sidebar hidden min-h-[220px] flex-col justify-between p-5 lg:flex lg:min-h-screen">
          <div>
            <div className="mb-6 flex items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-lg font-extrabold text-amber-300 ring-1 ring-white/10">
                RA
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-emerald-100/80">Portal</p>
                <h2 className="text-xl font-bold text-white">Assa&apos;adah</h2>
              </div>
            </div>

            <nav className="space-y-2">
              {tabs.map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  className={`flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left text-sm font-semibold transition ${activeTab === key ? "bg-white text-emerald-900 shadow-lg shadow-emerald-950/10" : "text-emerald-50/80 hover:bg-white/5 hover:text-white"}`}
                >
                  <span>{label}</span>
                  <span className={`h-2.5 w-2.5 rounded-full ${activeTab === key ? "bg-emerald-600" : "bg-white/30"}`} />
                </button>
              ))}
            </nav>
          </div>

          <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-100/75">Akun</p>
            <p className="mt-2 text-lg font-bold text-white">{user?.nama || "Administrator"}</p>
            <p className="mt-1 text-xs capitalize text-emerald-100/80">{user?.role || "admin"}</p>
          </div>
        </aside>

        <main className="bg-slate-50/70 p-3 sm:p-6">
          <header className="mb-6 rounded-[24px] border border-emerald-100 bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-800 p-4 text-white shadow-lg shadow-emerald-950/10 sm:rounded-[28px] sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-200 sm:text-[11px]">
                  {isAdmin ? "Admin Control Center" : isUstadz ? "Ruang Ustadz" : "Ruang Wali Santri"}
                </p>
                <h1 className="mt-2 text-xl font-extrabold sm:text-2xl lg:text-3xl">Selamat Datang di Rumah As-Sa&apos;adah</h1>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button className="rounded-full border border-white/20 bg-white/10 px-3 py-2 text-[10px] font-semibold text-emerald-50 hover:bg-white/15 sm:text-xs">
                  🔔 Notifikasi
                </button>
                <button onClick={logout} className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-emerald-900 shadow-sm transition hover:bg-emerald-50 sm:px-4 sm:text-sm">
                  Logout
                </button>
              </div>
            </div>
          </header>

          <nav className="mb-5 grid grid-cols-2 gap-2 rounded-2xl bg-white p-2 shadow-sm lg:hidden">
            {tabs.map(([key, label]) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`rounded-xl px-3 py-2 text-center text-xs font-semibold transition ${activeTab === key ? "bg-emerald-600 text-white shadow" : "text-slate-600 hover:bg-slate-100"}`}
              >
                {label}
              </button>
            ))}
          </nav>

          {(error || notice) && (
            <div className={`mb-5 rounded-2xl border px-4 py-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
              {error || notice}
              <button className="float-right font-bold" onClick={() => { setError(""); setNotice(""); }}>×</button>
            </div>
          )}

          {activeTab === "overview" && (
          <section className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(isAdmin
                ? [
                    ["Total Akun", users.length, "bg-sky-50 text-sky-700"],
                    ["Ustadz", teachers.length, "bg-violet-50 text-violet-700"],
                    ["Wali Santri", guardians.length, "bg-amber-50 text-amber-700"],
                    ["Total Santri", santri.length, "bg-emerald-50 text-emerald-700"],
                    ["Kehadiran Tercatat", attendance.length, "bg-cyan-50 text-cyan-700"],
                  ]
                : [
                    ["Santri Terhubung", visibleSantri.length, "bg-emerald-50 text-emerald-700"],
                    ["Laporan Tersedia", visibleReports.length, "bg-cyan-50 text-cyan-700"],
                  ]
              ).map(([label, value, color]) => (
                <div key={label} className={`portal-stat p-4 ${color}`}>
                  <p className="relative text-xs font-medium sm:text-sm">{label}</p>
                  <p className="relative mt-3 text-2xl font-extrabold sm:text-3xl">{value}</p>
                </div>
              ))}
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              {isWali && (
                <div className="portal-card p-4 sm:p-5 lg:col-span-2">
                  <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-600 sm:text-xs">Keluarga</p>
                      <h2 className="text-lg font-bold text-slate-900 sm:text-xl">Anak yang Terhubung</h2>
                      <p className="text-sm text-slate-500">Daftar anak yang terhubung dengan akun wali ini.</p>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700 sm:text-sm">
                      {visibleSantri.length} anak
                    </span>
                  </div>
                  {visibleSantri.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-500">
                      Belum ada data anak yang terhubung.
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {visibleSantri.map((item) => (
                        <button key={item.id} type="button" onClick={() => { setSelectedChildId(String(item.id)); setActiveTab("reports"); }} className="w-full rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md">
                          <div className="flex items-start gap-3">
                            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-600 font-bold text-white">
                              {String(item.nama || "?").slice(0, 1).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <h3 className="truncate font-bold text-slate-900">{item.nama}</h3>
                              <p className="mt-1 text-sm text-slate-600">{item.program || "Al-Quran"}</p>
                            </div>
                          </div>
                          <div className="mt-4 space-y-2 text-sm text-slate-600">
                            <p><span className="font-semibold text-slate-800">Kelas:</span> {classList(item.program_kelas).join(", ") || item.kelas || "-"}</p>
                            <p><span className="font-semibold text-slate-800">Ustadz:</span> {userName(item.ustadz_id)}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="rounded-3xl bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-bold">Santri per Kelas</h2>
                  <button onClick={() => setActiveTab("santri")} className="text-sm font-semibold text-emerald-600">Kelola</button>
                </div>
                <div className="space-y-3">
                  {classes.map((kelas) => {
                    const total = visibleSantri.filter((item) => item.kelas === kelas).length;
                    return <div key={kelas} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm"><span>{kelas}</span><b>{total}</b></div>;
                  })}
                </div>
              </div>
              {isAdmin ? (
                <div className="rounded-3xl bg-gradient-to-br from-emerald-700 to-teal-600 p-6 text-white shadow-lg">
                  <p className="text-sm uppercase tracking-widest text-emerald-100">Akses admin</p>
                  <h2 className="mt-2 text-2xl font-bold">Semua data dalam satu panel</h2>
                  <p className="mt-2 text-sm text-emerald-50">Buat akun, kelola santri, atur kelas, dan hubungkan ustadz serta wali tanpa berpindah halaman.</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <button onClick={() => openCreateUser("ustadz")} className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-emerald-700">+ Ustadz</button>
                    <button onClick={openCreateSantri} className="rounded-xl bg-white/15 px-3 py-2 text-sm font-semibold text-white ring-1 ring-white/30">+ Santri</button>
                  </div>
                </div>
              ) : (
                <div className="rounded-3xl bg-gradient-to-br from-emerald-700 to-teal-600 p-6 text-white shadow-lg">
                  <p className="text-sm uppercase tracking-widest text-emerald-100">Ruang {isWali ? "Wali Santri" : "Ustadz"}</p>
                  <h2 className="mt-2 text-2xl font-bold">Laporan santri Anda</h2>
                  <p className="mt-2 text-sm text-emerald-50">Hanya data santri yang terhubung dengan akun ini yang ditampilkan.</p>
                  <button onClick={() => setActiveTab("reports")} className="mt-5 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-emerald-700">Buka Laporan</button>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === "users" && (
          <section className="rounded-3xl bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="text-xl font-bold">Akun Admin, Ustadz, dan Wali</h2><p className="text-sm text-slate-500">Kelola akses dan kelas yang diampu ustadz.</p></div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => openCreateUser("admin")} className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-white">+ Admin</button>
                <button onClick={() => openCreateUser("ustadz")} className="rounded-xl bg-violet-600 px-3 py-2 text-sm font-semibold text-white">+ Ustadz</button>
                <button onClick={() => openCreateUser("wali")} className="rounded-xl bg-amber-500 px-3 py-2 text-sm font-semibold text-white">+ Wali</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Nama</th><th className="p-3">Role</th><th className="p-3">Login</th><th className="p-3">Kelas Ustadz</th><th className="p-3">Status</th><th className="p-3">Aksi</th></tr></thead>
                <tbody>{users.map((item) => <tr key={item.id} className="border-t border-slate-100">
                  <td className="p-3 font-semibold">{item.nama || "-"}</td>
                  <td className="p-3 capitalize">{item.role}</td>
                  <td className="p-3">{item.username || item.nomor_wa || item.email || "-"}</td>
                  <td className="p-3">{classList(item.kelas_ajar).join(", ") || "-"}</td>
                  <td className="p-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${item.aktif === false ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>{item.aktif === false ? "Nonaktif" : "Aktif"}</span></td>
                  <td className="flex gap-2 p-3"><button onClick={() => openEditUser(item)} className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold">Edit</button><button onClick={() => toggleUser(item)} className="rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">{item.aktif === false ? "Aktifkan" : "Nonaktifkan"}</button><button onClick={() => deleteUser(item)} className="rounded-lg bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">Hapus</button></td>
                </tr>)}</tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === "santri" && (
          <section className="rounded-3xl bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div><h2 className="text-xl font-bold">Data Santri</h2><p className="text-sm text-slate-500">Atur kelas, wali, dan ustadz pengampu.</p></div>
              <button onClick={openCreateSantri} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">+ Tambah Santri</button>
            </div>
            <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_220px]"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama, kelas, alamat..." className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-emerald-500" /><select value={classFilter} onChange={(event) => setClassFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"><option>Semua Kelas</option>{classes.map((kelas) => <option key={kelas}>{kelas}</option>)}</select></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Nama</th><th className="p-3">Kelas</th><th className="p-3">Ustadz Pengampu</th><th className="p-3">Wali</th><th className="p-3">Alamat</th><th className="p-3">Aksi</th></tr></thead>
                <tbody>{filteredSantri.map((item) => <tr key={item.id} className="border-t border-slate-100"><td className="p-3 font-semibold">{item.nama}</td><td className="p-3">{item.kelas}</td><td className="p-3">{userName(item.ustadz_id)}</td><td className="p-3">{userName(item.wali_id)}</td><td className="p-3">{item.alamat}</td><td className="flex gap-2 p-3"><button onClick={() => openEditSantri(item)} className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold">Edit</button><button onClick={() => deleteSantri(item)} className="rounded-lg bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">Hapus</button></td></tr>)}</tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === "relations" && (
          <section className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-3xl bg-white p-5 shadow-sm"><h2 className="mb-4 text-lg font-bold">Kelas Ustadz</h2>{teachers.map((item) => <div key={item.id} className="mb-2 rounded-xl border border-slate-100 p-3"><p className="font-semibold">{item.nama}</p><p className="text-sm text-slate-500">{classList(item.kelas_ajar).join(", ") || "Belum ada kelas"}</p></div>)}</div>
            <div className="rounded-3xl bg-white p-5 shadow-sm"><h2 className="mb-4 text-lg font-bold">Ringkasan Relasi Santri</h2>{santri.map((item) => <div key={item.id} className="mb-2 rounded-xl border border-slate-100 p-3 text-sm"><b>{item.nama}</b><p className="text-slate-500">{userName(item.ustadz_id)} · {userName(item.wali_id)}</p></div>)}</div>
          </section>
        )}

        {activeTab === "reports" && (
          <section className="space-y-5">
            <button onClick={() => setActiveTab("overview")} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              ← Kembali ke Dashboard
            </button>
            <div className="rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800 p-5 text-white shadow-xl sm:p-6">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-200">Pusat Mutaba&apos;ah</p>
                  <h2 className="mt-1 text-2xl font-bold">Grafik Laporan Pembelajaran</h2>
                  <p className="mt-1 text-sm text-emerald-100">Ringkasan perkembangan santri yang terhubung dengan akun ini.</p>
                </div>
                <span className="rounded-full border border-amber-200/30 bg-amber-200/10 px-3 py-1 text-xs font-semibold text-amber-100">Rumah As-Sa&apos;adah</span>
              </div>
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-3xl bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div><h3 className="font-bold text-slate-900">Kehadiran Santri</h3><p className="text-xs text-slate-500">Distribusi status kehadiran</p></div>
                  <span className="text-2xl">📊</span>
                </div>
                <div className="flex h-44 items-end justify-around gap-3 border-b border-slate-100 px-2 pb-0">
                  {reportCharts.attendanceCount.map((item) => (
                    <div key={item.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                      <span className="text-xs font-bold text-slate-600">{item.total}</span>
                      <div className={`w-full max-w-12 rounded-t-xl ${item.label === "Hadir" ? "bg-emerald-500" : item.label === "Izin" ? "bg-amber-400" : item.label === "Sakit" ? "bg-sky-400" : "bg-rose-400"}`} style={{ height: `${Math.max((item.total / reportCharts.maxAttendance) * 78, item.total ? 10 : 3)}%` }} />
                      <span className="text-[11px] text-slate-500">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-3xl bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div><h3 className="font-bold text-slate-900">Aktivitas Laporan</h3><p className="text-xs text-slate-500">Jumlah laporan per tanggal</p></div>
                  <span className="text-2xl">📈</span>
                </div>
                <div className="flex h-44 items-end gap-2 border-b border-slate-100">
                  {reportCharts.activity.length ? reportCharts.activity.map((item) => (
                    <div key={item.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                      <span className="text-xs font-bold text-slate-600">{item.total}</span>
                      <div className="w-full max-w-12 rounded-t-xl bg-gradient-to-t from-teal-600 to-emerald-400" style={{ height: `${Math.max((item.total / reportCharts.maxActivity) * 78, item.total ? 10 : 3)}%` }} />
                      <span className="text-[10px] text-slate-500">{item.label}</span>
                    </div>
                  )) : <p className="m-auto text-sm text-slate-400">Belum ada aktivitas laporan.</p>}
                </div>
              </div>
            </div>
            {!isWali && (
              <form onSubmit={saveReport} className="rounded-3xl bg-white p-5 shadow-sm">
                <h2 className="text-xl font-bold">Input Kehadiran & Laporan</h2>
                <p className="mb-4 text-sm text-slate-500">Ustadz mengisi laporan santri yang diampu. Admin dapat mengisi seluruh santri.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <select required value={reportForm.santri_id} onChange={(event) => setReportForm({ ...reportForm, santri_id: event.target.value })} className="rounded-xl border p-3">
                    <option value="">Pilih santri</option>
                    {visibleSantri.map((item) => <option key={item.id} value={item.id}>{item.nama} — {item.kelas}</option>)}
                  </select>
                  <input required type="date" value={reportForm.tanggal} onChange={(event) => setReportForm({ ...reportForm, tanggal: event.target.value })} className="rounded-xl border p-3" />
                  <select value={reportForm.kehadiran} onChange={(event) => setReportForm({ ...reportForm, kehadiran: event.target.value })} className="rounded-xl border p-3">
                    <option>Hadir</option><option>Izin</option><option>Sakit</option><option>Alpa</option>
                  </select>
                  <input value={reportForm.hafalan} onChange={(event) => setReportForm({ ...reportForm, hafalan: event.target.value })} placeholder="Hafalan hari ini" className="rounded-xl border p-3" />
                  {reportForm.santri_id && santri.find((item) => String(item.id) === String(reportForm.santri_id))?.program !== "Aisar" && (
                    <input type="number" min="0" max="100" value={reportForm.nilai_kelancaran_hafalan} onChange={(event) => setReportForm({ ...reportForm, nilai_kelancaran_hafalan: event.target.value })} placeholder="Nilai kelancaran hafalan (0-100)" className="rounded-xl border p-3" />
                  )}
                  <input type="number" min="0" max="100" value={reportForm.nilai_kelancaran_bacaan} onChange={(event) => setReportForm({ ...reportForm, nilai_kelancaran_bacaan: event.target.value })} placeholder="Nilai kelancaran bacaan (0-100)" className="rounded-xl border p-3" />
                  <textarea value={reportForm.pembelajaran} onChange={(event) => setReportForm({ ...reportForm, pembelajaran: event.target.value })} placeholder="Materi pembelajaran" rows="2" className="rounded-xl border p-3" />
                  <textarea value={reportForm.catatan} onChange={(event) => setReportForm({ ...reportForm, catatan: event.target.value })} placeholder="Catatan untuk wali" rows="2" className="rounded-xl border p-3" />
                </div>
                <button disabled={saving} className="mt-4 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">{saving ? "Menyimpan..." : "Simpan Laporan"}</button>
              </form>
            )}
            <div className="rounded-3xl bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-xl font-bold">{isWali ? "Laporan Santri Terhubung" : "Riwayat Laporan"}</h2>
              {isWali && visibleSantri.length > 0 && (
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <label htmlFor="child-report-filter" className="text-sm font-semibold text-slate-700">
                    Pilih anak:
                  </label>
                  <select
                    id="child-report-filter"
                    value={selectedChildId}
                    onChange={(event) => setSelectedChildId(event.target.value)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  >
                    <option value="">Semua anak</option>
                    {visibleSantri.map((item) => (
                      <option key={item.id} value={item.id}>{item.nama}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-3">
                {visibleReports.length === 0 && <p className="text-sm text-slate-500">Belum ada laporan.</p>}
                {visibleReports.map((item) => {
                  const child = santri.find((santriItem) => String(santriItem.id) === String(item.santri_id));
                  return <article key={item.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                    <div className="flex flex-wrap justify-between gap-2"><b>{child?.nama || item.nama || "Santri"}</b><span className="text-sm text-slate-500">{item.tanggal}</span></div>
                    <p className="mt-2 text-sm"><b>Kehadiran:</b> {item.kehadiran || item.status || "-"}</p>
                    <p className="text-sm"><b>Hafalan:</b> {item.hafalan || "-"}</p>
                    {item.nilai_kelancaran_hafalan !== null && item.nilai_kelancaran_hafalan !== undefined && <p className="text-sm"><b>Nilai kelancaran hafalan:</b> {item.nilai_kelancaran_hafalan}</p>}
                    {item.nilai_kelancaran_bacaan !== null && item.nilai_kelancaran_bacaan !== undefined && <p className="text-sm"><b>Nilai kelancaran bacaan:</b> {item.nilai_kelancaran_bacaan}</p>}
                    <p className="text-sm"><b>Pembelajaran:</b> {item.pembelajaran || "-"}</p>
                    {item.catatan && <p className="mt-2 text-sm text-slate-600">{item.catatan}</p>}
                  </article>;
                })}
              </div>
            </div>
          </section>
        )}

        {loading && <p className="text-center text-sm text-slate-500">Memuat data...</p>}
      </main>
    </div>

      {showUserForm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-3">
          <form onSubmit={saveUser} className="max-h-[92vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-xl font-bold">{editingUser ? "Edit User" : "Tambah Akun"}</h2><button type="button" onClick={() => setShowUserForm(false)} className="text-xl">×</button></div>
            <input required value={userForm.nama} onChange={(event) => setUserForm({ ...userForm, nama: event.target.value })} placeholder="Nama lengkap" className="w-full rounded-xl border p-3" />
            {!editingUser && <input type="email" value={userForm.email} onChange={(event) => setUserForm({ ...userForm, email: event.target.value })} placeholder="Email (opsional untuk wali)" className="w-full rounded-xl border p-3" />}
            <div className="grid gap-3 sm:grid-cols-2"><select value={userForm.role} disabled={Boolean(editingUser)} onChange={(event) => setUserForm({ ...userForm, role: event.target.value })} className="rounded-xl border p-3"><option value="admin">Admin</option><option value="ustadz">Ustadz</option><option value="wali">Wali</option></select>{!editingUser && <input required value={userForm.password} onChange={(event) => setUserForm({ ...userForm, password: event.target.value })} type="password" placeholder="Password min. 6 karakter" className="rounded-xl border p-3" />}</div>
            {userForm.role === "wali" ? <input value={userForm.nomor_wa} onChange={(event) => setUserForm({ ...userForm, nomor_wa: event.target.value })} placeholder="Nomor WhatsApp wali" className="w-full rounded-xl border p-3" /> : <input value={userForm.username} onChange={(event) => setUserForm({ ...userForm, username: event.target.value })} placeholder="Username" className="w-full rounded-xl border p-3" />}
            {userForm.role === "ustadz" && <input value={userForm.kelas_ajar} onChange={(event) => setUserForm({ ...userForm, kelas_ajar: event.target.value })} placeholder="Kelas diampu, pisahkan dengan koma" className="w-full rounded-xl border p-3" />}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => setShowUserForm(false)} className="rounded-xl border px-4 py-3">Batal</button><button disabled={saving} className="rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white">{saving ? "Menyimpan..." : "Simpan"}</button></div>
          </form>
        </div>
      )}

      {showSantriForm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-3">
          <form onSubmit={saveSantri} className="max-h-[92vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-xl font-bold">{editingSantri ? "Edit Santri" : "Tambah Santri"}</h2><button type="button" onClick={() => setShowSantriForm(false)} className="text-xl">×</button></div>
            <input required value={santriForm.nama} onChange={(event) => setSantriForm({ ...santriForm, nama: event.target.value })} placeholder="Nama santri" className="w-full rounded-xl border p-3" />
            <select required value={santriForm.program} onChange={(event) => setSantriForm({ ...santriForm, program: event.target.value, kelas: event.target.value === "Aisar" ? "Aisar" : (santriForm.program_kelas[0] || "") })} className="w-full rounded-xl border p-3"><option value="">Pilih program</option>{PROGRAM_OPTIONS.map((program) => <option key={program}>{program}</option>)}</select>
            {santriForm.program === "Al-Quran" ? (
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="mb-2 text-sm font-semibold">Pilih kelas Al-Quran (boleh lebih dari satu)</p>
                <div className="grid grid-cols-2 gap-2">
                  {["Tahfizh", "Tahsin"].map((kelas) => <label key={kelas} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={santriForm.program_kelas.includes(kelas)} onChange={(event) => { const next = event.target.checked ? [...santriForm.program_kelas, kelas] : santriForm.program_kelas.filter((item) => item !== kelas); setSantriForm({ ...santriForm, program_kelas: next, kelas: next[0] || "" }); }} />{kelas}</label>)}
                </div>
              </div>
            ) : <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Kelas Aisar ditentukan oleh admin/ustadz saat mengatur santri.</div>}
            <textarea required value={santriForm.alamat} onChange={(event) => setSantriForm({ ...santriForm, alamat: event.target.value })} placeholder="Alamat" rows="2" className="w-full rounded-xl border p-3" />
            <select value={santriForm.ustadz_id} onChange={(event) => setSantriForm({ ...santriForm, ustadz_id: event.target.value })} className="w-full rounded-xl border p-3"><option value="">Pilih ustadz pengampu</option>{teachers.map((item) => <option key={item.id} value={identity(item)}>{item.nama} — {classList(item.kelas_ajar).join(", ") || "kelas belum diatur"}</option>)}</select>
            <select value={santriForm.wali_id} onChange={(event) => setSantriForm({ ...santriForm, wali_id: event.target.value })} className="w-full rounded-xl border p-3"><option value="">Pilih wali santri</option>{guardians.map((item) => <option key={item.id} value={identity(item)}>{item.nama} — {item.nomor_wa || item.email || ""}</option>)}</select>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => setShowSantriForm(false)} className="rounded-xl border px-4 py-3">Batal</button><button disabled={saving} className="rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white">{saving ? "Menyimpan..." : "Simpan Santri"}</button></div>
          </form>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
