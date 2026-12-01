"use client";

import { useSearchParams } from "next/navigation";
import { LogoLoader } from "@/components/ui/LogoLoader";
import { ProjectsView } from "./ProjectsView";
import { RequesterProjects } from "./RequesterProjects";
import { useMe } from "@/hooks/useMe";
import { isJira } from "@/lib/data/mode";

/** Requesters get their own, simpler Projects page; the creative team keeps the planning view. Add ?as=requester to preview the requester page. */
export function ProjectsEntry() {
  const me = useMe();
  const preview = useSearchParams().get("as") === "requester";
  if (isJira && !me) return <div className="flex justify-center py-24 text-brand"><LogoLoader size={96} label="Loading projects" /></div>;
  if (preview || me?.role === "requester") return <RequesterProjects />;
  return <ProjectsView />;
}
