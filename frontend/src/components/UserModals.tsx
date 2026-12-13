import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Modal from "./Modal";
import PickerList, { groupOptions, personOptions } from "./PickerList";
import Icon from "./Icon";
import { LoadingState, ErrorBanner, Banner } from "./States";
import { useToast } from "./Toast";
import {
  addUserToGroup,
  createUser,
  generateResetToken,
  listGroups,
  listUsers,
  runForEach,
  updateUser,
} from "../api";
import type { KanidmEntry, ResetLink } from "../types";
import {
  attrVal,
  entryName,
  formatDateTime,
  isSystemEntry,
  isValidName,
  NAME_PATTERN,
  suggestName,
  systemGroupNameSet,
  teamGroupNames,
  userDisplayName,
} from "../types";
import { useLoader } from "../hooks";
import { plural, t, tRich, useI18n } from "../i18n";

/** Company mail domain from DEFAULT_MAIL_DOMAIN, or null when every address is typed in full. */
export const MailDomainContext = createContext<string | null>(null);

/** Same checks as the server: no spaces, a local part, and a domain that contains a dot. */
function isValidMail(mail: string): boolean {
  if (!mail) return true;
  const at = mail.indexOf("@");
  if (at <= 0) return false;
  return mail.slice(at + 1).includes(".") && !/\s/.test(mail);
}

/**
 * Work email field. With a company domain configured, only the name is typed
 * and `@domain` is shown already filled in. A full address is still possible.
 */
function MailField({
  id,
  domain,
  value,
  onChange,
  localPlaceholder,
  recommended,
  hint,
}: {
  id: string;
  domain: string | null;
  value: string;
  onChange: (mail: string) => void;
  localPlaceholder?: string;
  recommended?: boolean;
  hint?: string;
}) {
  useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [custom, setCustom] = useState(
    () => !!domain && value !== "" && !value.toLowerCase().endsWith(`@${domain}`),
  );
  const suffixed = !!domain && !custom;
  const invalid = !isValidMail(value);
  const hintId = `${id}-hint`;
  const domainId = `${id}-domain`;
  const localValue =
    domain && value.toLowerCase().endsWith(`@${domain}`)
      ? value.slice(0, value.length - domain.length - 1)
      : value;

  const focusInput = () => requestAnimationFrame(() => inputRef.current?.focus());

  const showFullAddress = () => {
    setCustom(true);
    focusInput();
  };

  const showDomain = () => {
    if (!domain) return;
    const local = value.split("@")[0]?.trim() ?? "";
    onChange(local ? `${local}@${domain}` : "");
    setCustom(false);
    focusInput();
  };

  const onLocalChange = (raw: string) => {
    if (!domain) return;
    const next = raw.trim();
    if (next.includes("@")) {
      const suffix = `@${domain}`;
      if (next.toLowerCase().endsWith(suffix) && next.length > suffix.length) {
        onChange(`${next.slice(0, next.length - suffix.length)}${suffix}`);
        return;
      }
      setCustom(true);
      onChange(next);
      focusInput();
      return;
    }
    onChange(next ? `${next}@${domain}` : "");
  };

  const visibleHint = invalid ? t("person.invalidEmail") : hint;

  return (
    <div className="form-group">
      <label htmlFor={id}>
        {t("person.workEmail")}
        {recommended && <span className="optional">{t("common.recommended")}</span>}
      </label>
      {suffixed ? (
        <div className="mail-affix">
          <input
            ref={inputRef}
            id={id}
            type="text"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder={localPlaceholder || t("person.emailPlaceholderLocal")}
            aria-describedby={visibleHint ? `${hintId} ${domainId}` : domainId}
            value={localValue}
            onChange={(e) => onLocalChange(e.target.value)}
          />
          <span className="mail-affix-domain" id={domainId}>
            @{domain}
          </span>
        </div>
      ) : (
        <input
          ref={inputRef}
          id={id}
          type="email"
          placeholder={t("person.emailPlaceholder")}
          aria-describedby={visibleHint ? hintId : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {visibleHint && (
        <p id={hintId} className={`field-hint${invalid ? " field-error" : ""}`}>
          {visibleHint}
        </p>
      )}
      {domain && (
        <button
          type="button"
          className="link-btn mail-switch"
          onClick={suffixed ? showFullAddress : showDomain}
        >
          {suffixed ? t("person.useDifferentEmail") : t("person.useDomain", { domain })}
        </button>
      )}
    </div>
  );
}

interface PersonSummary {
  username: string;
  displayName: string;
  mail: string;
}

export function personSummary(user: KanidmEntry): PersonSummary {
  return {
    username: entryName(user),
    displayName: userDisplayName(user),
    mail: attrVal(user, "mail"),
  };
}

function expiryText(link: ResetLink): string {
  if (!link.expires_at) return t("setup.expiresSoon");
  const date = new Date(link.expires_at);
  return Number.isNaN(date.getTime())
    ? t("setup.expiresSoon")
    : t("setup.expiresOn", { date: formatDateTime(date) });
}

function setupMessage(person: PersonSummary, link: ResetLink, isNewAccount: boolean): string {
  const firstName = person.displayName.split(" ")[0] || person.username;
  const intro = t(isNewAccount ? "setup.introNew" : "setup.introReset", { username: person.username });
  return [
    t("setup.greeting", { name: firstName }),
    "",
    intro,
    "",
    t("setup.openLink"),
    link.reset_url,
    "",
    t("setup.linkExpiry", { expiry: expiryText(link) }),
  ].join("\n");
}

function CopyButton({ text, label, successMessage }: { text: string; label: string; successMessage: string }) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      addToast(successMessage);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast(t("setup.copyFailed"), "error");
    }
  };

  return (
    <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
      <Icon name={copied ? "check" : "copy"} size={15} />
      {copied ? t("setup.copied") : label}
    </button>
  );
}

