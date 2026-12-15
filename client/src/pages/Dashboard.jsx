import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Circle,
  Pencil,
  ExternalLink,
  Star,
  Inbox,
  PartyPopper,
  BadgeCheck,
  X,
} from "lucide-react";
import { api } from "../lib/api.js";
import Spinner from "../components/Spinner.jsx";

const schema = z.object({
  name: z.string().trim().min(2, "Required"),
  headline: z.string().trim().max(160),
  bio: z.string().trim().max(4000),
  practiceAreas: z.array(z.string()).max(12, "Choose up to 12 areas"),
  city: z.string().trim().max(80),
  state: z
    .string()
    .trim()
    .regex(/^([A-Za-z]{2})?$/, "Use a 2-letter code"),
  barNumber: z.string().trim().max(40),
  experienceYears: z.number().int().min(0).max(80),
  languagesText: z.string().max(200),
  hourlyRate: z.number().min(0).nullable(),
  freeConsultation: z.boolean(),
});

const statusUi = {
  draft: {
    icon: AlertCircle,
    cls: "bg-sky-50 text-sky-800",
    text: "Please fill in all the details to complete your profile.",
  },
  pending: {
    icon: Clock,
    cls: "bg-amber-50 text-amber-800",
    text: "Your profile is awaiting review and approval. You can keep editing your details; the bar number and state are locked until the review is finished.",
  },
  approved: {
    icon: CheckCircle2,
    cls: "bg-emerald-50 text-emerald-800",
    text: "Your profile is verified and visible in search.",
  },
  rejected: {
    icon: XCircle,
    cls: "bg-red-50 text-red-800",
    text: "Your profile was not approved. Update your details, save, then resubmit it for review.",
  },
};

// What a lawyer must fill in before the profile can be submitted (the server enforces the same list).
const REQUIRED = [
  ["bio", "Short bio", (p) => p.bio?.trim()],
  ["city", "City", (p) => p.city?.trim()],
  ["state", "State", (p) => p.state?.trim()],
  ["barNumber", "Bar number", (p) => p.barNumber?.trim()],
  [
    "practiceAreas",
    "At least one practice area",
    (p) => p.practiceAreas?.length > 0,
  ],
];

// A label/value pair for the read-only profile summary.
function Field({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-sm text-slate-800">
        {children || <span className="text-slate-400">Not provided</span>}
      </dd>
    </div>
  );
}

// Shown instead of the form once a profile has been submitted/approved. Editing is one click away.
function ProfileSummary({ p, cats, status, ui, onEdit }) {
  const Icon = ui.icon;
  const areaName = Object.fromEntries(
    (cats?.categories ?? []).flatMap((c) =>
      c.areas.map((a) => [a.slug, a.name]),
    ),
  );
  const note =
    status === "approved"
      ? "Your bar number and state were verified by our team. If you change either one, your profile goes back to review and is hidden from search until it is approved again. You can update everything else at any time."
      : "Your bar number and state are locked until the review is finished. You can update everything else at any time.";

  return (
    <div className="space-y-6">
      <div
        className={`flex items-start gap-3 rounded-xl p-4 text-sm ${ui.cls}`}
      >
        <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
        <div>
          <p>{ui.text}</p>
          {p.verificationNote && (
            <p className="mt-1 font-medium">
              Note from admin: {p.verificationNote}
            </p>
          )}
        </div>
      </div>

      <div className="card p-6">
        <p className="max-w-2xl text-sm text-slate-600">{note}</p>
        <button type="button" onClick={onEdit} className="btn-primary mt-4">
          <Pencil className="h-4 w-4" aria-hidden /> Edit profile
        </button>
      </div>

      {/* Read-only details. Delete this block if you want only the text and the button above. */}
      <dl className="card grid gap-5 p-6 sm:grid-cols-2">
        <Field label="Full name">{p.name}</Field>
        <Field label="Headline">{p.headline}</Field>
        <Field label="Location">
          {[p.city, p.state].filter(Boolean).join(", ")}
        </Field>
        <Field label="Bar number">
          {p.barNumber && (
            <span className="inline-flex items-center gap-1.5">
              {p.barNumber}
              {status === "approved" && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <BadgeCheck className="h-4 w-4" aria-hidden /> Verified
                </span>
              )}
            </span>
          )}
        </Field>
        <Field label="Experience">
          {p.experienceYears ? `${p.experienceYears} years` : ""}
        </Field>
        <Field label="Fees">
          {[
            p.hourlyRate != null && `$${p.hourlyRate}/hour`,
            p.freeConsultation && "Free initial consultation",
          ]
            .filter(Boolean)
            .join(" · ")}
        </Field>
        <Field label="Languages">{p.languages?.join(", ")}</Field>
        <Field label="Practice areas">
          {p.practiceAreas?.map((s) => areaName[s] ?? s).join(", ")}
        </Field>
        <div className="sm:col-span-2">
          <Field label="Biography">
            <span className="whitespace-pre-line">{p.bio}</span>
          </Field>
        </div>
      </dl>
    </div>
  );
}

