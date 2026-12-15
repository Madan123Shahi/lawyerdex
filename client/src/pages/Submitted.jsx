import { Navigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api.js";
import Spinner from "../components/Spinner.jsx";
import AwaitingReview from "../components/AwaitingReview.jsx";

export default function Submitted() {
  const { data: p, isLoading } = useQuery({
    queryKey: ["my-profile"],
    queryFn: async () => (await api("/lawyers/me/profile")).profile,
  });
  if (isLoading) return <Spinner />;
  // only show this page while a submitted profile is waiting for the admin
  if (!p?.submittedAt || p.verificationStatus !== "pending")
    return <Navigate to="/dashboard" replace />;
  return <AwaitingReview />;
}
