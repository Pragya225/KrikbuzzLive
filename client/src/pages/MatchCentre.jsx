import { useMatchSocket } from "../hooks/useMatchSocket.js";
import Scoreboard from "../components/Scoreboard.jsx";
import BallFeed from "../components/BallFeed.jsx";
import PredictionCard from "../components/PredictionCard.jsx";
import Chat from "../components/Chat.jsx";
import Leaderboard from "../components/Leaderboard.jsx";
import AskMatch from "../components/AskMatch.jsx";
import Scorecard from "../components/Scorecard.jsx";

export default function MatchCentre({ matchId }) {
  const { balls, chat, status, retry } = useMatchSocket(matchId);
  const latest = balls.at(-1);
  if (status === "loading") return <p role="status">Loading match...</p>;
  if (status === "error") {
    return (
      <>
        <div role="alert">
          <p>
            Could not reach the server. Showing the last saved scorecard, if
            there is one.
          </p>
          <button type="button" onClick={retry}>
            Retry
          </button>
        </div>
        <Scorecard matchId={matchId} refreshKey="offline" />
      </>
    );
  }
  return (
    <>
      <p role="status">{status === "live" ? "Live" : "Reconnecting..."}</p>
      <div className="layout">
        <div className="col">
          <Scoreboard balls={balls} />
          <PredictionCard matchId={matchId} latest={latest} />
          <BallFeed balls={balls} />
          <Scorecard
            matchId={matchId}
            refreshKey={
              latest &&
              `${latest.cycle}-${latest.innings}-${latest.over}-${balls.filter((b) => b.wicket).length}`
            }
          />
        </div>
        <div className="col">
          <AskMatch matchId={matchId} />
          <Leaderboard
            matchId={matchId}
            refreshKey={
              latest && `${latest.cycle}-${latest.innings}-${latest.over}`
            }
          />
          <Chat matchId={matchId} messages={chat} />
        </div>
      </div>
    </>
  );
}
