import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api } from "../lib/api.js";

const schema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters").max(128),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "Passwords do not match",
  });

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  async function onSubmit({ password }) {
    setError("");
    try {
      await api("/auth/reset-password", {
        method: "POST",
        body: { token, password },
      });
      setDone(true);
    } catch (e) {
      setError(e.message);
    }
  }

  if (!token) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <h1 className="text-3xl font-bold">Reset password</h1>
        <p className="card mt-6 p-6 text-sm text-slate-600">
          This link is incomplete.{" "}
          <Link
            to="/forgot-password"
            className="font-medium text-navy-600 hover:underline"
          >
            Request a new reset link
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-3xl font-bold">Choose a new password</h1>
      {done ? (
        <div className="card mt-6 p-6" role="status">
          <p className="font-medium text-slate-900">
            Your password has been updated.
          </p>
          <Link to="/login" className="btn-primary mt-4 inline-block">
            Log in
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="card mt-6 space-y-4 p-6"
          noValidate
        >
          <div>
            <label className="label" htmlFor="password">
              New password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              className="input"
              {...register("password")}
            />
            {errors.password && (
              <p className="field-error">{errors.password.message}</p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="confirm">
              Confirm new password
            </label>
            <input
              id="confirm"
              type="password"
              autoComplete="new-password"
              className="input"
              {...register("confirm")}
            />
            {errors.confirm && (
              <p className="field-error">{errors.confirm.message}</p>
            )}
          </div>
          {error && (
            <p role="alert" className="field-error">
              {error}{" "}
              <Link to="/forgot-password" className="underline">
                Request a new link
              </Link>
            </p>
          )}
          <button className="btn-primary w-full" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Update password"}
          </button>
        </form>
      )}
    </div>
  );
}
