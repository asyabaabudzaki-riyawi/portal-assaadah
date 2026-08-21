import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import Login from "./pages/login";
import Dashboard from "./pages/Dashboard";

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
    const getSavedUser = () => {
      try {
        const savedUser = localStorage.getItem("user");
        return savedUser ? JSON.parse(savedUser) : null;
      } catch (error) {
        console.error("Gagal membaca profil user tersimpan:", error);
        return null;
      }
    };

    const syncSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user) {
        const { data: profile } = await supabase
          .from("users")
          .select("*")
          .eq("auth_id", session.user.id)
          .maybeSingle();

        const savedUser = getSavedUser();
        const nextUser = profile
          ? { ...savedUser, ...profile, email: session.user.email }
          : { ...savedUser, id: session.user.id, email: session.user.email };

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
        .eq("auth_id", session.user.id)
        .maybeSingle();

      const savedUser = getSavedUser();
      const nextUser = profile
        ? { ...savedUser, ...profile, email: session.user.email }
        : { ...savedUser, id: session.user.id, email: session.user.email };

      localStorage.setItem("user", JSON.stringify(nextUser));
      setUser(nextUser);
    });

    return () => subscription.unsubscribe();
  }, []);

  return user ? (
    <Dashboard user={user} setUser={setUser} />
  ) : (
    <Login setUser={setUser} />
  );
}

export default App;