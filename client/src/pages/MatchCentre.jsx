import { useMatchSocket } from "../hooks/useMatchSocket.js";
import Scoreboard from "../components/Scoreboard.jsx";
import BallFeed from "../components/BallFeed.jsx";
import PredictionCard from "../components/PredictionCard.jsx";

export default function MatchCentre({ matchId }) {
  const { balls, status, retry } = useMatchSocket(matchId);

  if (status === "loading") return <p role="status">Loading match...</p>;
  if (status === "error") {
    return (
      <div role="alert">
        <p>Could not load the match.</p>
        <button type="button" onClick={retry}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <>
      <p role="status">{status === "live" ? "Live" : "Reconnecting..."}</p>
      <Scoreboard balls={balls} />
      <PredictionCard matchId={matchId} latest={balls.at(-1)} />
      <BallFeed balls={balls} />
    </>
  );
}
