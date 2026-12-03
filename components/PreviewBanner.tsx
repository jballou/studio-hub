"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { isPreview, setPreview } from "@/lib/data/preview";

const subscribe = () => () => {};

/** Shown on every page while an admin is viewing the Hub as a requester with sample data. */
export function PreviewBanner() {
  const on = useSyncExternalStore(subscribe, isPreview, () => false);
  if (!on) return null;
  return (
    <div role="status" className="fixed bottom-4 left-1/2 z-[60] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-loose border border-line bg-n-1000 py-2 pl-4 pr-2 text-sm text-n-50 shadow-xl">
      <Icon name="eye" size={16} />
      <span className="min-w-0 whitespace-nowrap">Viewing as a requester, with sample data</span>
      <button onClick={() => setPreview(false)} className="btn btn-sm btn-secondary shrink-0">Exit preview</button>
    </div>
  );
}
