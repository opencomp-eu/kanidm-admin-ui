import { useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { disableUser, listGroups, listOAuth2Apps, listUsers } from "../api";
import type { KanidmEntry } from "../types";
import {
  appDisplayName,
  attrVal,
  entryName,
  groupMemberNames,
  isSuspended,
  isSystemEntry,
  matchesQuery,
  systemGroupNameSet,
  teamGroupNames,
  userDisplayName,
} from "../types";
import { buildInsights } from "../insights";
import { useAction, useLoader, usePageTitle } from "../hooks";
import Avatar from "../components/Avatar";
import Card from "../components/Card";
import ConfirmDialog from "../components/ConfirmDialog";
import Icon from "../components/Icon";
import type { IconName } from "../components/Icon";
import InsightRow from "../components/InsightRow";
import PickerModal from "../components/PickerModal";
import { personOptions } from "../components/PickerList";
import SearchInput from "../components/SearchInput";
import StatusBadge from "../components/StatusBadge";
import { ErrorBanner, LoadingState } from "../components/States";
import { CreatePersonModal, SetupLinkModal } from "../components/UserModals";
import { CreateGroupModal } from "../components/GroupModals";
import { plural, t, tRich, useI18n } from "../i18n";

const TOP_GROUPS_LIMIT = 5;
const SEARCH_RESULTS_LIMIT = 6;

type Dialog =
  | { kind: "create-person" }
  | { kind: "create-group" }
  | { kind: "pick-link" }
  | { kind: "pick-offboard" }
  | { kind: "setup-link"; user: KanidmEntry }
  | { kind: "confirm-offboard"; user: KanidmEntry };

function greeting(name: string, now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return t("dashboard.goodMorning", { name });
  if (hour < 18) return t("dashboard.goodAfternoon", { name });
  return t("dashboard.goodEvening", { name });
}

function QuickAction({
  icon,
  title,
  description,
  onClick,
  primary,
}: {
  icon: IconName;
  title: string;
  description: string;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button className={`quick-action${primary ? " primary" : ""}`} onClick={onClick}>
      <span className="quick-action-icon">
        <Icon name={icon} size={20} />
      </span>
      <span className="quick-action-title">{title}</span>
      <span className="quick-action-description">{description}</span>
    </button>
  );
}

function HomeSearch({ users, groups }: { users: KanidmEntry[]; groups: KanidmEntry[] }) {
  useI18n();
  const [query, setQuery] = useState("");
  const people = users
    .filter((u) => matchesQuery(query, userDisplayName(u), entryName(u), attrVal(u, "mail")))
    .slice(0, SEARCH_RESULTS_LIMIT);
  const matchingGroups = groups
    .filter((g) => matchesQuery(query, entryName(g), attrVal(g, "description")))
    .slice(0, 3);
  const hasQuery = query.trim().length > 0;

  return (
    <div className="home-search">
      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder={t("dashboard.searchPlaceholder")}
      />
      {hasQuery && (
        <div className="search-results">
          {people.length === 0 && matchingGroups.length === 0 ? (
            <div className="search-empty">{t("dashboard.searchEmpty", { query })}</div>
          ) : (
            <>
              {people.map((u) => (
                <Link key={entryName(u)} to={`/users/${encodeURIComponent(entryName(u))}`} className="search-result">
                  <Avatar name={userDisplayName(u)} seed={entryName(u)} size="sm" />
                  <span className="search-result-text">
                    <span>{userDisplayName(u)}</span>
                    <span className="muted">{attrVal(u, "mail") || entryName(u)}</span>
                  </span>
                  <StatusBadge user={u} />
                </Link>
              ))}
              {matchingGroups.map((g) => (
                <Link key={entryName(g)} to={`/groups/${encodeURIComponent(entryName(g))}`} className="search-result">
                  <span className="option-icon">
                    <Icon name="groups" size={16} />
                  </span>
                  <span className="search-result-text">
                    <span>{entryName(g)}</span>
                    <span className="muted">{plural("dashboard.groupResult", groupMemberNames(g).length)}</span>
                  </span>
                </Link>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  useI18n();
  usePageTitle(t("nav.home"));
  const me = useOutletContext<KanidmEntry>();
  const navigate = useNavigate();
  const { run } = useAction();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { data, error, reload } = useLoader(
    () => Promise.all([listUsers(), listGroups(), listOAuth2Apps()]),
    [],
  );
  const close = () => setDialog(null);

  const firstName = userDisplayName(me).split(" ")[0] ?? "";

  if (error) return <ErrorBanner error={error} onRetry={reload} />;
  if (!data) return <LoadingState label={t("dashboard.loading")} />;

  const [users, groups, apps] = data;
  const systemNames = systemGroupNameSet(groups);
  const orgGroups = groups.filter((g) => !isSystemEntry(g));
  const activeUsers = users.filter((u) => !isSuspended(u));
  const suspendedCount = users.length - activeUsers.length;
  const fullySetUp = activeUsers.filter(
    (u) => attrVal(u, "mail") && teamGroupNames(u, systemNames).length > 0,
  ).length;
  const health = activeUsers.length ? Math.round((fullySetUp / activeUsers.length) * 100) : 100;
  const insights = buildInsights(users, groups, apps);
  const topGroups = [...orgGroups]
    .sort((a, b) => groupMemberNames(b).length - groupMemberNames(a).length)
    .slice(0, TOP_GROUPS_LIMIT);
  const maxMembers = Math.max(1, ...topGroups.map((g) => groupMemberNames(g).length));

  return (
    <div className="dashboard">
      <section className="hero">
        <div>
          <h1>{greeting(firstName)}</h1>
          <p className="page-description">{t("dashboard.intro")}</p>
        </div>
        <HomeSearch users={users} groups={orgGroups} />
      </section>

      <section className="quick-actions" aria-label={t("dashboard.quickActions")}>
        <QuickAction
          primary
          icon="personAdd"
          title={t("dashboard.addPerson")}
          description={t("dashboard.addPersonDescription")}
          onClick={() => setDialog({ kind: "create-person" })}
        />
        <QuickAction
          icon="key"
          title={t("dashboard.sendLink")}
          description={t("dashboard.sendLinkDescription")}
          onClick={() => setDialog({ kind: "pick-link" })}
        />
        <QuickAction
          icon="personOff"
          title={t("dashboard.offboard")}
          description={t("dashboard.offboardDescription")}
          onClick={() => setDialog({ kind: "pick-offboard" })}
        />
        <QuickAction
          icon="groups"
          title={t("dashboard.createGroup")}
          description={t("dashboard.createGroupDescription")}
          onClick={() => setDialog({ kind: "create-group" })}
        />
      </section>

      <section className="stat-grid">
        <Link to="/users" className="stat-card">
          <span className="stat-icon stat-icon-people">
            <Icon name="people" size={20} />
          </span>
          <span className="stat-value">{activeUsers.length}</span>
          <span className="stat-label">{plural("dashboard.activePeople", activeUsers.length)}</span>
          {suspendedCount > 0 && <span className="stat-sub">{t("dashboard.suspendedCount", { count: suspendedCount })}</span>}
        </Link>
        <Link to="/groups" className="stat-card">
          <span className="stat-icon stat-icon-groups">
            <Icon name="groups" size={20} />
          </span>
          <span className="stat-value">{orgGroups.length}</span>
          <span className="stat-label">{plural("dashboard.groups", orgGroups.length)}</span>
        </Link>
        <Link to="/oauth2" className="stat-card">
          <span className="stat-icon stat-icon-apps">
            <Icon name="apps" size={20} />
          </span>
          <span className="stat-value">{apps.length}</span>
          <span className="stat-label">{plural("dashboard.connectedApps", apps.length)}</span>
        </Link>
        <div className="stat-card">
          <span className="stat-icon stat-icon-health">
            <Icon name="check" size={20} />
          </span>
          <span className="stat-value">{health}%</span>
          <span className="stat-label">{t("dashboard.profilesComplete")}</span>
          <div className="meter" aria-hidden="true">
            <div className="meter-fill" style={{ width: `${health}%` }} />
          </div>
          <span className="stat-sub">
            {t("dashboard.profilesCompleteSub", { done: fullySetUp, total: activeUsers.length })}
          </span>
        </div>
      </section>

      <div className="dash-columns">
        <Card
          title={t("dashboard.suggestedActions")}
          description={insights.length ? t("dashboard.suggestedActionsDescription") : undefined}
        >
          {users.length === 0 ? (
            <div className="all-clear">
              <span className="all-clear-icon">
                <Icon name="sparkles" size={20} />
              </span>
              <div>
                <strong>{t("dashboard.welcomeTitle")}</strong>
                <div className="muted">{t("dashboard.welcomeBody")}</div>
              </div>
            </div>
          ) : insights.length === 0 ? (
            <div className="all-clear">
              <span className="all-clear-icon">
                <Icon name="check" size={20} />
              </span>
              <div>
                <strong>{t("dashboard.tidyTitle")}</strong>
                <div className="muted">{t("dashboard.tidyBody")}</div>
              </div>
            </div>
          ) : (
            <div className="insight-list">
              {insights.map((i) => (
                <InsightRow key={i.id} insight={i} />
              ))}
            </div>
          )}
        </Card>

        <div className="dash-side">
          <Card
            title={t("dashboard.biggestGroups")}
            actions={
              <Link to="/groups" className="link-subtle">
                {t("dashboard.viewAll")}
              </Link>
            }
          >
            {topGroups.length === 0 ? (
              <p className="muted small">{t("dashboard.noGroups")}</p>
            ) : (
              <ul className="group-bars">
                {topGroups.map((g) => {
                  const count = groupMemberNames(g).length;
                  return (
                    <li key={entryName(g)}>
                      <div className="group-bar-label">
                        <Link to={`/groups/${encodeURIComponent(entryName(g))}`}>{entryName(g)}</Link>
                        <span className="muted">{count}</span>
                      </div>
                      <div className="meter">
                        <div className="meter-fill" style={{ width: `${(count / maxMembers) * 100}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          <Card
            title={t("dashboard.connectedAppsTitle")}
            actions={
              <Link to="/oauth2" className="link-subtle">
                {t("dashboard.manage")}
              </Link>
            }
          >
            {apps.length === 0 ? (
              <p className="muted small">
                {tRich("dashboard.noApps", {
                  link: <Link to="/oauth2">{t("dashboard.connectOne")}</Link>,
                })}
              </p>
            ) : (
              <ul className="mini-list">
                {apps.slice(0, 5).map((a) => (
                  <li key={entryName(a)}>
                    <Link to={`/oauth2/${encodeURIComponent(entryName(a))}`}>
                      <Avatar name={appDisplayName(a)} size="sm" />
                      <span>{appDisplayName(a)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {dialog?.kind === "create-person" && <CreatePersonModal onClose={close} onCreated={reload} />}
      {dialog?.kind === "create-group" && (
        <CreateGroupModal
          onClose={close}
          onCreated={(name) => navigate(`/groups/${encodeURIComponent(name)}`)}
        />
      )}
      {dialog?.kind === "pick-link" && (
        <PickerModal
          title={t("dashboard.sendLink")}
          description={t("dashboard.pickLinkDescription")}
          options={personOptions(activeUsers)}
          multiple={false}
          searchPlaceholder={t("common.searchPeople")}
          emptyMessage={t("dashboard.nobodyYet")}
          confirmLabel={() => t("dashboard.createLink")}
          onConfirm={([name]) => {
            const user = users.find((u) => entryName(u) === name);
            if (user) setDialog({ kind: "setup-link", user });
            return false;
          }}
          onClose={close}
        />
      )}
      {dialog?.kind === "setup-link" && <SetupLinkModal user={dialog.user} onClose={close} />}
      {dialog?.kind === "pick-offboard" && (
        <PickerModal
          title={t("dashboard.offboard")}
          description={t("dashboard.offboardPickDescription")}
          options={personOptions(activeUsers)}
          multiple={false}
          searchPlaceholder={t("common.searchPeople")}
          emptyMessage={t("dashboard.nobodyToOffboard")}
          confirmLabel={() => t("common.continue")}
          onConfirm={([name]) => {
            const user = users.find((u) => entryName(u) === name);
            if (user) setDialog({ kind: "confirm-offboard", user });
            return false;
          }}
          onClose={close}
        />
      )}
      {dialog?.kind === "confirm-offboard" && (
        <ConfirmDialog
          open
          title={t("person.suspendTitle", { name: userDisplayName(dialog.user) })}
          message={<p>{t("dashboard.offboardMessage")}</p>}
          confirmLabel={t("person.suspendAccess")}
          onConfirm={async () => {
            const user = dialog.user;
            const ok = await run(
              () => disableUser(entryName(user)),
              t("person.suspendedToast", { name: userDisplayName(user) }),
            );
            if (ok) {
              close();
              reload();
            }
          }}
          onCancel={close}
        />
      )}
    </div>
  );
}
