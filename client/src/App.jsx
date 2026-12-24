import { useAuth } from "./context/AuthContext.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import MatchCentre from "./pages/MatchCentre.jsx";

export default function App() {
  const { user, logout } = useAuth();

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
