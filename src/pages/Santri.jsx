import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

function Santri() {
  const [santri, setSantri] = useState([]);
  const [nama, setNama] = useState("");
  const [kelas, setKelas] = useState("Aisar");
  const [alamat, setAlamat] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const sortByNamaAsc = (a, b) =>
    String(a?.nama ?? "").localeCompare(String(b?.nama ?? ""), "id", {
      sensitivity: "base",
    });

  async function loadData() {
    const { data, error } = await supabase
      .from("santri")
      .select("*");

    if (error) {
      console.error(error);
      return;
    }

    setSantri((data || []).slice().sort(sortByNamaAsc));
  }

  async function tambahSantri(e) {
    e.preventDefault();

    const { error } = await supabase
      .from("santri")
      .insert([
        {
          nama,
          kelas,
          alamat,
        },
      ]);

    if (error) {
      console.error(error);
      alert(error.message);
      return;
    }

    setNama("");
    setKelas("Aisar");
    setAlamat("");

    loadData();
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">
        Data Santri
      </h1>

      <form
        onSubmit={tambahSantri}
        className="bg-white p-4 rounded shadow mb-6"
      >
        <input
          type="text"
          placeholder="Nama"
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          className="border p-2 mb-2 w-full"
        />

        <select
          value={kelas}
          onChange={(e) => setKelas(e.target.value)}
          className="border p-2 mb-2 w-full"
        >
          <option value="Aisar">Aisar</option>
          <option value="Al-Quran">Al-Quran</option>
        </select>

        <input
          type="text"
          placeholder="Alamat"
          value={alamat}
          onChange={(e) => setAlamat(e.target.value)}
          className="border p-2 mb-2 w-full"
        />

        <button
          type="submit"
          className="bg-green-700 text-white px-4 py-2 rounded"
        >
          Simpan
        </button>
      </form>

      <table className="w-full bg-white rounded shadow">
        <thead>
          <tr>
            <th className="p-2">Nama</th>
            <th className="p-2">Kelas</th>
            <th className="p-2">Alamat</th>
          </tr>
        </thead>

        <tbody>
          {santri.map((item) => (
            <tr key={item.id}>
              <td className="p-2">{item.nama}</td>
              <td className="p-2">{item.kelas}</td>
              <td className="p-2">{item.alamat}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default Santri;