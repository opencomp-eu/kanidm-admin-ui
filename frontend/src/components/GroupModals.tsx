import { useEffect, useState } from "react";
import Modal from "./Modal";
import PickerList, { personOptions } from "./PickerList";
import { ErrorBanner, LoadingState, Banner } from "./States";
import { useToast } from "./Toast";
import { addGroupMember, createGroup, listUsers, runForEach, updateGroup } from "../api";
import type { KanidmEntry } from "../types";
import { attrVal, entryName, isValidName, NAME_PATTERN, suggestName } from "../types";
import { useLoader } from "../hooks";
import { plural, useI18n } from "../i18n";

export function CreateGroupModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (name: string) => void;
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const [label, setLabel] = useState("");
  const [name, setName] = useState("");
  const [nameEdited, setNameEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [members, setMembers] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [partialFailure, setPartialFailure] = useState<string[]>([]);
  const users = useLoader(listUsers, []);

  useEffect(() => {
    if (!nameEdited) setName(suggestName(label, "-"));
  }, [label, nameEdited]);

  const nameValid = isValidName(name);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      await createGroup({ name, description: description.trim() || undefined });
    } catch (err) {
      setError(err);
      setCreating(false);
      return;
    }
    const { failed } = await runForEach(members, (m) => addGroupMember(name, m));
    setCreating(false);
    if (failed.length > 0) {
      setPartialFailure(failed);
      return;
    }
    addToast(
      members.length ? plural("createGroup.createdWith", members.length) : t("createGroup.created"),
    );
    finish();
  };

  const finish = () => {
    onCreated(name);
    onClose();
  };

  if (partialFailure.length > 0) {
    return (
      <Modal title={t("createGroup.created")} onClose={finish}>
        <Banner tone="warning">
          {t("createGroup.partialFailure", { names: partialFailure.join(", ") })}
        </Banner>
        <div className="modal-actions">
          <button className="btn btn-primary" onClick={finish}>
            {t("createGroup.goToGroup")}
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title={t("createGroup.title")}
      description={t("createGroup.description")}
      onClose={onClose}
      size="lg"
    >
      {error !== null && <ErrorBanner error={error} />}
      <form onSubmit={handleSubmit}>
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="group-label">{t("createGroup.purpose")}</label>
            <input
              id="group-label"
              type="text"
              placeholder={t("createGroup.purposePlaceholder")}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="group-name">{t("createGroup.name")}</label>
            <input
              id="group-name"
              type="text"
              required
              pattern={NAME_PATTERN}
              placeholder={t("createGroup.namePlaceholder")}
              value={name}
              onChange={(e) => {
                setName(e.target.value.toLowerCase());
                setNameEdited(true);
              }}
            />
            <p className={`field-hint${name && !nameValid ? " field-error" : ""}`}>
              {name && !nameValid
                ? t("common.nameRule")
                : t("createGroup.nameHint")}
            </p>
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="group-description">
            {t("createGroup.descriptionLabel")} <span className="optional">{t("common.optional")}</span>
          </label>
          <input
            id="group-description"
            type="text"
            placeholder={t("createGroup.descriptionPlaceholder")}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label>
            {t("createGroup.addPeople")} <span className="optional">{t("common.optional")}</span>
          </label>
          {users.loading ? (
            <LoadingState />
          ) : (
            <PickerList
              options={personOptions(users.data ?? [])}
              selected={members}
              onChange={setMembers}
              searchPlaceholder={t("common.searchPeople")}
              emptyMessage={t("createGroup.nobodyToAdd")}
              maxHeight={200}
            />
          )}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button type="submit" className="btn btn-primary" disabled={creating || !nameValid}>
            {creating ? t("common.creating") : t("createGroup.submit")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function EditGroupModal({
  group,
  onClose,
  onSaved,
}: {
  group: KanidmEntry;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const [description, setDescription] = useState(attrVal(group, "description"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateGroup(entryName(group), { description: description.trim() || undefined });
      addToast(t("editGroup.updated"));
      onSaved();
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={t("editGroup.title")} onClose={onClose}>
      {error !== null && <ErrorBanner error={error} />}
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>{t("createGroup.name")}</label>
          <input type="text" value={entryName(group)} disabled />
        </div>
        <div className="form-group">
          <label htmlFor="edit-group-description">{t("createGroup.descriptionLabel")}</label>
          <input
            id="edit-group-description"
            type="text"
            placeholder={t("createGroup.descriptionPlaceholder")}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? t("common.saving") : t("common.saveChanges")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
