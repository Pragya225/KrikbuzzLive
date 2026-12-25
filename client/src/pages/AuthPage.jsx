import { useState } from "react";
import { useForm } from "react-hook-form";
import { useAuth } from "../context/useAuth.js";
import { api } from "../api/client.js";

export default function AuthPage() {
  const { login, signup } = useAuth();
  const [isSignup, setIsSignup] = useState(false);
  const [notice, setNotice] = useState("");

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({ shouldUnregister: true });

  async function onSubmit({ name, email, password }) {
    setNotice("");
    try {
      if (isSignup) await signup(name, email, password);
      else await login(email, password);
    } catch (err) {
      setError("root", { message: err.message });
    }
  }

  function switchMode() {
    setIsSignup(!isSignup);
    setNotice("");
    clearErrors();
  }

  // TODO: replace with the email reset flow
  async function forgotPassword() {
    clearErrors();
    setNotice("");
    try {
      const data = await api("/auth/forgot-password", {
        method: "POST",
        body: { email: getValues("email") },
      });
      setNotice(data.message);
    } catch (err) {
      setError("root", { message: err.message });
    }
  }

  // props that connect an input to its error message for screen readers
  const a11y = (field) => ({
    "aria-invalid": errors[field] ? "true" : "false",
    "aria-describedby": errors[field] ? `${field}-error` : undefined,
  });

  const errorText = (field) =>
    errors[field] && (
      <p id={`${field}-error`} className="error" role="alert">
        {errors[field].message}
      </p>
    );

  return (
    <main className="auth">
      <h1>Krikbuzz Live</h1>
      <h2>{isSignup ? "Create your account" : "Log in"}</h2>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        {isSignup && (
          <>
            <label htmlFor="name">Name</label>
            <input
              id="name"
              autoComplete="name"
              {...a11y("name")}
              {...register("name", {
                validate: (value) => value.trim() !== "" || "Name is required",
                maxLength: {
                  value: 50,
                  message: "Name can be at most 50 characters",
                },
              })}
            />
            {errorText("name")}
          </>
        )}

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          {...a11y("email")}
          {...register("email", {
            required: "Email is required",
            pattern: {
              value: /^\S+@\S+\.\S+$/,
              message: "Enter a valid email",
            },
          })}
        />
        {errorText("email")}

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          {...a11y("password")}
          autoComplete={isSignup ? "new-password" : "current-password"}
          {...register("password", {
            required: "Password is required",
            validate: (value) =>
              !isSignup ||
              value.length >= 6 ||
              "Password must be at least 6 characters",
          })}
        />
        {errorText("password")}

        {!isSignup && (
          <button type="button" className="link" onClick={forgotPassword}>
            Forgot password?
          </button>
        )}

        {notice && <p role="status">{notice}</p>}
        {errors.root && (
          <p className="error" role="alert">
            {errors.root.message}
          </p>
        )}

        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Please wait..." : isSignup ? "Sign up" : "Log in"}
        </button>
      </form>

      <button
        type="button"
        className="link"
        disabled={isSubmitting}
        onClick={switchMode}
      >
        {isSignup ? "Already have an account? Log in" : "New here? Sign up"}
      </button>
    </main>
  );
}
