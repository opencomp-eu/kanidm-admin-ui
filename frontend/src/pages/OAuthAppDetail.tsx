import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  deleteOAuth2App,
  getOAuth2App,
  grantAppAccess,
  listGroups,
  revokeAppAccess,
  runForEach,
} from "../api";
import {
  appAccessGroups,
  appDisplayName,
  appUrl,
  attrVal,
  entryName,
  groupMemberNames,
  isSystemEntry,
} from "../types";
import { useAction, useLoader, usePageTitle } from "../hooks";
import Avatar from "../components/Avatar";
import Card from "../components/Card";
import ConfirmDialog from "../components/ConfirmDialog";
import Icon from "../components/Icon";
import PageHeader from "../components/PageHeader";
import PickerModal from "../components/PickerModal";
import { groupOptions } from "../components/PickerList";
import { Banner, ErrorBanner, LoadingState } from "../components/States";
import { useToast } from "../components/Toast";
import { plural, t, useI18n } from "../i18n";

type Dialog = { kind: "grant" } | { kind: "revoke"; group: string } | { kind: "delete" };

export default function OAuthAppDetail() {
  const { id = "" } = useParams<{ id: string }>();
  useI18n();
  const navigate = useNavigate();
  const { run } = useAction();
  const { addToast } = useToast();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { data, error, reload } = useLoader(() => Promise.all([getOAuth2App(id), listGroups()]), [id]);
  const close = () => setDialog(null);
  usePageTitle(data ? appDisplayName(data[0]) : t("app.pageTitle"));

  if (error) {
    return (
      <div>
        <PageHeader title={t("app.pageTitle")} back={{ to: "/oauth2", label: t("app.allApps") }} />
        <ErrorBanner error={error} onRetry={reload} />
      </div>
    );
  }
  if (!data) return <LoadingState />;

  const [app, groups] = data;
  const name = entryName(app);
  const displayName = appDisplayName(app);
  const url = appUrl(app);
  const access = appAccessGroups(app);
  const groupByName = new Map(groups.map((g) => [entryName(g), g]));
  const peopleWithAccess = new Set(access.flatMap((g) => {
    const entry = groupByName.get(g);
    return entry ? groupMemberNames(entry) : [];
  }));
  const grantable = groups.filter((g) => !isSystemEntry(g) && !access.includes(entryName(g)));

  const handleGrant = async (selected: string[]) => {
    const { succeeded, failed } = await runForEach(selected, (g) => grantAppAccess(name, g));
    reload();
    if (succeeded.length > 0) addToast(t("app.granted", { groups: succeeded.join(", "), app: displayName }));
    if (failed.length > 0) addToast(t("app.grantFailed", { groups: failed.join(", ") }), "error");
  };

  return (
    <div>
      <PageHeader
        back={{ to: "/oauth2", label: t("app.allApps") }}
        leading={<Avatar name={displayName} size="xl" />}
        title={displayName}
        description={url || name}
        actions={
          <>
            {url && (
              <a className="btn btn-secondary" href={url} target="_blank" rel="noopener noreferrer">
                <Icon name="external" size={16} />
                {t("app.open")}
              </a>
            )}
            <button className="btn btn-primary" onClick={() => setDialog({ kind: "grant" })}>
              <Icon name="plus" size={16} />
              {t("app.giveAccess")}
            </button>
          </>
        }
      />

      {access.length === 0 && (
        <Banner tone="warning">
          {t("app.nobodyWarning", { app: displayName })}
        </Banner>
      )}

      <div className="detail-columns">
        <div className="detail-main">
          <Card
            title={t("app.whoCanSignIn")}
            description={
              access.length
                ? t("app.whoCanSignInSummary", {
                    people: plural("common.people", peopleWithAccess.size),
                    groups: plural("common.groups", access.length),
                  })
                : t("app.whoCanSignInDescription")
            }
          >
            {access.length === 0 ? (
              <div className="inline-empty">
                {t("app.noGroups")}{" "}
                <button className="link-btn" onClick={() => setDialog({ kind: "grant" })}>
                  {t("app.giveAccess")}
                </button>
              </div>
            ) : (
              <ul className="row-list">
                {access.map((g) => {
                  const entry = groupByName.get(g);
                  const count = entry ? groupMemberNames(entry).length : 0;
                  return (
                    <li key={g}>
                      <span className="option-icon">
                        <Icon name="groups" size={16} />
                      </span>
                      <div className="row-list-text">
                        <Link to={`/groups/${encodeURIComponent(g)}`}>{g}</Link>
                        <span className="muted small">
                          {(entry && attrVal(entry, "description")) ||
                            plural("common.members", count)}
                        </span>
                      </div>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => setDialog({ kind: "revoke", group: g })}
                      >
                        {t("app.removeAccess")}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="detail-side">
          <Card
            title={t("app.connectionDetails")}
            description={t("app.connectionDetailsDescription")}
          >
            <dl className="detail-list">
              <dt>{t("app.clientId")}</dt>
              <dd className="mono">{name}</dd>
              {url && (
                <>
                  <dt>{t("app.address")}</dt>
                  <dd className="small">{url}</dd>
                </>
              )}
            </dl>
            <p className="muted small" style={{ marginTop: 12 }}>
              {t("app.secretHint")}
            </p>
          </Card>

          <Card title={t("app.disconnectTitle")} tone="danger">
            <div className="danger-row">
              <p className="muted small">{t("app.disconnectHint")}</p>
              <button className="btn btn-danger btn-sm" onClick={() => setDialog({ kind: "delete" })}>
                {t("app.disconnect")}
              </button>
            </div>
          </Card>
        </div>
      </div>

      {dialog?.kind === "grant" && (
        <PickerModal
          title={t("app.grantTitle", { app: displayName })}
          description={t("app.grantDescription")}
          options={groupOptions(grantable)}
          searchPlaceholder={t("common.searchGroups")}
          emptyMessage={t("app.everyGroupHasAccess")}
          confirmLabel={(n) => plural("app.grantConfirm", n)}
          onConfirm={handleGrant}
          onClose={close}
        />
      )}
      {dialog?.kind === "revoke" && (
        <ConfirmDialog
          open
          title={t("app.revokeTitle", { group: dialog.group })}
          message={<p>{t("app.revokeMessage", { group: dialog.group, app: displayName })}</p>}
          confirmLabel={t("app.removeAccess")}
          onConfirm={async () => {
            const ok = await run(
              () => revokeAppAccess(name, dialog.group),
              t("app.revoked", { group: dialog.group, app: displayName }),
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
          title={t("app.disconnectConfirmTitle", { app: displayName })}
          message={<p>{t("app.disconnectMessage", { app: displayName })}</p>}
          confirmLabel={t("app.disconnectTitle")}
          onConfirm={async () => {
            const ok = await run(() => deleteOAuth2App(name), t("app.disconnected", { app: displayName }));
            if (ok) navigate("/oauth2");
          }}
          onCancel={close}
        />
      )}
    </div>
  );
}
