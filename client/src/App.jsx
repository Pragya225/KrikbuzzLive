import { useAuth } from "./context/useAuth.js";
import AuthPage from "./pages/AuthPage.jsx";
import MatchCentre from "./pages/MatchCentre.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";

export default function App() {
  const { user, logout } = useAuth();
  if (window.location.pathname === "/reset-password") return <ResetPassword />;
  if (!user) return <AuthPage />;

  return (
    <>
      <header className="topbar">
        <h1>Krikbuzz Live</h1>
        <div>
          <span>{user.name}</span>
          <button type="button" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <main>
        <MatchCentre matchId="demo" />
      </main>
    </>
  );
}
