import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { listGroups, listUsers } from "../api";
import type { KanidmEntry } from "../types";
import {
  attrVal,
  entryName,
  isSuspended,
  matchesQuery,
  systemGroupNameSet,
  teamGroupNames,
  userDisplayName,
} from "../types";
import { useLoader, usePageTitle } from "../hooks";
import Avatar from "../components/Avatar";
import Icon from "../components/Icon";
import PageHeader from "../components/PageHeader";
import SearchInput from "../components/SearchInput";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorBanner, LoadingState } from "../components/States";
import { CreatePersonModal } from "../components/UserModals";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n";

type Filter = "all" | "active" | "suspended" | "incomplete";

const MAX_GROUP_CHIPS = 2;

export default function Users() {
  const { t } = useI18n();
  usePageTitle(t("users.title"));
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [showCreate, setShowCreate] = useState(false);
  const { data, error, reload } = useLoader(() => Promise.all([listUsers(), listGroups()]), []);

  const [users, groups] = data ?? [[], []];
  const systemNames = systemGroupNameSet(groups);
  const groupsOf = (u: KanidmEntry) => teamGroupNames(u, systemNames);
  const isIncomplete = (u: KanidmEntry) =>
    !isSuspended(u) && (!attrVal(u, "mail") || groupsOf(u).length === 0);

  const filters: { id: Filter; label: MessageKey; test: (u: KanidmEntry) => boolean }[] = [
    { id: "all", label: "users.filterAll", test: () => true },
    { id: "active", label: "users.filterActive", test: (u) => !isSuspended(u) },
    { id: "suspended", label: "users.filterSuspended", test: isSuspended },
    { id: "incomplete", label: "users.filterIncomplete", test: isIncomplete },
  ];
  const activeFilter = filters.find((f) => f.id === filter)!;
  const visible = users
    .filter(activeFilter.test)
    .filter((u) => matchesQuery(query, userDisplayName(u), entryName(u), attrVal(u, "mail")))
    .sort((a, b) => userDisplayName(a).localeCompare(userDisplayName(b)));

  return (
    <div>
      <PageHeader
        title={t("users.title")}
        description={t("users.description")}
        actions={
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Icon name="personAdd" size={16} />
            {t("users.add")}
          </button>
        }
      />

      {error !== null && <ErrorBanner error={error} onRetry={reload} />}

      <div className="toolbar">
        <SearchInput value={query} onChange={setQuery} placeholder={t("users.searchPlaceholder")} />
        <div className="segmented" role="tablist" aria-label={t("users.filterLabel")}>
          {filters.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              className={filter === f.id ? "active" : ""}
              onClick={() => setFilter(f.id)}
            >
              {t(f.label)}
              <span className="count">{users.filter(f.test).length}</span>
            </button>
          ))}
        </div>
      </div>

      {!data && !error ? (
        <LoadingState />
      ) : users.length === 0 ? (
        <EmptyState
          icon="people"
          title={t("users.emptyTitle")}
          action={
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
              <Icon name="personAdd" size={16} />
              {t("users.addFirst")}
            </button>
          }
        >
          {t("users.emptyBody")}
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState icon="search" title={t("users.noMatchesTitle")}>
          {query ? t("users.noMatchesQuery", { query }) : t("users.noMatchesFilter")}
        </EmptyState>
      ) : (
        <div className="table-card">
          <table>
            <thead>
              <tr>
                <th>{t("users.colName")}</th>
                <th className="hide-sm">{t("users.colEmail")}</th>
                <th className="hide-md">{t("users.colGroups")}</th>
                <th>{t("users.colStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((u) => {
                const name = entryName(u);
                const userGroups = groupsOf(u);
                const to = `/users/${encodeURIComponent(name)}`;
                return (
                  <tr key={attrVal(u, "uuid") || name} className="row-link" onClick={() => navigate(to)}>
                    <td>
                      <div className="identity">
                        <Avatar name={userDisplayName(u)} seed={name} muted={isSuspended(u)} />
                        <div>
                          <Link to={to} className="identity-name" onClick={(e) => e.stopPropagation()}>
                            {userDisplayName(u)}
                          </Link>
                          <div className="identity-sub">{name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="hide-sm">
                      {attrVal(u, "mail") || <span className="muted-italic">{t("users.noEmail")}</span>}
                    </td>
                    <td className="hide-md">
                      {userGroups.length === 0 ? (
                        <span className="muted-italic">{t("common.none")}</span>
                      ) : (
                        <div className="chip-list">
                          {userGroups.slice(0, MAX_GROUP_CHIPS).map((g) => (
                            <span key={g} className="chip">
                              {g}
                            </span>
                          ))}
                          {userGroups.length > MAX_GROUP_CHIPS && (
                            <span className="chip chip-muted">+{userGroups.length - MAX_GROUP_CHIPS}</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td>
                      <StatusBadge user={u} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && <CreatePersonModal onClose={() => setShowCreate(false)} onCreated={reload} />}
    </div>
  );
}
