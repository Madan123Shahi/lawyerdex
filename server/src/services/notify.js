import { User } from "../models/User.js";

// Tell a lawyer about an admin decision.
// For now this only logs. Replace the console.log with your mail provider (SES, Postmark, Resend, Nodemailer…).
export async function notifyVerificationDecision(lawyer, status, note) {
  const user = await User.findById(lawyer.user).select("email name");
  if (!user) return;
  const subject =
    status === "approved"
      ? "Your LawyerDex profile is live"
      : "Your LawyerDex profile needs changes";
  console.log(
    `[notify] to=${user.email} subject="${subject}"${note ? ` note="${note}"` : ""}`,
  );
}
