import { Suspense } from "react";
import { ProjectsEntry } from "@/components/projects/ProjectsEntry";

export default function ProjectsPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-muted">Loading…</p>}>
      <ProjectsEntry />
    </Suspense>
  );
}
