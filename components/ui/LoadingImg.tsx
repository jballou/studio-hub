"use client";

import { useState } from "react";

/**
 * An image that shows a loading placeholder until it has loaded, then fades in. The parent needs `relative`.
 * `checker`: the picture may have transparent parts, so a checkerboard sits behind it once it's there (not while loading).
 */
export function LoadingImg({ src, className = "", eager, checker = false }: { src: string; className?: string; eager?: boolean; checker?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <>
      {!done && <span role="status" aria-label="Loading image" className="skeleton pointer-events-none absolute inset-0" />}
      {checker && done && <span aria-hidden="true" className="checker absolute inset-0" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={(el) => { if (el && el.complete && el.naturalWidth > 0) setDone(true); }}
        src={src} alt="" decoding="async" loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"}
        onLoad={() => setDone(true)} onError={() => setDone(true)}
        className={`${className} relative t-move ${done ? "opacity-100" : "opacity-0"}`}
      />
    </>
  );
}
