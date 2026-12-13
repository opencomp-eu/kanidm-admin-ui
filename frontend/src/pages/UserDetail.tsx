import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  addUserToGroup,
  deleteUser,
  disableUser,
  enableUser,
  getSignInMethods,
  getUser,
  listGroups,
  listOAuth2Apps,
  listUsers,
  removeUserFromGroup,
  runForEach,
} from "../api";
import type { KanidmEntry } from "../types";
import {
  accountStatus,
  appAccessGroups,
  appDisplayName,
  attrVal,
  attrVals,
  directGroupNames,
  entryName,
  formatDate,
  isSystemEntry,
  isSystemGroupName,
  spnName,
  systemGroupNameSet,
  teamGroupNames,
  userDisplayName,
} from "../types";
import { useAction, useLoader, usePageTitle } from "../hooks";
import Avatar from "../components/Avatar";
import Card from "../components/Card";
import ConfirmDialog from "../components/ConfirmDialog";
import Icon from "../components/Icon";
import PageHeader from "../components/PageHeader";
import PickerModal from "../components/PickerModal";
import { groupOptions, personOptions } from "../components/PickerList";
import StatusBadge from "../components/StatusBadge";
import { Banner, ErrorBanner, LoadingState } from "../components/States";
import { useToast } from "../components/Toast";
import { EditPersonModal, GroupPreview, SetupLinkModal } from "../components/UserModals";
import { plural, t, tRich, useI18n } from "../i18n";
import type { MessageKey } from "../i18n";

type Dialog =
  | { kind: "edit" }
  | { kind: "link" }
  | { kind: "add-groups" }
  | { kind: "pick-colleague" }
  | { kind: "confirm-copy"; colleague: KanidmEntry; groups: string[] }
  | { kind: "remove-group"; group: string }
  | { kind: "suspend" }
  | { kind: "delete" };

// The backend describes sign-in methods with fixed English labels.
const SIGN_IN_METHOD_KEYS: Record<string, MessageKey> = {
  Password: "user.method.password",
  "Password with two-factor authentication": "user.method.passwordMfa",
  Passkey: "user.method.passkey",
  "Other sign-in method": "user.method.other",
};

function signInMethodLabel(method: string): string {
  const key = SIGN_IN_METHOD_KEYS[method];
  if (key) return t(key);
  const passkeys = /^(\d+) passkeys$/.exec(method);
  return passkeys ? t("user.method.passkeys", { count: passkeys[1] ?? "" }) : method;
}

