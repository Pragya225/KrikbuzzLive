import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { api } from "../api/client.js";

export default function Chat({ matchId, messages }) {
  const listRef = useRef(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { text: "" } });

  // scroll only the chat box to the newest message, not the whole page
  const lastId = messages.at(-1)?.id;
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lastId]);

  async function send({ text }) {
    const message = text.trim();
    if (!message) return;
    clearErrors();
    try {
      // the message comes back to everyone, including us, over the WebSocket
      await api(`/matches/${matchId}/chat`, {
        method: "POST",
        body: { text: message },
      });
      reset();
    } catch (err) {
      setError("root", { message: err.message }); // moderation or rate limit
    }
  }

  return (
    <section className="chat" aria-labelledby="chat-title">
      <h2 id="chat-title">Fan chat</h2>

      <ul ref={listRef} role="log" aria-label="Chat messages" tabIndex={0}>
        {!messages.length && <li>No messages yet. Start the conversation.</li>}
        {messages.map((m) => (
          <li key={m.id}>
            <strong>{m.name}</strong> {m.text}
          </li>
        ))}
      </ul>

      <form onSubmit={handleSubmit(send)}>
        <label htmlFor="chat-text" className="sr-only">
          Your message
        </label>
        <input
          id="chat-text"
          placeholder="Say something..."
          autoComplete="off"
          maxLength={300}
          {...register("text")}
        />
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Sending..." : "Send"}
        </button>
      </form>
      {errors.root && (
        <p className="error" role="alert">
          {errors.root.message}
        </p>
      )}
    </section>
  );
}
