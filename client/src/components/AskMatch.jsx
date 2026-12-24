import { useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../api/client.js";

export default function AskMatch({ matchId }) {
  const [result, setResult] = useState(null); // { question, answer }
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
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
