import { User } from "../models/User.js";
import { sendMail, appUrl } from "./mailer.js";

// Tell a lawyer about an admin decision.
export async function notifyVerificationDecision(lawyer, status, note) {
  const user = await User.findById(lawyer.user).select("email name");
  if (!user) return;
  const approved = status === "approved";
  const subject = approved
    ? "Your LawyerDex profile is live"
    : "Your LawyerDex profile needs changes";
  const text = approved
    ? `Hi ${user.name},\n\nYour profile has been approved and is now visible to clients:\n${appUrl()}/lawyers/${lawyer.slug}\n\n- LawyerDex`
    : `Hi ${user.name},\n\nWe could not approve your profile yet.${note ? `\n\nReviewer note: ${note}` : ""}\n\nPlease update your details and resubmit from your dashboard:\n${appUrl()}/dashboard\n\n- LawyerDex`;
  await sendMail({ to: user.email, subject, text });
}

export async function sendPasswordResetEmail(user, token) {
  const link = `${appUrl()}/reset-password?token=${token}`;
  await sendMail({
    to: user.email,
    subject: "Reset your LawyerDex password",
    text: `Hi ${user.name},\n\nUse this link to choose a new password. It expires in 1 hour:\n${link}\n\nIf you did not ask for this, you can ignore this email; your password will not change.\n\n- LawyerDex`,
  });
}
