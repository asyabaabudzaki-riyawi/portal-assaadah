import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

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

  const isAdmin = user?.role === "admin";
  const adminId = identity(user);

  const loadData = async () => {
    setLoading(true);
    setError("");
    const [usersResult, santriResult] = await Promise.all([
      supabase.from("users").select("*").order("nama", { ascending: true }),
      supabase.from("santri").select("*").order("nama", { ascending: true }),
    ]);

    if (usersResult.error || santriResult.error) {
      const message = usersResult.error?.message || santriResult.error?.message;
      setError(`Data belum dapat dimuat: ${message}`);
    } else {
      setUsers(usersResult.data || []);
      setSantri(santriResult.data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadData();
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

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
    return santri.filter((item) => {
      const matchesClass = classFilter === "Semua Kelas" || item.kelas === classFilter;
      const matchesSearch =
        !query ||
        [item.nama, item.kelas, item.alamat].some((value) =>
          String(value || "").toLowerCase().includes(query)
        );
      return matchesClass && matchesSearch;
    });
  }, [santri, search, classFilter]);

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
      };
      const query = editingSantri
        ? supabase.from("santri").update(payload).eq("id", editingSantri.id)
        : supabase.from("santri").insert({ ...payload, created_by: adminId });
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

  async function logout() {
    await supabase.auth.signOut();
    localStorage.removeItem("user");
    setUser(null);
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-100 p-4">
        <div className="rounded-3xl bg-white p-8 text-center shadow-xl">
          <h1 className="text-2xl font-bold text-slate-900">Akses terbatas</h1>
          <p className="mt-2 text-slate-500">Panel manajemen penuh hanya tersedia untuk admin.</p>
          <button onClick={logout} className="mt-5 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">
            Keluar
          </button>
        </div>
      </div>
    );
  }

  const tabs = [
    ["overview", "Ringkasan"],
    ["users", "Akun Pengguna"],
    ["santri", "Data Santri"],
    ["relations", "Relasi Pengampu"],
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 px-4 py-4 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-emerald-600">Admin Control Center</p>
            <h1 className="text-2xl font-bold text-slate-950">Rumah As-Sa&apos;adah</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-slate-500 sm:inline">{user?.nama || "Administrator"}</span>
            <button onClick={logout} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 p-3 sm:p-6">
        {(error || notice) && (
          <div className={`rounded-2xl border px-4 py-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
            {error || notice}
            <button className="float-right font-bold" onClick={() => { setError(""); setNotice(""); }}>×</button>
          </div>
        )}

        <nav className="grid grid-cols-2 gap-2 rounded-2xl bg-white p-2 shadow-sm sm:flex sm:flex-wrap">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`rounded-xl px-3 py-2 text-sm font-semibold transition sm:px-4 ${activeTab === key ? "bg-emerald-600 text-white shadow" : "text-slate-600 hover:bg-slate-100"}`}
            >
              {label}
            </button>
          ))}
        </nav>

        {activeTab === "overview" && (
          <section className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Total Akun", users.length, "bg-sky-50 text-sky-700"],
                ["Ustadz", teachers.length, "bg-violet-50 text-violet-700"],
                ["Wali Santri", guardians.length, "bg-amber-50 text-amber-700"],
                ["Total Santri", santri.length, "bg-emerald-50 text-emerald-700"],
              ].map(([label, value, color]) => (
                <div key={label} className={`rounded-2xl border border-white p-4 shadow-sm ${color}`}>
                  <p className="text-sm font-medium">{label}</p>
                  <p className="mt-2 text-3xl font-bold">{value}</p>
                </div>
              ))}
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-3xl bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-bold">Santri per Kelas</h2>
                  <button onClick={() => setActiveTab("santri")} className="text-sm font-semibold text-emerald-600">Kelola</button>
                </div>
                <div className="space-y-3">
                  {classes.map((kelas) => {
                    const total = santri.filter((item) => item.kelas === kelas).length;
                    return <div key={kelas} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm"><span>{kelas}</span><b>{total}</b></div>;
                  })}
                </div>
              </div>
              <div className="rounded-3xl bg-gradient-to-br from-emerald-700 to-teal-600 p-6 text-white shadow-lg">
                <p className="text-sm uppercase tracking-widest text-emerald-100">Akses admin</p>
                <h2 className="mt-2 text-2xl font-bold">Semua data dalam satu panel</h2>
                <p className="mt-2 text-sm text-emerald-50">Buat akun, kelola santri, atur kelas, dan hubungkan ustadz serta wali tanpa berpindah halaman.</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button onClick={() => openCreateUser("ustadz")} className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-emerald-700">+ Ustadz</button>
                  <button onClick={openCreateSantri} className="rounded-xl bg-white/15 px-3 py-2 text-sm font-semibold text-white ring-1 ring-white/30">+ Santri</button>
                </div>
              </div>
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

        {loading && <p className="text-center text-sm text-slate-500">Memuat data...</p>}
      </main>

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
            <select required value={santriForm.kelas} onChange={(event) => setSantriForm({ ...santriForm, kelas: event.target.value })} className="w-full rounded-xl border p-3"><option value="">Pilih kelas</option>{classes.map((kelas) => <option key={kelas}>{kelas}</option>)}</select>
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
