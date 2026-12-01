import { Suspense } from "react";
import { BriefWizard } from "@/components/brief/BriefWizard";

export default function NewBriefPage() {
  return <Suspense fallback={<p className="p-8 text-sm text-muted">Loading…</p>}><BriefWizard /></Suspense>;
}
