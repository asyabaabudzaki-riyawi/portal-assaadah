import { jsPDF } from "jspdf";

export function generateHafalanPdf({
  santriName,
  kelas,
  surah,
  ayat,
  totalAyat,
  progress,
  target,
  tanggal,
  ustadzName,
}) {
  const doc = new jsPDF();
  const lineHeight = 8;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, pageWidth, 24, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text("Laporan Hafalan Santri", 14, 15);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  let y = 40;

  const rows = [
    [`Nama Santri`, santriName || "-"],
    [`Kelas`, kelas || "-"],
    [`Surah`, surah || "-"],
    [`Ayat`, `${ayat ?? 0} / ${totalAyat ?? 0}`],
    [`Progress`, `${progress ?? 0}%`],
    [`Status`, target || "-"],
    [`Tanggal`, tanggal ? new Date(tanggal).toLocaleDateString("id-ID") : "-"],
    [`Ustadz Penanggung Jawab`, ustadzName || "-"],
  ];

  rows.forEach(([label, value]) => {
    const wrapped = doc.splitTextToSize(String(value), 160);
    doc.setFont(undefined, "bold");
    doc.text(String(label), 14, y);
    doc.setFont(undefined, "normal");
    doc.text(wrapped, 80, y);
    y += Math.max(lineHeight, wrapped.length * lineHeight);

    if (y > pageHeight - 24) {
      doc.addPage();
      y = 20;
    }
  });

  doc.setDrawColor(148, 163, 184);
  doc.line(14, y + 8, pageWidth - 14, y + 8);

  y += 18;
  doc.setFontSize(11);
  doc.setFont(undefined, "bold");
  doc.text("Catatan:", 14, y);
  doc.setFont(undefined, "normal");
  const note = "Laporan ini dibuat sebagai bukti kemajuan hafalan santri dan dapat digunakan untuk proses verifikasi serta pembagian informasi kepada wali santri.";
  const noteLines = doc.splitTextToSize(note, 175);
  y += 10;
  doc.text(noteLines, 14, y);

  const fileName = `laporan-hafalan-${String(santriName || "santri").toLowerCase().replace(/\s+/g, "-")}.pdf`;
  doc.save(fileName);
}
