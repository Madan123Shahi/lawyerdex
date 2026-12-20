import { useState } from "react";
import { Link } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api } from "../lib/api.js";

const schema = z.object({ email: z.email("Enter a valid email") });

export default function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  async function onSubmit(values) {
    setError("");
    try {
      await api("/auth/forgot-password", { method: "POST", body: values });
      setSent(true);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-3xl font-bold">Forgot your password?</h1>
      {sent ? (
        <div className="card mt-6 p-6" role="status">
          <p className="font-medium text-slate-900">Check your email</p>
          <p className="mt-2 text-sm text-slate-600">
            If an account exists for <strong>{getValues("email")}</strong>, we
            have sent a link to reset your password. The link works for 1 hour.
            Check your spam folder if you do not see it.
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="card mt-6 space-y-4 p-6"
          noValidate
        >
          <p className="text-sm text-slate-600">
            Enter the email you registered with and we will send you a link to
            choose a new password.
          </p>
          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className="input"
              {...register("email")}
            />
            {errors.email && (
              <p className="field-error">{errors.email.message}</p>
            )}
          </div>
          {error && (
            <p role="alert" className="field-error">
              {error}
            </p>
          )}
          <button className="btn-primary w-full" disabled={isSubmitting}>
            {isSubmitting ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}
      <p className="mt-4 text-center text-sm text-slate-600">
        <Link to="/login" className="font-medium text-navy-600 hover:underline">
          Back to log in
        </Link>
      </p>
    </div>
  );
}
