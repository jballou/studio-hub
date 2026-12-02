"use client";

import { useRef, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { CloseButton } from "@/components/ui/CloseButton";
import { AtlassianSiteHelp } from "./AtlassianSiteHelp";
import { ShaderBackground } from "./ShaderBackground";

const DOMAIN = "@surveymonkey.com";
// People who have been through sign-in on this browser before already know the picker, so they skip the explainer.
const SEEN_KEY = "hub-welcome-done";

/** Centered sign-in card over the animated background. The only thing asked is a work email; Atlassian confirms it's really you. */
export function SignInCard({ action, error, errorCode, callbackUrl, site }: { action: (formData: FormData) => void | Promise<void>; error?: string; /** which problem the message is about, so the page can show a picture for it */ errorCode?: string; callbackUrl: string; /** The Jira site people must pick on Atlassian's screen, for example surveymonkey.atlassian.net */ site?: string }) {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [help, setHelp] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const clean = email.trim().toLowerCase();
  const valid = clean.endsWith(DOMAIN) && clean.length > DOMAIN.length;
  const showHint = touched && clean.length > 0 && !valid;

  return (
    <>
      <ShaderBackground />
      <main className="paper grid min-h-screen place-items-center p-4">
        <div className="w-full max-w-md rounded-loose border border-white/60 bg-white/80 p-8 shadow-2xl backdrop-blur-xl [html[data-theme=dark]_&]:border-white/10 [html[data-theme=dark]_&]:bg-[#151c18]/80">
          <Logo size={56} className="mb-6 shadow-md" />
          <h1 className="text-2xl font-bold">Brand Creative Hub</h1>
          <p className="mb-6 mt-2 text-sm text-muted">Briefs, reviews and your day, all tied to your Jira tickets.</p>

          {error && errorCode === "NoJiraSite" && site ? (
            <div role="alert" className="mb-4 rounded-tight border border-bad-line bg-bad-bg p-4">
              <p className="mb-4 text-sm font-bold text-bad-fg">That was the wrong site. Try once more.</p>
              <AtlassianSiteHelp site={site} wrong />
            </div>
          ) : error && <p role="alert" className="mb-4 rounded-tight border border-bad-line bg-bad-bg px-4 py-2 text-sm text-bad-fg">{error}</p>}

          <form ref={form} action={action} noValidate onSubmit={(e) => {
            if (!valid) { e.preventDefault(); setTouched(true); return; }
            // First time on this browser: explain the site picker before sending them to Atlassian.
            let seen = false;
            try { seen = localStorage.getItem(SEEN_KEY) === "1"; } catch { /* storage unavailable */ }
            if (site && !seen && !confirmed.current && errorCode !== "NoJiraSite") { e.preventDefault(); setHelp(true); }
          }}>
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
            <label htmlFor="email" className="block text-sm font-bold">Work email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              autoFocus
              inputMode="email"
              placeholder={`you${DOMAIN}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setTouched(true)}
              aria-invalid={showHint}
              aria-describedby="email-hint"
              className={`mt-2 w-full rounded-tight border bg-white px-4 py-4 text-base ${showHint ? "border-bad-fg" : "border-control"}`}
            />
            <p id="email-hint" className={`mt-2 min-h-5 text-xs ${showHint ? "font-medium text-bad-fg" : "text-muted"}`}>
              {showHint ? `Use your ${DOMAIN} address.` : `Only ${DOMAIN} accounts can sign in.`}
            </p>
            <button className="btn btn-lg btn-primary mt-4 w-full focus-visible:outline-offset-4">Continue</button>
          </form>

          {site && <button type="button" onClick={() => setHelp(true)} className="mt-4 text-sm font-medium text-brand hover:underline">Which site do I pick on Atlassian&apos;s screen?</button>}

          <p className="mt-6 text-center text-xs text-muted">Atlassian will ask you to confirm it&apos;s you. Right after, you can optionally connect Google Calendar and Tasks.</p>
        </div>
      </main>
      {help && site && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-n-1000/50 p-4" onMouseDown={() => setHelp(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="site-help-title" onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape") setHelp(false); }} className="w-full max-w-md rounded-loose border border-line bg-white p-6 shadow-xl">
            <div className="flex items-start gap-4">
              <h2 id="site-help-title" className="min-w-0 flex-1 text-xl font-bold">One thing to pick on the next screen</h2>
              <CloseButton onClick={() => setHelp(false)} />
            </div>
            <div className="mt-4"><AtlassianSiteHelp site={site} /></div>
            <button autoFocus onClick={() => { confirmed.current = true; setHelp(false); if (valid) form.current?.requestSubmit(); }} className="btn btn-lg btn-primary mt-6 w-full">{valid ? "Got it, continue to Atlassian" : "Got it"}</button>
          </div>
        </div>
      )}
    </>
  );
}
