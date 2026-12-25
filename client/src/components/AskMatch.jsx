import { useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../api/client.js";

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

export default function AskMatch({ matchId }) {
  const [result, setResult] = useState(null); // { question, answer }
  const [listening, setListening] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { question: "" } });

  async function ask({ question }) {
    const text = question.trim();
    if (!text) return;
    clearErrors();
    setResult(null);
    try {
      const data = await api(`/matches/${matchId}/ask`, {
        method: "POST",
        body: { question: text },
      });
      setResult({ question: text, answer: data.answer });
    } catch (err) {
      setError("root", { message: err.message });
    }
  }
  function listen() {
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.onresult = (event) => {
      setValue("question", event.results[0][0].transcript);
      handleSubmit(ask)();
    };
    recognition.onerror = () =>
      setError("root", { message: "Could not hear you. Try again or type." });
    recognition.onend = () => setListening(false);
    clearErrors();
    setListening(true);
    recognition.start();
  }

  return (
    // shares the form styles of the chat box
    <section className="chat" aria-labelledby="ask-title">
      <h2 id="ask-title">Ask the match</h2>

      <form onSubmit={handleSubmit(ask)}>
        <label htmlFor="ask-text" className="sr-only">
          Your question
        </label>
        <input
          id="ask-text"
          placeholder="Who is the top scorer?"
          autoComplete="off"
          maxLength={200}
          {...register("question")}
        />
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Asking..." : "Ask"}
        </button>
        {SpeechRecognition && (
          <button
            type="button"
            onClick={listen}
            disabled={listening || isSubmitting}
            aria-label="Ask by voice"
          >
            {listening ? (
              "Listening..."
            ) : (
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="9" y="2" width="6" height="12" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0" />
                <path d="M12 18v4M8 22h8" />
              </svg>
            )}
          </button>
        )}
      </form>

      <div role="status">
        {result && (
          <>
            <p>
              <strong>Q:</strong> {result.question}
            </p>
            <p>{result.answer}</p>
          </>
        )}
      </div>
      {errors.root && (
        <p className="error" role="alert">
          {errors.root.message}
        </p>
      )}
    </section>
  );
}
