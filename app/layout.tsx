import type { Metadata } from "next";
import "./globals.css";
import "./skin-tile.css";
import { Suspense } from "react";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/Shell";
import { SegIndicator } from "@/components/SegIndicator";
import { Tour } from "@/components/Tour";
import { UsageTracker } from "@/components/UsageTracker";
import { DepartmentNudge } from "@/components/DepartmentNudge";
import { PreviewBanner } from "@/components/PreviewBanner";
import { MovedNotice } from "@/components/MovedNotice";

export const metadata: Metadata = {
  title: "Brand Creative Hub",
  description: "Briefs, assets and review, anchored to Jira",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-skin={process.env.NEXT_PUBLIC_SKIN ?? "tile"} className="h-full antialiased" suppressHydrationWarning>
      <head>
        {/* Sets the saved (or system) theme before first paint so dark mode doesn't flash light. */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem('hub-theme');if(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)t='dark';if(t==='dark')document.documentElement.setAttribute('data-theme','dark')}catch(e){}` }} />
        {/* Keeps Chrome's install prompt (when it offers one) so the Help tour can point at it. */}
        <script dangerouslySetInnerHTML={{ __html: `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__hubInstall=e});window.addEventListener('appinstalled',function(){window.__hubInstall=null})` }} />
        <link rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href="https://prod.smassets.net/assets/static/fonts/national2/regular.woff2" />
        <link rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href="https://prod.smassets.net/assets/static/fonts/national2/bold.woff2" />
      </head>
      <body className="flex min-h-full flex-row">
        <Suspense fallback={<div className="w-16 shrink-0 max-md:hidden" />}>
          <Sidebar />
        </Suspense>
        <div className="shell my-2 mr-2 flex min-h-[calc(100vh-16px)] min-w-0 flex-1 flex-col overflow-clip rounded-loose border border-line bg-paper shadow-sm first:ml-2 max-md:ml-2">
          <Suspense fallback={null}><TopBar /></Suspense>
          <SegIndicator />
          <div className="paper flex min-w-0 flex-1 flex-col">{children}</div>
        </div>
        <Tour />
        <Suspense fallback={null}><UsageTracker /></Suspense>
        <PreviewBanner />
        <Suspense fallback={null}><DepartmentNudge /></Suspense>
        <MovedNotice />
      </body>
    </html>
  );
}
