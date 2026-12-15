import { Clock } from "lucide-react";

export default function AwaitingReview() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <Clock className="mx-auto h-12 w-12 text-amber-600" aria-hidden />
      <h1 className="mt-4 text-2xl font-bold">
        Your profile is awaiting review and approval.
      </h1>
    </div>
  );
}
