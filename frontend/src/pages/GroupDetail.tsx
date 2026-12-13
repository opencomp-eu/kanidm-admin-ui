import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  addGroupMember,
  deleteGroup,
  getGroup,
  getGroupMembers,
  listOAuth2Apps,
  listUsers,
  removeGroupMember,
  runForEach,
} from "../api";
import type { KanidmEntry } from "../types";
import {
  appAccessGroups,
  appDisplayName,
  attrVal,
  entryName,
  isSuspended,
  isSystemEntry,
  matchesQuery,
  userDisplayName,
} from "../types";
import { useAction, useLoader, usePageTitle } from "../hooks";
import Avatar from "../components/Avatar";
import Card from "../components/Card";
import ConfirmDialog from "../components/ConfirmDialog";
import Icon from "../components/Icon";
import PageHeader from "../components/PageHeader";
import PickerModal from "../components/PickerModal";
import { personOptions } from "../components/PickerList";
import SearchInput from "../components/SearchInput";
import StatusBadge from "../components/StatusBadge";
import { Banner, ErrorBanner, LoadingState } from "../components/States";
import { useToast } from "../components/Toast";
import { EditGroupModal } from "../components/GroupModals";
import { plural, t, tRich, useI18n } from "../i18n";

const MEMBER_SEARCH_THRESHOLD = 8;

type Dialog =
  | { kind: "edit" }
  | { kind: "add-members" }
  | { kind: "remove-member"; member: KanidmEntry }
  | { kind: "delete" };

