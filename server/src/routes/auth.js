import { Router } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import crypto from "node:crypto";
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Lawyer } from "../models/Lawyer.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { ApiError } from "../utils/ApiError.js";
import { slugify } from "../utils/slugify.js";
import { sendPasswordResetEmail } from "../services/notify.js";
import { signToken, setAuthCookie, clearAuthCookie } from "../utils/token.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { message: "Too many attempts. Please try again later." } },
});

const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: { message: "Too many reset attempts. Please try again later." },
  },
});

const sha256 = (v) => crypto.createHash("sha256").update(v).digest("hex");
const forgotSchema = z.object({ email: z.email() });
const resetSchema = z.object({
  token: z.string().min(20).max(200),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().max(254),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  role: z.enum(["client", "lawyer"]).default("client"),
});

const loginSchema = z.object({ email: z.email(), password: z.string().min(1) });

async function uniqueSlug(base) {
  let slug = slugify(base) || "lawyer";
  let n = 1;
  while (await Lawyer.exists({ slug })) slug = `${slugify(base)}-${++n}`;
  return slug;
}

router.post(
  "/register",
  authLimiter,
  validate({ body: registerSchema }),
  async (req, res) => {
    const { name, email, password, role } = req.valid.body;
    if (await User.exists({ email }))
      throw ApiError.conflict("An account with this email already exists");

    const user = await User.create({
      name,
      email,
      role,
      passwordHash: await User.hashPassword(password),
    });

    if (role === "lawyer") {
      await Lawyer.create({
        user: user._id,
        name,
        slug: await uniqueSlug(name),
      }); // starts as "pending"
    }

    setAuthCookie(res, signToken(user));
    res.status(201).json({ user });
  },
);

router.post(
  "/login",
  authLimiter,
  validate({ body: loginSchema }),
  async (req, res) => {
    const { email, password } = req.valid.body;
    const user = await User.findOne({ email }).select("+passwordHash");
    // same message for unknown email and wrong password to avoid user enumeration
    if (!user || !(await user.verifyPassword(password)))
      throw ApiError.unauthorized("Invalid email or password");
    setAuthCookie(res, signToken(user));
    res.json({ user });
  },
);

// Always answers the same way, so nobody can use this form to find out which emails are registered.
router.post(
  "/forgot-password",
  resetLimiter,
  validate({ body: forgotSchema }),
  async (req, res) => {
    const user = await User.findOne({ email: req.valid.body.email });
    if (user) {
      const token = crypto.randomBytes(32).toString("hex"); // only its hash is stored
      user.passwordResetTokenHash = sha256(token);
      user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
      sendPasswordResetEmail(user, token).catch((e) =>
        console.error("Password reset email failed:", e.message),
      );
    }
    res.json({
      message:
        "If an account exists for that email, a reset link is on its way.",
    });
  },
);

router.post(
  "/reset-password",
  resetLimiter,
  validate({ body: resetSchema }),
  async (req, res) => {
    const { token, password } = req.valid.body;
    // mongoose.trusted: sanitizeFilter would otherwise rewrite $gt. The value is a Date we build, not user input.
    const user = await User.findOne({
      passwordResetTokenHash: sha256(token),
      passwordResetExpires: mongoose.trusted({ $gt: new Date() }),
    }).select("+passwordResetTokenHash +passwordResetExpires");
    if (!user)
      throw ApiError.badRequest(
        "This reset link is invalid or has expired. Please request a new one.",
      );

    user.passwordHash = await User.hashPassword(password);
    user.passwordResetTokenHash = undefined; // single use
    user.passwordResetExpires = undefined;
    await user.save();
    res.json({ message: "Password updated. You can log in now." });
  },
);

router.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw ApiError.unauthorized();
  res.json({ user });
});

export default router;
