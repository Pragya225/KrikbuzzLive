import { useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../api/client.js";

export default function ResetPassword() {
  const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
  const [done, setDone] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm();

  async function onSubmit({ password }) {
    try {
      const data = await api("/auth/reset-password", {
        method: "POST",
        body: { token, password },
      });
      setDone(data.message);
    } catch (err) {
      setError("root", { message: err.message });
    }
  }

  return (
    <main className="auth">
      <h1>Krikbuzz Live</h1>
      <h2>Set a new password</h2>

      {!token && (
        <p className="error" role="alert">
          This reset link is not complete.
        </p>
      )}
      {done && <p role="status">{done}</p>}

      {token && !done && (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <label htmlFor="new-password">New password</label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            {...register("password", {
              required: "Password is required",
              minLength: {
                value: 6,
                message: "Password must be at least 6 characters",
              },
            })}
          />
          {errors.password && (
            <p className="error" role="alert">
              {errors.password.message}
            </p>
          )}
          {errors.root && (
            <p className="error" role="alert">
              {errors.root.message}
            </p>
          )}
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Please wait..." : "Update password"}
          </button>
        </form>
      )}

      <a href="/">Back to log in</a>
    </main>
  );
}
