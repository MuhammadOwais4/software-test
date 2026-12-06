import { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token    = localStorage.getItem("accessToken");
    const role     = localStorage.getItem("userRole");
    const username = localStorage.getItem("username");
    if (token && role) setUser({ token, role, username });
    setLoading(false);
  }, []);

  const login = async (username, password) => {
    let response;
    try {
      response = await fetch(`${import.meta.env.VITE_API_ORIGIN}/api/auth/login`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ username, password }),
      });
    } catch (networkErr) {
      throw new Error("Network error — check your connection.");
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error("Server returned an unexpected response.");
    }

    if (!response.ok) {
      const err = new Error(data?.message || "Invalid credentials. Please try again.");
      err.code = data?.code;
      throw err;
    }

    // Backend returns: { token, role, userId }
    if (!data.token || !data.role) {
      throw new Error("Incomplete response from server.");
    }

    // Sab pages alag-alag key padhte hain, isliye teeno mein save karte hain
    localStorage.setItem("accessToken", data.token);
    localStorage.setItem("authToken",   data.token);
    localStorage.setItem("token",       data.token);
    localStorage.setItem("userRole",    data.role);
    localStorage.setItem("username",    username);
    setUser({ token: data.token, role: data.role, username });
    return data.role;
  };

  const logout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("authToken");
    localStorage.removeItem("token");
    localStorage.removeItem("userRole");
    localStorage.removeItem("username");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}