/** Shows a one-time sign-in setup link plus a message the admin can paste into an email or chat. */
export function SetupLinkPanel({
  person,
  link,
  isNewAccount,
}: {
  person: PersonSummary;
  link: ResetLink;
  isNewAccount: boolean;
}) {
  useI18n();
  const message = setupMessage(person, link, isNewAccount);
  const mailto = person.mail
    ? `mailto:${encodeURIComponent(person.mail)}?subject=${encodeURIComponent(
        t(isNewAccount ? "setup.subjectNew" : "setup.subjectReset"),
      )}&body=${encodeURIComponent(message)}`
    : "";

  return (
    <div className="setup-link">
      <label className="field-label">{t("setup.linkLabel")}</label>
      <div className="link-box">
        <code>{link.reset_url}</code>
        <CopyButton text={link.reset_url} label={t("setup.copyLink")} successMessage={t("setup.linkCopied")} />
      </div>
      <p className="field-hint">
        <Icon name="clock" size={14} />{" "}
        {t("setup.linkHint", { expiry: expiryText(link), name: person.displayName })}
      </p>

      <label className="field-label" htmlFor="setup-message">
        {t("setup.messageLabel")}
      </label>
      <textarea id="setup-message" className="message-box" readOnly value={message} rows={9} />
      <div className="button-row">
        <CopyButton text={message} label={t("setup.copyMessage")} successMessage={t("setup.messageCopied")} />
        {mailto && (
          <a className="btn btn-secondary btn-sm" href={mailto}>
            <Icon name="mail" size={15} />
            {t("setup.openEmail")}
          </a>
        )}
      </div>
    </div>
  );
}

/** Generates a fresh setup link for an existing person as soon as it opens. */
export function SetupLinkModal({ user, onClose }: { user: KanidmEntry; onClose: () => void }) {
  const { t } = useI18n();
  const person = personSummary(user);
  const { data: link, error } = useLoader(() => generateResetToken(person.username), [person.username]);

  return (
    <Modal
      title={t("setup.modalTitle", { name: person.displayName })}
      description={t("setup.modalDescription")}
      onClose={onClose}
      size="lg"
    >
      {error ? (
        <ErrorBanner error={error} />
      ) : !link ? (
        <LoadingState label={t("setup.creating")} />
      ) : (
        <SetupLinkPanel person={person} link={link} isNewAccount={false} />
      )}
      <div className="modal-actions">
        <button className="btn btn-primary" onClick={onClose}>
          {t("common.done")}
        </button>
      </div>
    </Modal>
  );
}

type AccessMode = "groups" | "colleague";

