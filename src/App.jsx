import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { supabase } from "./lib/supabase";
import Login from "./pages/login";
import Dashboard from "./pages/Dashboard";
import ReportDetailPage from "./pages/ReportDetailPage";
import ReportPage from "./pages/ReportPage";

function App() {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("user");
      return savedUser ? JSON.parse(savedUser) : null;
    } catch (error) {
      console.error("Gagal membaca user dari localStorage:", error);
      return null;
    }
  });

  useEffect(() => {
    const syncSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user) {
        const { data: profile } = await supabase
          .from("users")
          .select("*")
          .eq("id", session.user.id)
          .maybeSingle();

        const nextUser = profile
          ? { ...profile, email: session.user.email }
          : { id: session.user.id, email: session.user.email };

        localStorage.setItem("user", JSON.stringify(nextUser));
        setUser(nextUser);
        return;
      }

      const savedUser = localStorage.getItem("user");
      if (savedUser) {
        try {
          setUser(JSON.parse(savedUser));
        } catch (error) {
          console.error("Gagal parsing user dari localStorage:", error);
          localStorage.removeItem("user");
          setUser(null);
        }
      } else {
        setUser(null);
      }
    };

    syncSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!session?.user) {
        localStorage.removeItem("user");
        setUser(null);
        return;
      }

      const { data: profile } = await supabase
        .from("users")
        .select("*")
        .eq("id", session.user.id)
        .maybeSingle();

      const nextUser = profile
        ? { ...profile, email: session.user.email }
        : { id: session.user.id, email: session.user.email };

      localStorage.setItem("user", JSON.stringify(nextUser));
      setUser(nextUser);
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
        <Route
          path="/login"
          element={user ? <Navigate to="/dashboard" replace /> : <Login setUser={setUser} />}
        />
        <Route
          path="/dashboard"
          element={user ? <Dashboard user={user} setUser={setUser} /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/laporan"
          element={user ? <ReportPage user={user} setUser={setUser} /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/laporan/:id"
          element={user ? <ReportDetailPage user={user} setUser={setUser} /> : <Navigate to="/login" replace />}
        />
        <Route path="*" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;