function OverviewTab({ p, goTo }) {
  const key = `lawyerdex-welcome-${p._id}`;
  const [welcome, setWelcome] = useState(() => {
    try {
      return !localStorage.getItem(key);
    } catch {
      return false;
    }
  });
  const dismiss = () => {
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* storage unavailable: fine */
    }
    setWelcome(false);
  };
  const { data, isLoading } = useQuery({
    queryKey: ["inbox"],
    queryFn: () => api("/consultations/mine"),
  });
  const items = [...(data?.items ?? [])].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  );
  const newCount = items.filter((c) => c.status === "new").length;

  return (
    <div className="space-y-6">
      {welcome && (
        <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-sm text-navy-900 ring-1 ring-gold-400/50">
          <PartyPopper
            className="mt-0.5 h-5 w-5 shrink-0 text-gold-500"
            aria-hidden
          />
          <p className="flex-1">
            <b>Congratulations, your profile has been approved!</b> Clients can
            now find you in search and send you consultation requests.
          </p>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss"
            className="text-slate-500 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 h-6 w-6 text-emerald-600"
            aria-hidden
          />
          <div>
            <p className="text-lg font-semibold">Your profile is live</p>
            <p className="text-sm text-slate-600">
              Visible in search as <b>{p.name}</b>.
            </p>
          </div>
        </div>
        <Link to={`/lawyers/${p.slug}`} className="btn-primary">
          <ExternalLink className="h-4 w-4" aria-hidden /> View public profile
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            New requests
          </p>
          <p className="mt-2 text-3xl font-bold">
            {isLoading ? "–" : newCount}
          </p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Rating
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-3xl font-bold">
            {p.reviewCount ? (
              <>
                {Number(p.rating).toFixed(1)}{" "}
                <Star
                  className="h-6 w-6 fill-gold-500 text-gold-500"
                  aria-hidden
                />
              </>
            ) : (
              "–"
            )}
          </p>
          <p className="text-xs text-slate-500">
            {p.reviewCount} {p.reviewCount === 1 ? "review" : "reviews"}
          </p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            All requests
          </p>
          <p className="mt-2 text-3xl font-bold">
            {isLoading ? "–" : items.length}
          </p>
        </div>
      </div>

      <section className="card p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Latest requests</h2>
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => goTo("inbox")}
              className="text-sm font-medium text-navy-600 hover:underline"
            >
              View all
            </button>
          )}
        </div>
        {isLoading ? (
          <Spinner />
        ) : items.length === 0 ? (
          <p className="mt-4 flex items-center gap-2 text-sm text-slate-600">
            <Inbox className="h-4 w-4" aria-hidden /> No consultation requests
            yet. They will appear here.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {items.slice(0, 3).map((c) => (
              <li key={c._id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {c.name}{" "}
                    {c.status === "new" && (
                      <span className="ml-1 rounded-full bg-navy-50 px-2 py-0.5 text-xs font-semibold text-navy-700">
                        New
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">
                    {new Date(c.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                  {c.message}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ProfileTab() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const { data: p, isLoading } = useQuery({
    queryKey: ["my-profile"],
    queryFn: async () => (await api("/lawyers/me/profile")).profile,
  });
  const { data: cats } = useQuery({
    queryKey: ["categories"],
    queryFn: () => api("/categories"),
  });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (p)
      reset({
        ...p,
        languagesText: p.languages.join(", "),
        hourlyRate: p.hourlyRate ?? null,
      });
  }, [p, reset]);

  const save = useMutation({
    mutationFn: ({ languagesText, ...v }) =>
      api("/lawyers/me/profile", {
        method: "PUT",
        body: {
          ...v,
          languages: languagesText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-profile"] });
      setEditing(false); // back to the summary (only used once the profile is submitted)
    },
  });

  const submit = useMutation({
    mutationFn: () => api("/lawyers/me/profile/submit", { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-profile"] }),
  });

  if (isLoading) return <Spinner />;
  const status = p.verificationStatus;
  const ui = statusUi[status];
  const Icon = ui.icon;
  const checklist = REQUIRED.map(([key, label, ok]) => ({
    key,
    label,
    done: Boolean(ok(p)),
  }));
  const doneCount = checklist.filter((c) => c.done).length;
  const complete = doneCount === checklist.length;
  const canEditSubmission = status === "draft" || status === "rejected"; // can send it to the admin
  const locked = status === "pending"; // credentials are being reviewed
  // submitted or live profiles show a summary with an Edit button; drafts and rejected profiles go straight to the form
  if ((status === "approved" || status === "pending") && !editing) {
    return (
      <ProfileSummary
        p={p}
        cats={cats}
        status={status}
        ui={ui}
        onEdit={() => setEditing(true)}
      />
    );
  }

  return (
    <form
      onSubmit={handleSubmit((v) => save.mutate(v))}
      className="space-y-6"
      noValidate
    >
      <div
        className={`flex items-start gap-3 rounded-xl p-4 text-sm ${ui.cls}`}
      >
        <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
        <div>
          <p>{ui.text}</p>
          {p.verificationNote && (
            <p className="mt-1 font-medium">
              Note from admin: {p.verificationNote}
            </p>
          )}
        </div>
      </div>

      {canEditSubmission && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-semibold">
            {doneCount} of {checklist.length} required details saved
          </p>
          <ul
            className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2"
            aria-label="Profile checklist"
          >
            {checklist.map(({ key, label, done }) => (
              <li
                key={key}
                className={`flex items-center gap-2 ${done ? "text-emerald-700" : "text-slate-600"}`}
              >
                {done ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                ) : (
                  <Circle className="h-4 w-4" aria-hidden />
                )}
                {label}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">
            Full name
          </label>
          <input id="name" className="input" {...register("name")} />
          {errors.name && <p className="field-error">{errors.name.message}</p>}
        </div>
        <div>
          <label className="label" htmlFor="headline">
            Headline
          </label>
          <input id="headline" className="input" {...register("headline")} />
        </div>
        <div>
          <label className="label" htmlFor="city">
            City
          </label>
          <input id="city" className="input" {...register("city")} />
        </div>
        <div>
          <label className="label" htmlFor="state">
            State (2 letters)
          </label>
          <input
            id="state"
            maxLength={2}
            readOnly={locked}
            className="input uppercase read-only:bg-slate-100 read-only:text-slate-500"
            {...register("state")}
          />
          {errors.state && (
            <p className="field-error">{errors.state.message}</p>
          )}
        </div>
        <div>
          <label className="label" htmlFor="bar">
            Bar number
          </label>
          <input
            id="bar"
            readOnly={locked}
            className="input read-only:bg-slate-100 read-only:text-slate-500"
            {...register("barNumber")}
          />
          <p className="mt-1 text-xs text-slate-500">
            {locked
              ? "Locked while your profile is under review."
              : "Changing bar number or state on a verified profile sends it back for review."}
          </p>
        </div>
        <div>
          <label className="label" htmlFor="exp">
            Years of experience
          </label>
          <input
            id="exp"
            type="number"
            min={0}
            className="input"
            {...register("experienceYears", {
              setValueAs: (v) => (v === "" ? 0 : Number(v)),
            })}
          />
        </div>
        <div>
          <label className="label" htmlFor="rate">
            Hourly rate (USD)
          </label>
          <input
            id="rate"
            type="number"
            min={0}
            className="input"
            {...register("hourlyRate", {
              setValueAs: (v) => (v === "" || v == null ? null : Number(v)),
            })}
          />
        </div>
        <div>
          <label className="label" htmlFor="langs">
            Languages (comma separated)
          </label>
          <input id="langs" className="input" {...register("languagesText")} />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="bio">
          Biography
        </label>
        <textarea id="bio" rows={6} className="input" {...register("bio")} />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" {...register("freeConsultation")} /> I offer a
        free initial consultation
      </label>

      <fieldset>
        <legend className="label">Practice areas</legend>
        {errors.practiceAreas && (
          <p className="field-error">{errors.practiceAreas.message}</p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {cats?.categories.map((c) => (
            <div key={c._id}>
              <p className="text-sm font-semibold">{c.name}</p>
              <div className="mt-1 space-y-1">
                {c.areas.map((a) => (
                  <label
                    key={a.slug}
                    className="flex items-center gap-2 text-sm text-slate-700"
                  >
                    <input
                      type="checkbox"
                      value={a.slug}
                      {...register("practiceAreas")}
                    />{" "}
                    {a.name}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      {save.isError && (
        <p role="alert" className="field-error">
          {save.error.message}
        </p>
      )}
      {save.isSuccess && !isDirty && (
        <p role="status" className="text-sm text-emerald-700">
          Profile saved.
        </p>
      )}
      {submit.isError && (
        <p role="alert" className="field-error">
          {submit.error.message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          className={canEditSubmission ? "btn-outline" : "btn-primary"}
          disabled={save.isPending}
        >
          {save.isPending ? "Saving…" : "Save profile"}
        </button>
        {editing && (
          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              reset();
              setEditing(false);
            }}
          >
            Cancel
          </button>
        )}
        {canEditSubmission && (
          <>
            <button
              type="button"
              className="btn-primary"
              disabled={!complete || isDirty || submit.isPending}
              onClick={() => submit.mutate()}
            >
              {submit.isPending
                ? "Submitting…"
                : status === "rejected"
                  ? "Resubmit for review"
                  : "Submit for review"}
            </button>
            <span className="text-xs text-slate-500">
              {isDirty
                ? "Save your changes before submitting."
                : !complete
                  ? "Complete every required detail to submit."
                  : "Everything is filled in. Submit when you are ready."}
            </span>
          </>
        )}
      </div>
    </form>
  );
}

function InboxTab() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["inbox"],
    queryFn: () => api("/consultations/mine"),
  });
  const setStatus = useMutation({
    mutationFn: ({ id, status }) =>
      api(`/consultations/${id}/status`, { method: "PATCH", body: { status } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["inbox"] }),
  });
  if (isLoading) return <Spinner />;
  if (!data.items.length)
    return (
      <p className="card p-8 text-center text-slate-600">
        No consultation requests yet.
      </p>
    );
  return (
    <ul className="space-y-4">
      {data.items.map((c) => (
        <li key={c._id} className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              {c.name}{" "}
              <span className="font-normal text-slate-500">
                · {c.email}
                {c.phone && ` · ${c.phone}`}
              </span>
            </p>
            <select
              aria-label={`Status for ${c.name}`}
              className="input w-auto! py-1.5!"
              value={c.status}
              onChange={(e) =>
                setStatus.mutate({ id: c._id, status: e.target.value })
              }
            >
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="closed">Closed</option>
            </select>
          </div>
          <p className="mt-2 whitespace-pre-line text-sm text-slate-700">
            {c.message}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {new Date(c.createdAt).toLocaleString()}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function Dashboard() {
  const [tab, setTab] = useState(null);
  const { data: p, isLoading } = useQuery({
    queryKey: ["my-profile"],
    queryFn: async () => (await api("/lawyers/me/profile")).profile,
  });
  if (isLoading) return <Spinner />;
  if (!p)
    return (
      <p className="py-20 text-center text-slate-600">
        We could not load your profile. Please refresh the page.
      </p>
    );

  const approved = p.verificationStatus === "approved";
  // approved lawyers land on the Overview; everyone else lands on the Profile (they still have something to do there)
  const tabs = [
    ...(approved ? [["overview", "Overview"]] : []),
    ["profile", "Profile"],
    ["inbox", "Consultation requests"],
  ];
  const active = tabs.some(([id]) => id === tab)
    ? tab
    : approved
      ? "overview"
      : "profile";

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-bold">Lawyer dashboard</h1>
      <div role="tablist" className="mt-6 flex gap-2 border-b border-slate-200">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={active === id}
            onClick={() => setTab(id)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${active === id ? "border-navy-700 text-navy-800" : "border-transparent text-slate-500 hover:text-slate-800"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-8" role="tabpanel">
        {active === "overview" ? (
          <OverviewTab p={p} goTo={setTab} />
        ) : active === "profile" ? (
          <ProfileTab />
        ) : (
          <InboxTab />
        )}
      </div>
    </div>
  );
}
