import type { AppNotification } from "@/lib/types";

/** One sentence per notification kind, shared by the bell and by desktop notifications so they always say the same thing. */
export function notificationText(n: AppNotification | Omit<AppNotification, "id" | "createdAt" | "readAt">): { who: string; what: string } {
  const many = (n.count ?? 1) > 1;
  switch (n.kind) {
    case "review-request": return { who: n.fromName, what: many ? `asked for your feedback on a batch of ${n.count}: “${n.assetName}”` : `asked for your feedback on “${n.assetName}”` };
    case "new-version": return { who: n.fromName, what: many ? `uploaded new versions in “${n.assetName}” (${n.count})` : `uploaded a new version of “${n.assetName}”` };
    case "added": return { who: n.fromName, what: `added you to “${n.assetName}”` };
    case "approved": return { who: n.fromName, what: `approved “${n.assetName}”` };
    case "jira-comment": return { who: n.fromName, what: many ? `left ${n.count} new comments on “${n.assetName}”` : `commented on “${n.assetName}”` };
    case "changes": return { who: n.fromName, what: `asked for changes on “${n.assetName}”` };
    case "blocked": return { who: n.fromName, what: `marked ${n.projectKey} as blocked on you` };
    case "unblocked": return { who: n.fromName, what: `cleared the block on ${n.projectKey}` };
  }
}

/** Where a notification leads. */
export function notificationHref(n: Pick<AppNotification, "kind" | "projectKey" | "assetId">): string {
  if (n.kind === "blocked") return "/blocking";
  if (n.kind === "jira-comment" || n.kind === "unblocked") return `/projects/${n.projectKey}`;
  return `/review/${n.assetId}`;
}
