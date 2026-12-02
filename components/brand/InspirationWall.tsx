"use client";

import { useEffect, useRef, useState } from "react";
import { LoadingImg } from "@/components/ui/LoadingImg";

export type WallItem = { id: string; name: string; mimeType: string; size?: number; width?: number; height?: number };
type Kind = "photos" | "illustrations";

/** A few big images from the full-bleed retouched folder, edge to edge in a varied grid. Click one to open it. */
// Eight tiles that fill a 4 x 4 block exactly, so the grid has no gaps.
const SHAPES = ["md:col-span-2 md:row-span-2", "md:row-span-2", "", "", "md:row-span-2", "md:col-span-2 md:row-span-2", "", ""];

/** `fit`: nothing follows the wall, so on wide screens it stretches down to the bottom of the window and the page doesn't scroll. */
export function InspirationWall({ kind, onOpen, fit = false }: { kind: Kind; onOpen: (i: WallItem) => void; fit?: boolean }) {
  const [items, setItems] = useState<WallItem[] | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    fetch(`/api/brand/drive/wall?kind=${kind}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => setItems(Array.isArray(b?.items) ? b.items : []))
      .catch(() => setItems([]));
  }, [kind]);

  // While the list is still coming, the grid is already there as grey placeholders, so the page never looks empty or jumps.
  const ready = items === null || items.length >= 8;
  useEffect(() => {
    // Measuring the page after it has drawn, so this has to set state from an effect.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (!fit || !ready) { setHeight(null); return; }
    const measure = () => {
      const el = list.current;
      if (!el || window.innerWidth < 768) { setHeight(null); return; }
      // Down to 18px above the bottom of the window (the panel's own margin and border take the rest), never shorter than 4 rows of 9rem.
      const top = el.getBoundingClientRect().top + window.scrollY;
      setHeight(Math.max(Math.round(window.innerHeight - 18 - top), 4 * 144 + 3 * 8));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.documentElement);
    window.addEventListener("resize", measure);
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [fit, ready]);

  if (!ready) return null;
  const fitted = fit && height !== null;
  return (
    <section aria-label="Inspiration" aria-busy={items === null} className={fit ? "mb-8 md:-mb-6" : "mb-8"}>
      <ul ref={list} style={fitted ? { height } : undefined} className={`${fitted ? "md:grid-rows-4 " : ""}-mx-4 grid auto-rows-[14rem] grid-cols-2 grid-flow-dense gap-2 md:-mx-8 md:auto-rows-[16rem] md:grid-cols-4`}>
        {items === null ? SHAPES.map((shape, n) => (
          <li key={`sk-${n}`} className={shape}><div className="skeleton h-full w-full" /></li>
        )) : items.map((i, n) => (
          <li key={i.id} className={`${SHAPES[n % SHAPES.length]} [animation:wall-in_var(--dur-slow)_var(--ease-out-soft)_both]`} style={{ animationDelay: `${n * 60}ms` }}>
            <button onClick={() => onOpen(i)} aria-label={`Preview ${i.name}`} className="group relative block h-full w-full overflow-hidden rounded-tight bg-n-150">
              <LoadingImg checker={i.mimeType === "image/png"} src={`/api/brand/drive/file/${i.id}?kind=${kind}&mode=thumb&s=1000&m=${i.mimeType === "image/png" ? "png" : "x"}`} eager={n < 4} className="h-full w-full object-cover t-slow group-hover:scale-105" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