/** Built-in Kanidm groups (including admin rights) are never copied between people. */
export function GroupPreview({ groups }: { groups: string[] }) {
  const { t } = useI18n();
  return (
    <div className="group-preview">
      {groups.length === 0 ? (
        <span className="muted small">{t("groupPreview.none")}</span>
      ) : (
        <>
          <span className="muted small">{t("groupPreview.willAdd")}</span>
          <div className="chip-list">
            {groups.map((g) => (
              <span key={g} className="chip">
                {g}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

interface CreatedPerson {
  person: PersonSummary;
  link: ResetLink | null;
  groupsAdded: string[];
  groupsFailed: string[];
}

/** Three-step flow: who they are, what they can access, then how to hand over the account. */
export function CreatePersonModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const { t } = useI18n();
  const [step, setStep] = useState<"details" | "access">("details");
  const [displayName, setDisplayName] = useState("");
  const [mail, setMail] = useState("");
  const [username, setUsername] = useState("");
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [accessMode, setAccessMode] = useState<AccessMode>("groups");
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [colleague, setColleague] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [created, setCreated] = useState<CreatedPerson | null>(null);
  const mailDomain = useContext(MailDomainContext);
  const directory = useLoader(() => Promise.all([listGroups(), listUsers()]), []);

  useEffect(() => {
    if (!usernameEdited) setUsername(suggestName(displayName));
  }, [displayName, usernameEdited]);

  const usernameValid = isValidName(username);
  const [groups, users] = directory.data ?? [[], []];
  const orgGroups = groups.filter((g) => !isSystemEntry(g));
  const colleagueEntry = users.find((u) => entryName(u) === colleague[0]);
  const groupsToAdd =
    accessMode === "groups"
      ? selectedGroups
      : colleagueEntry
        ? teamGroupNames(colleagueEntry, systemGroupNameSet(groups))
        : [];

  const handleDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (usernameValid && displayName.trim() && isValidMail(mail)) setStep("access");
  };

  const handleCreate = async () => {
    setCreating(true);
    setError(null);
    const person = { username, displayName: displayName.trim(), mail: mail.trim() };
    try {
      await createUser({ name: username, displayname: person.displayName, mail: person.mail || undefined });
    } catch (e) {
      setError(e);
      setStep("details");
      setCreating(false);
      return;
    }

    const { succeeded: groupsAdded, failed: groupsFailed } = await runForEach(groupsToAdd, (g) =>
      addUserToGroup(username, g),
    );

    let link: ResetLink | null = null;
    try {
      link = await generateResetToken(username);
    } catch {
      link = null;
    }
    setCreated({ person, link, groupsAdded, groupsFailed });
    setCreating(false);
    onCreated();
  };

  const startOver = () => {
    setCreated(null);
    setStep("details");
    setDisplayName("");
    setMail("");
    setUsername("");
    setUsernameEdited(false);
    setSelectedGroups([]);
    setColleague([]);
  };

  if (created) {
    return (
      <Modal title={t("createPerson.createdTitle")} onClose={onClose} size="lg">
        <div className="success-hero">
          <span className="success-icon">
            <Icon name="check" size={22} />
          </span>
          <div>
            {tRich("createPerson.ready", { name: <strong>{created.person.displayName}</strong> })}
            {created.groupsAdded.length > 0 && (
              <div className="muted">
                {plural("createPerson.addedTo", created.groupsAdded.length, {
                  groups: created.groupsAdded.join(", "),
                })}
              </div>
            )}
          </div>
        </div>
        {created.groupsFailed.length > 0 && (
          <Banner tone="warning">
            {t("createPerson.groupsFailed", { groups: created.groupsFailed.join(", ") })}
          </Banner>
        )}
        <h3 className="section-title">{t("createPerson.lastStep")}</h3>
        {created.link ? (
          <SetupLinkPanel person={created.person} link={created.link} isNewAccount />
        ) : (
          <Banner tone="warning">
            {t("createPerson.linkFailed")}
          </Banner>
        )}
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={startOver}>
            <Icon name="personAdd" size={16} />
            {t("createPerson.addAnother")}
          </button>
          <Link
            className="btn btn-secondary"
            to={`/users/${encodeURIComponent(created.person.username)}`}
            onClick={onClose}
          >
            {t("createPerson.viewProfile")}
          </Link>
          <button className="btn btn-primary" onClick={onClose}>
            {t("common.done")}
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title={t("createPerson.title")}
      description={step === "details" ? t("createPerson.step1") : t("createPerson.step2")}
      onClose={onClose}
      size="lg"
    >
      {error !== null && <ErrorBanner error={error} />}
      {step === "details" ? (
        <form onSubmit={handleDetails}>
          <div className="form-group">
            <label htmlFor="person-name">{t("person.fullName")}</label>
            <input
              id="person-name"
              type="text"
              required
              placeholder={t("person.fullNamePlaceholder")}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <MailField
            id="person-mail"
            domain={mailDomain}
            value={mail}
            onChange={setMail}
            localPlaceholder={isValidName(username) ? username : undefined}
            recommended
            hint={t("person.emailHint")}
          />
          <div className="form-group">
            <label htmlFor="person-username">{t("person.username")}</label>
            <input
              id="person-username"
              type="text"
              required
              pattern={NAME_PATTERN}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value.toLowerCase());
                setUsernameEdited(true);
              }}
            />
            <p className={`field-hint${username && !usernameValid ? " field-error" : ""}`}>
              {username && !usernameValid
                ? t("common.nameRule")
                : t("person.usernameHint")}
            </p>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!usernameValid || !displayName.trim() || !isValidMail(mail)}
            >
              {t("createPerson.next")}
              <Icon name="chevronRight" size={16} />
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="segmented" role="tablist">
            <button
              role="tab"
              aria-selected={accessMode === "groups"}
              className={accessMode === "groups" ? "active" : ""}
              onClick={() => setAccessMode("groups")}
            >
              {t("createPerson.chooseGroups")}
            </button>
            <button
              role="tab"
              aria-selected={accessMode === "colleague"}
              className={accessMode === "colleague" ? "active" : ""}
              onClick={() => setAccessMode("colleague")}
            >
              {t("createPerson.sameAsColleague")}
            </button>
          </div>
          {directory.loading ? (
            <LoadingState />
          ) : accessMode === "groups" ? (
            <>
              <p className="muted small">
                {t("createPerson.groupsHint")}
              </p>
              <PickerList
                options={groupOptions(orgGroups)}
                selected={selectedGroups}
                onChange={setSelectedGroups}
                searchPlaceholder={t("common.searchGroups")}
                emptyMessage={t("createPerson.noGroups")}
                maxHeight={260}
              />
            </>
          ) : (
            <>
              <p className="muted small">
                {displayName.trim()
                  ? t("createPerson.colleagueHint", { name: displayName.trim().split(" ")[0] ?? "" })
                  : t("createPerson.colleagueHintNoName")}
              </p>
              <PickerList
                options={personOptions(users)}
                selected={colleague}
                onChange={setColleague}
                multiple={false}
                searchPlaceholder={t("common.searchPeople")}
                emptyMessage={t("createPerson.nobodyToCopy")}
                maxHeight={220}
              />
              {colleagueEntry && <GroupPreview groups={groupsToAdd} />}
            </>
          )}
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={() => setStep("details")} disabled={creating}>
              {t("common.back")}
            </button>
            <button className="btn btn-primary" onClick={handleCreate} disabled={creating}>
              {creating
                ? t("createPerson.creating")
                : groupsToAdd.length === 0
                  ? t("createPerson.createWithoutAccess")
                  : t("createPerson.create")}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

export function EditPersonModal({
  user,
  onClose,
  onSaved,
}: {
  user: KanidmEntry;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const mailDomain = useContext(MailDomainContext);
  const [displayName, setDisplayName] = useState(attrVal(user, "displayname"));
  const [mail, setMail] = useState(attrVal(user, "mail"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateUser(entryName(user), {
        displayname: displayName.trim(),
        mail: mail.trim() || undefined,
      });
      addToast(t("person.saved"));
      onSaved();
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={t("person.editTitle")} onClose={onClose}>
      {error !== null && <ErrorBanner error={error} />}
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="edit-name">{t("person.fullName")}</label>
          <input
            id="edit-name"
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>
        <MailField id="edit-mail" domain={mailDomain} value={mail} onChange={setMail} />
        <div className="form-group">
          <label>{t("person.username")}</label>
          <input type="text" value={entryName(user)} disabled />
          <p className="field-hint">{t("person.usernameFixed")}</p>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving || !displayName.trim() || !isValidMail(mail)}
          >
            {saving ? t("common.saving") : t("common.saveChanges")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

