import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

export default function TestSupabase() {
  const [status, setStatus] = useState(
    "Sedang memeriksa koneksi..."
  );

  useEffect(() => {
    async function checkConnection() {
      const { error } = await supabase
        .from("classes")
        .select("id")
        .limit(1);

      if (error) {
        setStatus(`Koneksi gagal: ${error.message}`);
        return;
      }

      setStatus("Koneksi Supabase berhasil.");
    }

    checkConnection();
  }, []);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "#ecfdf5",
      }}
    >
      <div
        style={{
          background: "white",
          padding: "32px",
          borderRadius: "20px",
        }}
      >
        <h1>Pengujian Supabase</h1>
        <p>{status}</p>
      </div>
    </div>
  );
}