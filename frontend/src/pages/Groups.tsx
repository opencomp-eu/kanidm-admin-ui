import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { listGroups, listOAuth2Apps, listUsers } from "../api";
import type { KanidmEntry } from "../types";
import {
  appAccessGroups,
  appDisplayName,
  attrVal,
  entryName,
  groupMemberNames,
  isSystemEntry,
  matchesQuery,
  userDisplayName,
} from "../types";
import { useLoader, usePageTitle } from "../hooks";
import Avatar from "../components/Avatar";
import Icon from "../components/Icon";
import PageHeader from "../components/PageHeader";
import SearchInput from "../components/SearchInput";
import { Banner, EmptyState, ErrorBanner, LoadingState } from "../components/States";
import { CreateGroupModal } from "../components/GroupModals";
import { plural, useI18n } from "../i18n";

const AVATAR_STACK_LIMIT = 4;

function GroupCard({
  group,
  displayNames,
  appNames,
}: {
  group: KanidmEntry;
  displayNames: Map<string, string>;
  appNames: string[];
}) {
  const { t } = useI18n();
  const name = entryName(group);
  const members = groupMemberNames(group);
  return (
    <Link to={`/groups/${encodeURIComponent(name)}`} className="group-card">
      <div className="group-card-head">
        <span className="option-icon">
          <Icon name="groups" size={18} />
        </span>
        <span className="group-card-name">{name}</span>
      </div>
      <p className="group-card-description">
        {attrVal(group, "description") || <span className="muted-italic">{t("groups.noDescription")}</span>}
      </p>
      {appNames.length > 0 && (
        <p className="group-card-apps">
          <Icon name="apps" size={14} />
          {appNames.join(", ")}
        </p>
      )}
      <div className="group-card-foot">
        <div className="avatar-stack">
          {members.slice(0, AVATAR_STACK_LIMIT).map((m) => (
            <Avatar key={m} name={displayNames.get(m) ?? m} seed={m} size="sm" />
          ))}
        </div>
        <span className="muted small">
          {members.length === 0 ? t("groups.noMembers") : plural("common.members", members.length)}
        </span>
      </div>
    </Link>
  );
}

export default function Groups() {
  const { t } = useI18n();
  usePageTitle(t("groups.title"));
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [showSystem, setShowSystem] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const { data, error, reload } = useLoader(
    () =>
      Promise.all([
        listGroups(),
        listUsers(),
        listOAuth2Apps().catch(() => [] as KanidmEntry[]),
      ]),
    [],
  );

  const [groups, users, apps] = data ?? [[], [], []];
  const displayNames = new Map(users.map((u) => [entryName(u), userDisplayName(u)]));
  const appsByGroup = new Map<string, string[]>();
  for (const app of apps) {
    for (const g of appAccessGroups(app)) {
      appsByGroup.set(g, [...(appsByGroup.get(g) ?? []), appDisplayName(app)]);
    }
  }
  const matching = groups
    .filter((g) => matchesQuery(query, entryName(g), attrVal(g, "description")))
    .sort((a, b) => entryName(a).localeCompare(entryName(b)));
  const orgGroups = matching.filter((g) => !isSystemEntry(g));
  const systemGroups = matching.filter(isSystemEntry);
  const systemTotal = groups.filter(isSystemEntry).length;

  const renderGrid = (list: KanidmEntry[]) => (
    <div className="card-grid">
      {list.map((g) => (
        <GroupCard
          key={entryName(g)}
          group={g}
          displayNames={displayNames}
          appNames={appsByGroup.get(entryName(g)) ?? []}
        />
      ))}
    </div>
  );

  return (
    <div>
      <PageHeader
        title={t("groups.title")}
        description={t("groups.description")}
        actions={
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Icon name="plus" size={16} />
            {t("groups.create")}
          </button>
        }
      />

      {error !== null && <ErrorBanner error={error} onRetry={reload} />}

      <div className="toolbar">
        <SearchInput value={query} onChange={setQuery} placeholder={t("common.searchGroups")} />
        {systemTotal > 0 && (
          <label className="toggle">
            <input type="checkbox" checked={showSystem} onChange={(e) => setShowSystem(e.target.checked)} />
            <span className="toggle-track" aria-hidden="true" />
            {t("groups.showBuiltin", { count: systemTotal })}
          </label>
        )}
      </div>

      {!data && !error ? (
        <LoadingState />
      ) : (
        <>
          {orgGroups.length > 0 ? (
            renderGrid(orgGroups)
          ) : query ? (
            <EmptyState icon="search" title={t("groups.noMatchesTitle")}>
              {t("groups.noMatchesBody", { query })}
            </EmptyState>
          ) : (
            <EmptyState
              icon="groups"
              title={t("groups.emptyTitle")}
              action={
                <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
                  <Icon name="plus" size={16} />
                  {t("groups.createFirst")}
                </button>
              }
            >
              {t("groups.emptyBody")}
            </EmptyState>
          )}

          {showSystem && systemGroups.length > 0 && (
            <section className="system-section">
              <h2>{t("groups.builtinTitle")}</h2>
              <Banner tone="warning">
                {t("groups.builtinWarning")}
              </Banner>
              {renderGrid(systemGroups)}
            </section>
          )}
        </>
      )}

      {showCreate && (
        <CreateGroupModal
          onClose={() => setShowCreate(false)}
          onCreated={(name) => navigate(`/groups/${encodeURIComponent(name)}`)}
        />
      )}
    </div>
  );
}
