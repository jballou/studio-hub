"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/Icon";
import { projectsRepo, repo } from "@/lib/data";

type Hit = { id: string; title: string; sub: string; href: string; kind: "Project" | "Design" };
const KIND: Record<Hit["kind"], { icon: IconName; color: string }> = { Project: { icon: "ticket", color: "text-info-fg" }, Design: { icon: "image", color: "text-gold-fg" } };

/** Quick jump across projects and designs. Full search (comments, filters) is a later screen. */
export function SearchDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [designs, setDesigns] = useState<Hit[]>([]);
  const [found, setFound] = useState<Hit[]>([]);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
    repo.listAssets().then((assets) => setDesigns(assets.map((a) => ({ id: a.id, title: a.name, sub: a.projectKey, href: `/review/${a.id}`, kind: "Design" }))));
  }, []);

  // Projects are looked up as you type (after a short pause, from two letters), never as a whole list on open: opening
  // search shouldn't cost a Jira call, and each lookup is cached on the server.
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      projectsRepo.searchProjects("u-avery", t, 8).then((ps) => {
        if (live) setFound(ps.map((p) => ({ id: p.id, title: p.title, sub: p.jiraKey, href: `/projects/${p.jiraKey}`, kind: "Project" })));
      }).catch(() => { if (live) setFound([]); });
    }, 300);
    return () => { live = false; clearTimeout(timer); };
  }, [q]);

  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    const mine = t ? designs.filter((h) => `${h.title} ${h.sub} ${h.kind}`.toLowerCase().includes(t)) : designs;
    return [...(t.length >= 2 ? found : []), ...mine].slice(0, 8);
  }, [q, designs, found]);

  const go = (h?: Hit) => {
    if (!h) return;
    onClose();
    router.push(h.href);
  };

  const typing = q.length > 0;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-n-1000/40 p-4 pt-[12vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="w-full max-w-xl"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === "Enter") go(hits[active]);
        }}
      >
        <div className="rounded-tight border border-line bg-white p-4 shadow-xl">
          <label htmlFor="search-input" className="mb-2 block text-xs font-medium text-muted">Search</label>
          <div className="relative">
            <input
              id="search-input"
              ref={input}
              type="text"
              value={q}
              onChange={(e) => { setQ(e.target.value); setActive(0); }}
              placeholder="Search projects and designs"
              autoComplete="off"
              className="block h-12 w-full rounded-tight border border-control bg-white pl-4 pr-12 text-sm !outline-none focus:border-brand"
            />
            {/* The magnifier slides out for an arrow once you type, as a hint that Enter opens the top match. */}
            <span aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted">
              <span className={`absolute inset-0 transition duration-200 ${typing ? "translate-y-3 opacity-0" : ""}`}><Icon name="search" size={16} /></span>
              <span className={`absolute inset-0 transition duration-200 ${typing ? "" : "-translate-y-3 opacity-0"}`}><Icon name="chevronRight" size={16} /></span>
            </span>
          </div>

          <div className="mt-2 overflow-hidden rounded-tight border border-line bg-white">
            <ul className="max-h-80 overflow-y-auto p-2" role="listbox" aria-label="Results">
              {hits.length === 0 && <li className="p-4 text-center text-sm text-muted">{typing ? "No matches." : "Nothing to show yet."}</li>}
              {hits.map((h, i) => (
                <li key={`${h.href}-${h.id}`} role="option" aria-selected={i === active} className="rise" style={{ animationDelay: `${Math.min(i, 6) * 30}ms` }}>
                  <button
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(h)}
                    className={`flex w-full items-center gap-4 rounded-tight px-4 py-2 text-left ${i === active ? "bg-n-150" : ""}`}
                  >
                    <span aria-hidden="true" className={`shrink-0 ${KIND[h.kind].color}`}><Icon name={KIND[h.kind].icon} size={16} /></span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{h.title}</span>
                    <span className="shrink-0 font-mono text-xs text-muted">{h.sub}</span>
                    <span className="w-14 shrink-0 text-right text-xs text-muted">{h.kind}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between gap-4 border-t border-line px-4 py-2 text-xs text-muted">
              <span>↑↓ to move · Enter to open</span>
              <span>ESC to close</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