function SignInCard({ username, onSendLink }: { username: string; onSendLink: () => void }) {
  useI18n();
  const { data: methods, error } = useLoader(() => getSignInMethods(username), [username]);
  return (
    <Card title={t("user.signInTitle")} description={t("user.signInDescription")}>
      {error ? (
        <p className="muted small">{t("user.signInError")}</p>
      ) : !methods ? (
        <LoadingState label={t("user.checking")} />
      ) : methods.length === 0 ? (
        <div className="callout callout-warning">
          <Icon name="alert" size={18} />
          <div>
            <strong>{t("user.notSetUp")}</strong>
            <p>{t("user.notSetUpBody")}</p>
            <button className="btn btn-secondary btn-sm" onClick={onSendLink}>
              <Icon name="key" size={15} />
              {t("user.sendSetupLink")}
            </button>
          </div>
        </div>
      ) : (
        <ul className="check-list">
          {methods.map((m, i) => (
            <li key={`${m}-${i}`}>
              <Icon name="check" size={16} />
              {signInMethodLabel(m)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function UserDetail() {
  const { id = "" } = useParams<{ id: string }>();
  useI18n();
  const navigate = useNavigate();
  const { run } = useAction();
  const { addToast } = useToast();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [colleagues, setColleagues] = useState<KanidmEntry[] | null>(null);
  const { data, error, reload } = useLoader(
    () =>
      Promise.all([
        getUser(id),
        listGroups(),
        // App access is extra context; the page still works without it.
        listOAuth2Apps().catch(() => [] as KanidmEntry[]),
      ]),
    [id],
  );
  const close = () => setDialog(null);
  usePageTitle(data ? userDisplayName(data[0]) : t("user.pageTitle"));

  if (error) {
    return (
      <div>
        <PageHeader title={t("user.pageTitle")} back={{ to: "/users", label: t("user.allPeople") }} />
        <ErrorBanner error={error} onRetry={reload} />
      </div>
    );
  }
  if (!data) return <LoadingState />;

  const [user, groups, apps] = data;
  const name = entryName(user);
  const displayName = userDisplayName(user);
  const firstName = displayName.split(" ")[0] ?? displayName;
  const status = accountStatus(user);
  const suspended = status.kind === "suspended";
  const systemNames = systemGroupNameSet(groups);
  const memberGroups = teamGroupNames(user, systemNames);
  const builtinGroups = directGroupNames(user).filter(
    (g) => systemNames.has(g) || isSystemGroupName(g),
  );
  const allMemberships = new Set(attrVals(user, "memberof").map(spnName));
  const usableApps = apps.filter((a) => appAccessGroups(a).some((g) => allMemberships.has(g)));
  const availableGroups = groups.filter(
    (g) => !isSystemEntry(g) && !memberGroups.includes(entryName(g)),
  );

  const openCopyFromColleague = async () => {
    setDialog({ kind: "pick-colleague" });
    if (!colleagues) setColleagues(await listUsers().catch(() => []));
  };

  const handleAddGroups = async (selected: string[]) => {
    const { succeeded, failed } = await runForEach(selected, (g) => addUserToGroup(name, g));
    reload();
    if (succeeded.length > 0) {
      addToast(t("user.addedToGroups", { name: firstName, groups: succeeded.join(", ") }));
    }
    if (failed.length > 0) {
      addToast(t("user.addToGroupsFailed", { name: firstName, groups: failed.join(", ") }), "error");
    }
  };

  return (
    <div>
      <PageHeader
        back={{ to: "/users", label: t("user.allPeople") }}
        leading={<Avatar name={displayName} seed={name} size="xl" muted={suspended} />}
        title={
          <span className="title-with-badge">
            {displayName}
            <StatusBadge user={user} />
          </span>
        }
        description={[name, attrVal(user, "mail")].filter(Boolean).join(" · ")}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setDialog({ kind: "edit" })}>
              <Icon name="edit" size={16} />
              {t("user.editDetails")}
            </button>
            <button className="btn btn-primary" onClick={() => setDialog({ kind: "link" })}>
              <Icon name="key" size={16} />
              {t("user.sendSignInLink")}
            </button>
          </>
        }
      />

      {suspended && (
        <div className="banner banner-danger banner-action">
          <Icon name="lock" size={18} />
          <div className="banner-body">
            <strong>
              {status.since
                ? t("user.suspendedSince", { date: formatDate(status.since) })
                : t("user.suspendedNoDate")}
            </strong>{" "}
            {t("user.cantSignIn", { name: firstName })}
          </div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() =>
              run(() => enableUser(name), t("person.restoredToast", { name: firstName })).then(reload)
            }
          >
            <Icon name="unlock" size={15} />
            {t("user.restoreAccess")}
          </button>
        </div>
      )}
      {status.kind === "not_started" && (
        <Banner tone="warning" icon="clock">
          {t("user.notStarted", { date: formatDate(status.startsAt) })}
        </Banner>
      )}

      <div className="detail-columns">
        <div className="detail-main">
          <Card
            title={t("user.groupsTitle")}
            description={t("user.groupsDescription")}
            actions={
              <>
                <button className="btn btn-ghost btn-sm" onClick={openCopyFromColleague}>
                  <Icon name="copy" size={15} />
                  {t("user.copyFromColleague")}
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setDialog({ kind: "add-groups" })}>
                  <Icon name="plus" size={15} />
                  {t("user.addToGroups")}
                </button>
              </>
            }
          >
            {memberGroups.length === 0 ? (
              <div className="inline-empty">
                {t("user.noGroups", { name: firstName })}
              </div>
            ) : (
              <ul className="row-list">
                {memberGroups.map((g) => {
                  const entry = groups.find((x) => entryName(x) === g);
                  return (
                    <li key={g}>
                      <span className="option-icon">
                        <Icon name="groups" size={16} />
                      </span>
                      <div className="row-list-text">
                        <Link to={`/groups/${encodeURIComponent(g)}`}>{g}</Link>
                        {entry && attrVal(entry, "description") && (
                          <span className="muted small">{attrVal(entry, "description")}</span>
                        )}
                      </div>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => setDialog({ kind: "remove-group", group: g })}
                      >
                        {t("common.remove")}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {builtinGroups.length > 0 && (
              <details className="builtin-groups">
                <summary>{plural("user.builtinGroups", builtinGroups.length)}</summary>
                <p className="muted small">
                  {t("user.builtinGroupsHint")}
                </p>
                <div className="chip-list">
                  {builtinGroups.map((g) => (
                    <Link key={g} to={`/groups/${encodeURIComponent(g)}`} className="chip chip-muted">
                      {g}
                    </Link>
                  ))}
                </div>
              </details>
            )}
          </Card>

          <Card title={t("user.appsTitle")} description={t("user.appsDescription")}>
            {usableApps.length === 0 ? (
              <div className="inline-empty">
                {apps.length === 0
                  ? t("user.noAppsConnected")
                  : t("user.noApps", { name: firstName })}
              </div>
            ) : (
              <ul className="mini-list">
                {usableApps.map((a) => (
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

        <div className="detail-side">
          <Card
            title={t("common.details")}
            actions={
              <button className="btn btn-ghost btn-sm" onClick={() => setDialog({ kind: "edit" })}>
                {t("common.edit")}
              </button>
            }
          >
            <dl className="detail-list">
              <dt>{t("person.fullName")}</dt>
              <dd>{attrVal(user, "displayname") || "—"}</dd>
              <dt>{t("person.username")}</dt>
              <dd>{name}</dd>
              <dt>{t("person.email")}</dt>
              <dd>{attrVal(user, "mail") || <span className="muted-italic">{t("common.notSet")}</span>}</dd>
              {status.kind === "active" && status.endsAt && (
                <>
                  <dt>{t("user.accessEnds")}</dt>
                  <dd>{formatDate(status.endsAt)}</dd>
                </>
              )}
              <dt>{t("user.accountId")}</dt>
              <dd className="mono small">{attrVal(user, "uuid") || "—"}</dd>
            </dl>
          </Card>

          <SignInCard username={name} onSendLink={() => setDialog({ kind: "link" })} />

          <Card title={t("user.leavingTitle")} tone="danger">
            <div className="danger-row">
              <div>
                <strong>{suspended ? t("user.restoreAccess") : t("person.suspendAccess")}</strong>
                <p className="muted small">
                  {suspended
                    ? t("user.restoreHint")
                    : t("user.suspendHint")}
                </p>
              </div>
              {suspended ? (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    run(() => enableUser(name), t("person.restoredToast", { name: firstName })).then(reload)
                  }
                >
                  {t("user.restore")}
                </button>
              ) : (
                <button className="btn btn-danger-soft btn-sm" onClick={() => setDialog({ kind: "suspend" })}>
                  {t("user.suspend")}
                </button>
              )}
            </div>
            <div className="danger-row">
              <div>
                <strong>{t("user.deleteAccount")}</strong>
                <p className="muted small">{t("user.deleteHint")}</p>
              </div>
              <button className="btn btn-danger btn-sm" onClick={() => setDialog({ kind: "delete" })}>
                {t("common.delete")}
              </button>
            </div>
          </Card>
        </div>
      </div>

      {dialog?.kind === "edit" && <EditPersonModal user={user} onClose={close} onSaved={reload} />}
      {dialog?.kind === "link" && <SetupLinkModal user={user} onClose={close} />}
      {dialog?.kind === "add-groups" && (
        <PickerModal
          title={t("user.addToGroupsTitle", { name: firstName })}
          options={groupOptions(availableGroups)}
          searchPlaceholder={t("common.searchGroups")}
          emptyMessage={t("user.alreadyInAllGroups")}
          confirmLabel={(n) => plural("user.addToGroupsConfirm", n)}
          onConfirm={handleAddGroups}
          onClose={close}
        />
      )}
      {dialog?.kind === "pick-colleague" && (
        colleagues ? (
          <PickerModal
            title={t("user.copyGroupsTitle")}
            description={t("user.copyGroupsDescription", { name: firstName })}
            options={personOptions(colleagues.filter((u) => entryName(u) !== name))}
            multiple={false}
            searchPlaceholder={t("common.searchPeople")}
            emptyMessage={t("user.nobodyElseToCopy")}
            confirmLabel={() => t("common.continue")}
            onConfirm={([colleagueName]) => {
              const colleague = colleagues.find((u) => entryName(u) === colleagueName);
              if (colleague) {
                const groupsToAdd = teamGroupNames(colleague, systemNames).filter(
                  (g) => !memberGroups.includes(g),
                );
                setDialog({ kind: "confirm-copy", colleague, groups: groupsToAdd });
              }
              return false;
            }}
            onClose={close}
          />
        ) : (
          <LoadingState />
        )
      )}
      {dialog?.kind === "confirm-copy" && (
        <ConfirmDialog
          open
          tone="primary"
          title={t("user.copyGroupsFrom", { name: userDisplayName(dialog.colleague) })}
          message={
            dialog.groups.length === 0 ? (
              <p>
                {t("user.alreadyInColleagueGroups", {
                  name: firstName,
                  colleague: userDisplayName(dialog.colleague),
                })}
              </p>
            ) : (
              <GroupPreview groups={dialog.groups} />
            )
          }
          confirmLabel={dialog.groups.length === 0 ? t("common.ok") : t("user.addToTheseGroups")}
          onConfirm={async () => {
            if (dialog.groups.length > 0) await handleAddGroups(dialog.groups);
            close();
          }}
          onCancel={close}
        />
      )}
      {dialog?.kind === "remove-group" && (
        <ConfirmDialog
          open
          title={t("user.removeFromGroupTitle", { group: dialog.group })}
          message={<p>{t("user.removeFromGroupMessage", { name: firstName })}</p>}
          confirmLabel={t("common.remove")}
          onConfirm={async () => {
            const ok = await run(
              () => removeUserFromGroup(name, dialog.group),
              t("user.removedFromGroup", { group: dialog.group }),
            );
            if (ok) {
              close();
              reload();
            }
          }}
          onCancel={close}
        />
      )}
      {dialog?.kind === "suspend" && (
        <ConfirmDialog
          open
          title={t("person.suspendTitle", { name: displayName })}
          message={<p>{t("user.suspendMessage")}</p>}
          confirmLabel={t("person.suspendAccess")}
          onConfirm={async () => {
            const ok = await run(() => disableUser(name), t("person.suspendedToast", { name: firstName }));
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
          title={t("user.deleteTitle", { name: displayName })}
          message={
            <>
              <p>{tRich("user.deleteMessage", { username: <strong>{name}</strong> })}</p>
              {!suspended && <p className="muted">{t("user.deleteTip")}</p>}
            </>
          }
          confirmLabel={t("user.deleteAccount")}
          onConfirm={async () => {
            const ok = await run(() => deleteUser(name), t("user.deleted", { name: displayName }));
            if (ok) navigate("/users");
          }}
          onCancel={close}
        />
      )}
    </div>
  );
}