export default function GroupDetail() {
  const { id = "" } = useParams<{ id: string }>();
  useI18n();
  const navigate = useNavigate();
  const { run } = useAction();
  const { addToast } = useToast();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [memberQuery, setMemberQuery] = useState("");
  const { data, error, reload } = useLoader(
    () =>
      Promise.all([
        getGroup(id),
        getGroupMembers(id),
        listUsers(),
        listOAuth2Apps().catch(() => [] as KanidmEntry[]),
      ]),
    [id],
  );
  const close = () => setDialog(null);
  usePageTitle(data ? entryName(data[0]) : t("group.pageTitle"));

  if (error) {
    return (
      <div>
        <PageHeader title={t("group.pageTitle")} back={{ to: "/groups", label: t("group.allGroups") }} />
        <ErrorBanner error={error} onRetry={reload} />
      </div>
    );
  }
  if (!data) return <LoadingState />;

  const [group, members, users, apps] = data;
  const name = entryName(group);
  const system = isSystemEntry(group);
  const memberNames = new Set(members.map(entryName));
  const nonMembers = users.filter((u) => !memberNames.has(entryName(u)));
  const grantedApps = apps.filter((a) => appAccessGroups(a).includes(name));
  const visibleMembers = members
    .filter((m) => matchesQuery(memberQuery, userDisplayName(m), entryName(m), attrVal(m, "mail")))
    .sort((a, b) => userDisplayName(a).localeCompare(userDisplayName(b)));

  const handleAddMembers = async (selected: string[]) => {
    const { succeeded, failed } = await runForEach(selected, (m) => addGroupMember(name, m));
    reload();
    if (succeeded.length > 0) {
      addToast(plural("group.addedMembers", succeeded.length, { group: name }));
    }
    if (failed.length > 0) {
      addToast(t("group.addMembersFailed", { names: failed.join(", ") }), "error");
    }
  };

  return (
    <div>
      <PageHeader
        back={{ to: "/groups", label: t("group.allGroups") }}
        leading={
          <span className="header-icon">
            <Icon name="groups" size={24} />
          </span>
        }
        title={
          <span className="title-with-badge">
            {name}
            {system && <span className="badge badge-neutral">{t("group.builtin")}</span>}
          </span>
        }
        description={
          attrVal(group, "description") || (
            <span className="muted-italic">{t("group.noDescription")}</span>
          )
        }
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setDialog({ kind: "edit" })}>
              <Icon name="edit" size={16} />
              {t("common.edit")}
            </button>
            <button className="btn btn-primary" onClick={() => setDialog({ kind: "add-members" })}>
              <Icon name="personAdd" size={16} />
              {t("group.addPeople")}
            </button>
          </>
        }
      />

      {system && (
        <Banner tone="warning">
          {t("group.builtinWarning")}
        </Banner>
      )}

      <div className="detail-columns">
        <div className="detail-main">
          <Card
            title={t("group.membersTitle", { count: members.length })}
            actions={
              members.length > MEMBER_SEARCH_THRESHOLD ? (
                <SearchInput value={memberQuery} onChange={setMemberQuery} placeholder={t("group.searchMembers")} />
              ) : undefined
            }
          >
            {members.length === 0 ? (
              <div className="inline-empty">
                {t("group.noMembers")}{" "}
                <button className="link-btn" onClick={() => setDialog({ kind: "add-members" })}>
                  {t("group.addPeople")}
                </button>
              </div>
            ) : visibleMembers.length === 0 ? (
              <div className="inline-empty">{t("group.noMembersMatch", { query: memberQuery })}</div>
            ) : (
              <ul className="row-list">
                {visibleMembers.map((m) => {
                  const memberName = entryName(m);
                  const isPerson = Boolean(attrVal(m, "uuid"));
                  return (
                    <li key={memberName}>
                      <Avatar
                        name={userDisplayName(m)}
                        seed={memberName}
                        size="sm"
                        muted={isSuspended(m)}
                      />
                      <div className="row-list-text">
                        {isPerson ? (
                          <Link to={`/users/${encodeURIComponent(memberName)}`}>{userDisplayName(m)}</Link>
                        ) : (
                          <span>{memberName}</span>
                        )}
                        <span className="muted small">
                          {isPerson ? attrVal(m, "mail") || memberName : t("group.nonPersonMember")}
                        </span>
                      </div>
                      {isPerson && <StatusBadge user={m} />}
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => setDialog({ kind: "remove-member", member: m })}
                      >
                        {t("common.remove")}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="detail-side">
          <Card title={t("group.givesAccessTo")} description={t("group.givesAccessToDescription")}>
            {grantedApps.length === 0 ? (
              <p className="muted small">
                {tRich("group.noApps", { link: <Link to="/oauth2">{t("group.appsLink")}</Link> })}
              </p>
            ) : (
              <ul className="mini-list">
                {grantedApps.map((a) => (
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

          <Card title={t("common.details")}>
            <dl className="detail-list">
              <dt>{t("group.name")}</dt>
              <dd>{name}</dd>
              <dt>{t("group.members")}</dt>
              <dd>{members.length}</dd>
              <dt>{t("group.groupId")}</dt>
              <dd className="mono small">{attrVal(group, "uuid") || "—"}</dd>
            </dl>
          </Card>

          {!system && (
            <Card title={t("group.deleteTitle")} tone="danger">
              <div className="danger-row">
                <p className="muted small">
                  {t("group.deleteHint")}
                </p>
                <button className="btn btn-danger btn-sm" onClick={() => setDialog({ kind: "delete" })}>
                  {t("common.delete")}
                </button>
              </div>
            </Card>
          )}
        </div>
      </div>

      {dialog?.kind === "edit" && <EditGroupModal group={group} onClose={close} onSaved={reload} />}
      {dialog?.kind === "add-members" && (
        <PickerModal
          title={t("group.addPeopleTitle", { group: name })}
          description={
            grantedApps.length
              ? t("group.addPeopleDescription", { apps: grantedApps.map(appDisplayName).join(", ") })
              : undefined
          }
          options={personOptions(nonMembers)}
          searchPlaceholder={t("common.searchPeople")}
          emptyMessage={t("group.everyoneIsMember")}
          confirmLabel={(n) => plural("group.addPeopleConfirm", n)}
          onConfirm={handleAddMembers}
          onClose={close}
        />
      )}
      {dialog?.kind === "remove-member" && (
        <ConfirmDialog
          open
          title={t("group.removeMemberTitle", { name: userDisplayName(dialog.member), group: name })}
          message={<p>{t("group.removeMemberMessage")}</p>}
          confirmLabel={t("common.remove")}
          onConfirm={async () => {
            const ok = await run(
              () => removeGroupMember(name, entryName(dialog.member)),
              t("group.removedMember", { name: userDisplayName(dialog.member), group: name }),
            );
            if (ok) {
              close();
              reload();
            }
          }}
          onCancel={close}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog
          open
          title={t("group.deleteConfirmTitle", { group: name })}
          message={
            <p>
              {grantedApps.length
                ? plural("group.deleteMessageApps", members.length, {
                    apps: grantedApps.map(appDisplayName).join(", "),
                  })
                : plural("group.deleteMessage", members.length)}
            </p>
          }
          confirmLabel={t("group.deleteConfirm")}
          onConfirm={async () => {
            const ok = await run(() => deleteGroup(name), t("group.deleted", { group: name }));
            if (ok) navigate("/groups");
          }}
          onCancel={close}
        />
      )}
    </div>
  );
}
