import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { generateHafalanPdf } from "../lib/reportPdf";
import { supabase } from "../lib/supabase";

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
    progress: 100,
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
    progress: 50,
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
    progress: 20,
  },
];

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

function getStatusColor(target) {
  if (target === "Selesai") return "bg-green-100 text-green-700";
  if (target === "Proses") return "bg-yellow-100 text-yellow-700";
  return "bg-blue-100 text-blue-700";
}

function ReportPage({ user, setUser }) {
  const navigate = useNavigate();
  const [santri, setSantri] = useState([]);
  const [hafalan, setHafalan] = useState([]);

  useEffect(() => {
    async function loadSantri() {
      const { data, error } = await supabase.from("santri").select("*");
      if (!error) setSantri((data || []).slice().sort(sortByNamaAsc));
    }

    async function loadHafalan() {
      try {
        const { data, error } = await supabase
          .from("hafalan")
          .select("*")
          .order("updated_at", { ascending: false });

        if (!error && data && data.length > 0) {
          const normalized = data.map((item, index) => {
            const ayat = Number(item.ayat ?? item.ayat_selesai ?? item.ayat_terakhir ?? 0);
            const totalAyat = Number(
              item.total_ayat ?? item.totalAyat ?? item.target_ayat ?? (ayat || 1)
            );
            const progress = Math.min(100, Math.max(0, Math.round((ayat / totalAyat) * 100)));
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

          setHafalan(normalized.sort(sortByNamaAsc));
          return;
        }
      } catch (err) {
        console.error("Gagal memuat hafalan:", err);
      }

      setHafalan(fallbackHafalan.sort(sortByNamaAsc));
    }

    loadSantri();
    loadHafalan();
  }, []);

  const isReportApproved = (item) => {
    const normalizedStatus = String(item?.status ?? item?.target ?? item?.approval ?? "")
      .trim()
      .toLowerCase();

    return (
      ["selesai", "disetujui", "approved", "acc", "accepted"].includes(normalizedStatus) ||
      Number(item?.progress ?? 0) >= 100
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

  const logout = () => {
    localStorage.removeItem("user");
    setUser(null);
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <header className="border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.25em] text-slate-500">Laporan</p>
            <h1 className="text-2xl font-bold text-slate-800">Riwayat Laporan Hafalan</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Kembali ke Dashboard
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="p-4 sm:p-6">
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-800">Daftar Laporan Hafalan</h2>
              <p className="text-sm text-slate-500">Status dan unduhan laporan sesuai role pengguna</p>
            </div>
            <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
              {user?.role === "wali" ? "Wali Santri" : user?.role || "Admin"}
            </span>
          </div>

          <div className="table-scroll-panel">
            <table className="w-full min-w-[700px] text-left border-collapse">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="p-3 font-semibold">Nama</th>
                  <th className="p-3 font-semibold">Kelas</th>
                  <th className="p-3 font-semibold">Surah</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 font-semibold">Progress</th>
                  <th className="p-3 font-semibold">Tanggal</th>
                  <th className="p-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>

              <tbody>
                {hafalan.map((item) => {
                  const santriDetail = santri.find(
                    (entry) => normalizeClassName(entry.nama) === normalizeClassName(item.nama)
                  );
                  const readyForDownload = canDownloadReport(item);

                  return (
                    <tr key={item.id} className="border-t border-slate-200 align-top">
                      <td className="p-3 font-medium text-slate-700">{item.nama}</td>
                      <td className="p-3 text-slate-600">{santriDetail?.kelas || "-"}</td>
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
                        <div className="flex flex-col items-end gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/laporan/${item.id}`)}
                            className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Buka Detail
                          </button>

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
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

export default ReportPage;
