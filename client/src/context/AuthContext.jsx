import { createContext, useContext, useEffect, useState } from "react";
import { api, setToken, getToken } from "../api/client.js";

const AuthContext = createContext(null);
const USER_KEY = "krikbuzz_user";

function loadUser() {
  try {
    return getToken() ? JSON.parse(localStorage.getItem(USER_KEY)) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser);

  function save({ token, user }) {
    setToken(token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setUser(user);
  }

  function logout() {
    setToken(null);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }

  useEffect(() => {
    window.addEventListener("auth:expired", logout);
    return () => window.removeEventListener("auth:expired", logout);
  }, []);

  const login = async (email, password) =>
    save(
      await api("/auth/login", { method: "POST", body: { email, password } }),
    );

  const signup = async (name, email, password) =>
    save(
      await api("/auth/signup", {
        method: "POST",
        body: { name, email, password },
      }),
    );

  return (
    <AuthContext.Provider value={{ user, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
