"use client";

import { Icon } from "@/components/ui/Icon";

// A drawn copy of Atlassian's "Install app on" list (not a screenshot, so it never shows anyone's account and never goes stale).
const SANDBOX = "surveymonkey-sandbox-550.atlassian.net";

/** Shows which site to choose on Atlassian's consent screen. `wrong` is for someone who already picked the other one. */
export function AtlassianSiteHelp({ site, wrong = false }: { site: string; wrong?: boolean }) {
  return (
    <div>
      <p className="text-sm">
        {wrong ? "The Hub needs the other site. Under " : "On the next screen, under "}
        <b>&ldquo;Install app on&rdquo;</b>, choose <b className="select-all text-brand">{site}</b>.
      </p>
      <div className="mt-4 rounded-tight border border-line bg-n-100 p-4" role="img" aria-label={`Atlassian's site list. Choose ${site}, not the sandbox site.`}>
        <div aria-hidden="true">
          <p className="mb-2 text-xs font-bold text-muted">Install app on <span className="text-bad-fg">*</span></p>
          <div className="flex h-10 items-center justify-between rounded-tight border border-control bg-white px-4 text-sm text-muted">Choose a site <Icon name="chevronDown" size={14} /></div>
          <ul className="mt-2 overflow-hidden rounded-tight border border-line bg-white text-sm shadow-sm">
            <li className="flex flex-col items-start gap-2 border-b border-line px-4 py-2 text-muted">
              <span className="min-w-0 break-words line-through decoration-n-400">{SANDBOX}</span>
              <span className="inline-flex items-center gap-2 rounded-round border border-bad-line bg-bad-bg px-2 text-xs font-bold text-bad-fg"><Icon name="x" size={12} /> Not this one</span>
            </li>
            <li className="flex flex-col items-start gap-2 border-l-4 border-brand bg-brand-soft px-4 py-2 font-bold">
              <span className="min-w-0 break-words">{site}</span>
              <span className="inline-flex items-center gap-2 rounded-round border border-ok-line bg-ok-bg px-2 text-xs font-bold text-ok-fg"><Icon name="check" size={12} /> Choose this one</span>
            </li>
          </ul>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted">Then click <b>Accept</b>. Sites with &ldquo;sandbox&rdquo; in the name are for testing and won&apos;t work here.</p>
    </div>
  );
}
