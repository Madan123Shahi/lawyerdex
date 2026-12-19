import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "../lib/auth.jsx";
import { homeFor } from "./Login.jsx";

// The role comes from the link that brought the visitor here (?role=lawyer), so we never have to ask.
const schema = z.object({
  name: z.string().trim().min(2, "Enter your full name"),
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters"),
});

const COPY = {
  lawyer: {
    title: "Join as a lawyer",
    intro:
      "Create your account, then complete your profile. Our team verifies your bar number before you appear in search.",
    button: "Create lawyer account",
    busy: "Creating…",
    switchText: "Looking for a lawyer?",
    switchLabel: "Create a client account",
    switchTo: "/register?role=client",
  },
  client: {
    title: "Create your account",
    intro:
      "A free client account lets you review lawyers you have worked with. You can search and contact lawyers without one.",
    button: "Create account",
    busy: "Creating…",
    switchText: "Are you a lawyer?",
    switchLabel: "Join as a lawyer",
    switchTo: "/register?role=lawyer",
  },
};

export default function Register() {
  const { user, register: signUp } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const role = params.get("role") === "lawyer" ? "lawyer" : "client"; // anything else is a client sign-up
  const copy = COPY[role];
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => setError(""), [role]); // clear an old error when the visitor switches sign-up type

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  async function onSubmit(values) {
    setError("");
    try {
      const u = await signUp({ ...values, role });
      navigate(homeFor(u.role), { replace: true });
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-3xl font-bold">{copy.title}</h1>
      <p className="mt-2 text-sm text-slate-600">{copy.intro}</p>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="card mt-6 space-y-4 p-6"
        noValidate
      >
        <div>
          <label className="label" htmlFor="name">
            Full name
          </label>
          <input
            id="name"
            autoComplete="name"
            className="input"
            {...register("name")}
          />
          {errors.name && <p className="field-error">{errors.name.message}</p>}
        </div>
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
        <div>
          <label className="label" htmlFor="password">
            Password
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
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        <button className="btn-primary w-full" disabled={isSubmitting}>
          {isSubmitting ? copy.busy : copy.button}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-600">
        {copy.switchText}{" "}
        <Link
          to={copy.switchTo}
          className="font-medium text-navy-600 hover:underline"
        >
          {copy.switchLabel}
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-slate-600">
        Already registered?{" "}
        <Link to="/login" className="font-medium text-navy-600 hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
