import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { generateHafalanPdf } from "../lib/reportPdf";
import { supabase } from "../lib/supabase";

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

function ReportDetailPage({ user, setUser }) {
  const navigate = useNavigate();
  const { id } = useParams();
  const [santri, setSantri] = useState([]);
  const [report, setReport] = useState(null);

  useEffect(() => {
    async function loadData() {
      const [{ data: santriData }, { data: hafalanData, error: hafalanError }] = await Promise.all([
        supabase.from("santri").select("*"),
        supabase.from("hafalan").select("*").order("updated_at", { ascending: false }),
      ]);

      const nextSantri = (santriData || []).slice().sort(sortByNamaAsc);
      setSantri(nextSantri);

      if (hafalanError) {
        setReport(null);
        return;
      }

      const nextReport = (hafalanData || []).find((item) => String(item.id) === String(id));
      if (nextReport) {
        const ayat = Number(nextReport.ayat ?? nextReport.ayat_selesai ?? nextReport.ayat_terakhir ?? 0);
        const totalAyat = Number(
          nextReport.total_ayat ?? nextReport.totalAyat ?? nextReport.target_ayat ?? (ayat || 1)
        );
        const progress = Math.min(100, Math.max(0, Math.round((ayat / totalAyat) * 100)));
        const target =
          nextReport.status ??
          nextReport.target ??
          (progress >= 100 ? "Selesai" : progress >= 60 ? "Proses" : "Baru");

        setReport({
          ...nextReport,
          ayat,
          totalAyat,
          progress,
          target,
          status: target,
          warna: getStatusColor(target),
          tanggal: nextReport.tanggal ?? nextReport.updated_at ?? new Date().toISOString(),
        });
        return;
      }

      const fallbackByName = (hafalanData || []).find((item) => {
        const itemName = normalizeClassName(item.nama ?? item.nama_santri ?? item.santri ?? "");
        return itemName && nextSantri.some((entry) => normalizeClassName(entry.nama) === itemName);
      });

      if (fallbackByName) {
        const ayat = Number(fallbackByName.ayat ?? fallbackByName.ayat_selesai ?? fallbackByName.ayat_terakhir ?? 0);
        const totalAyat = Number(
          fallbackByName.total_ayat ?? fallbackByName.totalAyat ?? fallbackByName.target_ayat ?? (ayat || 1)
        );
        const progress = Math.min(100, Math.max(0, Math.round((ayat / totalAyat) * 100)));
        const target =
          fallbackByName.status ??
          fallbackByName.target ??
          (progress >= 100 ? "Selesai" : progress >= 60 ? "Proses" : "Baru");

        setReport({
          ...fallbackByName,
          ayat,
          totalAyat,
          progress,
          target,
          status: target,
          warna: getStatusColor(target),
          tanggal: fallbackByName.tanggal ?? fallbackByName.updated_at ?? new Date().toISOString(),
        });
      }
    }

    loadData();
  }, [id]);

  const santriDetail = useMemo(
    () =>
      santri.find(
        (entry) => normalizeClassName(entry.nama) === normalizeClassName(report?.nama ?? "")
      ) || null,
    [report, santri]
  );

  const isReportApproved = (item) => {
    const normalizedStatus = String(item?.status ?? item?.target ?? item?.approval ?? "")
      .trim()
      .toLowerCase();

    return (
      ["selesai", "disetujui", "approved", "acc", "accepted"].includes(normalizedStatus) ||
      Number(item?.progress ?? 0) >= 100
    );
  };

  const canDownload = report
    ? user?.role === "admin" || user?.role === "ustadz"
      ? true
      : user?.role === "wali"
        ? isReportApproved(report)
        : false
    : false;

  const handleDownload = () => {
    if (!report || !canDownload) return;

    generateHafalanPdf({
      santriName: report.nama,
      kelas: santriDetail?.kelas || "-",
      surah: report.surah,
      ayat: report.ayat,
      totalAyat: report.totalAyat,
      progress: report.progress,
      target: report.target,
      tanggal: report.tanggal,
      ustadzName: user?.nama || "Ustadz Penanggung Jawab",
    });
  };

  const logout = () => {
    localStorage.removeItem("user");
    setUser(null);
    navigate("/login");
  };

  if (!report) {
    return (
      <div className="min-h-screen bg-slate-100 p-6">
        <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm uppercase tracking-[0.25em] text-slate-500">Laporan</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-800">Data laporan tidak ditemukan</h1>
          <p className="mt-2 text-slate-600">Laporan hafalan santri yang Anda pilih belum tersedia atau telah dihapus.</p>
          <div className="mt-5 flex gap-3">
            <button
              type="button"
              onClick={() => navigate("/laporan")}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Kembali ke daftar laporan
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
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <header className="border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.25em] text-slate-500">Detail Laporan</p>
            <h1 className="text-2xl font-bold text-slate-800">{report.nama}</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/laporan")}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Kembali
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
        <section className="mx-auto max-w-4xl rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-800">Laporan Hafalan Santri</h2>
              <p className="text-sm text-slate-500">Rincian laporan dan unduhan PDF</p>
            </div>
            <span
              className={[
                "inline-flex rounded-full px-3 py-1 text-xs font-semibold",
                report.target === "Selesai"
                  ? "bg-green-100 text-green-700"
                  : report.target === "Proses"
                    ? "bg-yellow-100 text-yellow-700"
                    : "bg-blue-100 text-blue-700",
              ].join(" ")}
            >
              {report.target}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Nama</p>
              <p className="mt-2 text-lg font-semibold text-slate-800">{report.nama}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Kelas</p>
              <p className="mt-2 text-lg font-semibold text-slate-800">{santriDetail?.kelas || "-"}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Surah</p>
              <p className="mt-2 text-lg font-semibold text-slate-800">{report.surah}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Ayat</p>
              <p className="mt-2 text-lg font-semibold text-slate-800">
                {report.ayat} / {report.totalAyat}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Progress</p>
              <p className="mt-2 text-lg font-semibold text-slate-800">{report.progress}%</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Tanggal</p>
              <p className="mt-2 text-lg font-semibold text-slate-800">
                {report.tanggal ? new Date(report.tanggal).toLocaleDateString("id-ID") : "-"}
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            {user?.role === "wali" && !canDownload ? (
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                  Belum Selesai
                </span>
                <p className="text-sm text-slate-600">
                  Laporan PDF belum tersedia. Menunggu verifikasi/penyelesaian dari Ustadz.
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleDownload}
                className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Download PDF
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default ReportDetailPage;
