import type { IconName } from "./components/Icon";
import type { KanidmEntry } from "./types";
import {
  accountStatus,
  appAccessGroups,
  appDisplayName,
  attrVal,
  entryName,
  formatDate,
  groupMemberNames,
  isSuspended,
  isSystemEntry,
  systemGroupNameSet,
  teamGroupNames,
  userDisplayName,
} from "./types";
import { plural, t } from "./i18n";

export interface InsightItem {
  key: string;
  label: string;
  sublabel?: string;
  to: string;
}

export interface Insight {
  id: string;
  tone: "warning" | "info" | "danger";
  icon: IconName;
  title: string;
  description: string;
  items: InsightItem[];
}

const SOON_DAYS = 14;

const personItem = (u: KanidmEntry, sublabel?: string): InsightItem => ({
  key: entryName(u),
  label: userDisplayName(u),
  sublabel: sublabel ?? entryName(u),
  to: `/users/${encodeURIComponent(entryName(u))}`,
});

const groupItem = (g: KanidmEntry): InsightItem => ({
  key: entryName(g),
  label: entryName(g),
  sublabel: attrVal(g, "description") || undefined,
  to: `/groups/${encodeURIComponent(entryName(g))}`,
});

/** Housekeeping suggestions for the home page, most important first. */
export function buildInsights(
  users: KanidmEntry[],
  groups: KanidmEntry[],
  apps: KanidmEntry[],
  now = new Date(),
): Insight[] {
  const systemNames = systemGroupNameSet(groups);
  const orgGroups = groups.filter((g) => !isSystemEntry(g));
  const activeUsers = users.filter((u) => !isSuspended(u));
  const soon = new Date(now.getTime() + SOON_DAYS * 86_400_000);

  const endingSoon = activeUsers.filter((u) => {
    const s = accountStatus(u, now);
    return s.kind === "active" && s.endsAt && s.endsAt <= soon;
  });
  const noGroups = activeUsers.filter((u) => teamGroupNames(u, systemNames).length === 0);
  const noEmail = activeUsers.filter((u) => !attrVal(u, "mail"));
  const suspended = users.filter(isSuspended);
  const emptyGroups = orgGroups.filter((g) => groupMemberNames(g).length === 0);
  const appsWithoutAccess = apps.filter((a) => appAccessGroups(a).length === 0);

  const insights: Insight[] = [
    {
      id: "ending-soon",
      tone: "warning",
      icon: "clock",
      title: plural("insight.endingSoon.title", endingSoon.length, { days: SOON_DAYS }),
      description: t("insight.endingSoon.description"),
      items: endingSoon.map((u) => {
        const s = accountStatus(u, now);
        return personItem(u, s.kind === "active" && s.endsAt ? t("insight.endingSoon.item", { date: formatDate(s.endsAt) }) : undefined);
      }),
    },
    {
      id: "apps-without-access",
      tone: "warning",
      icon: "apps",
      title: plural("insight.appsWithoutAccess.title", appsWithoutAccess.length),
      description: t("insight.appsWithoutAccess.description"),
      items: appsWithoutAccess.map((a) => ({
        key: entryName(a),
        label: appDisplayName(a),
        sublabel: entryName(a),
        to: `/oauth2/${encodeURIComponent(entryName(a))}`,
      })),
    },
    {
      id: "no-groups",
      tone: "warning",
      icon: "groups",
      title: plural("insight.noGroups.title", noGroups.length),
      description: t("insight.noGroups.description"),
      items: noGroups.map((u) => personItem(u)),
    },
    {
      id: "no-email",
      tone: "info",
      icon: "mail",
      title: plural("insight.noEmail.title", noEmail.length),
      description: t("insight.noEmail.description"),
      items: noEmail.map((u) => personItem(u)),
    },
    {
      id: "suspended",
      tone: "info",
      icon: "lock",
      title: plural("insight.suspended.title", suspended.length),
      description: t("insight.suspended.description"),
      items: suspended.map((u) => {
        const s = accountStatus(u, now);
        return personItem(u, s.kind === "suspended" && s.since ? t("insight.suspended.item", { date: formatDate(s.since) }) : undefined);
      }),
    },
    {
      id: "empty-groups",
      tone: "info",
      icon: "groups",
      title: plural("insight.emptyGroups.title", emptyGroups.length),
      description: t("insight.emptyGroups.description"),
      items: emptyGroups.map(groupItem),
    },
  ];

  return insights.filter((i) => i.items.length > 0);
}
