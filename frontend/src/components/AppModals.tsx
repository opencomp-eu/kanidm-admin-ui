import { useEffect, useState } from "react";
import Modal from "./Modal";
import PickerList, { groupOptions } from "./PickerList";
import { ErrorBanner, LoadingState, Banner } from "./States";
import { useToast } from "./Toast";
import { createOAuth2App, grantAppAccess, listGroups, runForEach } from "../api";
import { isSystemEntry, isValidName, NAME_PATTERN, suggestName } from "../types";
import { useLoader } from "../hooks";
import { useI18n } from "../i18n";

export function CreateAppModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (name: string) => void;
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const [displayName, setDisplayName] = useState("");
  const [name, setName] = useState("");
  const [nameEdited, setNameEdited] = useState(false);
  const [origin, setOrigin] = useState("");
  const [accessGroups, setAccessGroups] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [partialFailure, setPartialFailure] = useState<{ name: string; groups: string[] } | null>(null);
  const groups = useLoader(listGroups, []);

  useEffect(() => {
    if (!nameEdited) setName(suggestName(displayName, "-"));
  }, [displayName, nameEdited]);

  const nameValid = isValidName(name);
  const originValid = /^https?:\/\/[^\s/]+/.test(origin.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      await createOAuth2App({ name, displayname: displayName.trim(), origin: origin.trim() });
    } catch (err) {
      setError(err);
      setCreating(false);
      return;
    }
    const { failed } = await runForEach(accessGroups, (g) => grantAppAccess(name, g));
    setCreating(false);
    if (failed.length > 0) {
      setPartialFailure({ name, groups: failed });
      return;
    }
    addToast(t("createApp.connected", { name: displayName.trim() }));
    onCreated(name);
  };

  if (partialFailure) {
    return (
      <Modal title={t("createApp.connectedTitle")} onClose={() => onCreated(partialFailure.name)}>
        <Banner tone="warning">
          {t("createApp.partialFailure", { groups: partialFailure.groups.join(", ") })}
        </Banner>
        <div className="modal-actions">
          <button className="btn btn-primary" onClick={() => onCreated(partialFailure.name)}>
            {t("createApp.goToApp")}
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title={t("createApp.title")}
      description={t("createApp.description")}
      onClose={onClose}
      size="lg"
    >
      {error !== null && <ErrorBanner error={error} />}
      <form onSubmit={handleSubmit}>
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="app-display">{t("createApp.name")}</label>
            <input
              id="app-display"
              type="text"
              required
              placeholder={t("createApp.namePlaceholder")}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <p className="field-hint">{t("createApp.nameHint")}</p>
          </div>
          <div className="form-group">
            <label htmlFor="app-id">{t("createApp.clientId")}</label>
            <input
              id="app-id"
              type="text"
              required
              pattern={NAME_PATTERN}
              value={name}
              onChange={(e) => {
                setName(e.target.value.toLowerCase());
                setNameEdited(true);
              }}
            />
            <p className={`field-hint${name && !nameValid ? " field-error" : ""}`}>
              {name && !nameValid
                ? t("common.nameRule")
                : t("createApp.clientIdHint")}
            </p>
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="app-origin">{t("createApp.address")}</label>
          <input
            id="app-origin"
            type="url"
            required
            placeholder={t("createApp.addressPlaceholder")}
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
          />
          <p className="field-hint">{t("createApp.addressHint")}</p>
        </div>
        <div className="form-group">
          <label>
            {t("createApp.whoCanSignIn")} <span className="optional">{t("common.recommended")}</span>
          </label>
          <p className="field-hint" style={{ marginTop: 0, marginBottom: 8 }}>
            {t("createApp.whoCanSignInHint")}
          </p>
          {groups.loading ? (
            <LoadingState />
          ) : (
            <PickerList
              options={groupOptions((groups.data ?? []).filter((g) => !isSystemEntry(g)))}
              selected={accessGroups}
              onChange={setAccessGroups}
              searchPlaceholder={t("common.searchGroups")}
              emptyMessage={t("createApp.noGroups")}
              maxHeight={180}
            />
          )}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={creating || !nameValid || !originValid || !displayName.trim()}
          >
            {creating ? t("createApp.connecting") : t("createApp.submit")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
