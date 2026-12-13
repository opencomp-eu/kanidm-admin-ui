import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { getWhoami, logout } from "../api";
import type { KanidmEntry } from "../types";
import { attrVal, userDisplayName } from "../types";
import { MailDomainContext } from "./UserModals";
import ToastContainer, { ToastContext, useToasts } from "./Toast";
import Icon from "./Icon";
import type { IconName } from "./Icon";
import Avatar from "./Avatar";
import { LoadingState } from "./States";
import { LOCALES, useI18n } from "../i18n";
import type { Locale, MessageKey } from "../i18n";

const LINKS: { to: string; label: MessageKey; icon: IconName }[] = [
  { to: "/", label: "nav.home", icon: "home" },
  { to: "/users", label: "nav.people", icon: "people" },
  { to: "/groups", label: "nav.groups", icon: "groups" },
  { to: "/oauth2", label: "nav.apps", icon: "apps" },
];

function LanguagePicker() {
  const { locale, setLocale, t } = useI18n();
  return (
    <label className="language-picker" title={t("shell.language")}>
      <Icon name="globe" size={16} />
      <select
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        aria-label={t("shell.language")}
      >
        {Object.entries(LOCALES).map(([code, name]) => (
          <option key={code} value={code} lang={code}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Layout() {
  const [user, setUser] = useState<KanidmEntry | null>(null);
  const [mailDomain, setMailDomain] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { toasts, addToast, removeToast } = useToasts();
  const { t } = useI18n();

  useEffect(() => {
    getWhoami()
      .then((r) => {
        setUser(r.youare);
        setMailDomain(r.default_mail_domain || null);
      })
      .catch(() => {
        window.location.href = "/api/auth/login";
      });
  }, []);

  const handleSignOut = async () => {
    await logout();
    navigate("/signed-out");
  };

  if (!user) {
    return (
      <div className="fullscreen-center">
        <LoadingState label={t("shell.signingIn")} />
      </div>
    );
  }

  return (
    <ToastContext.Provider value={{ addToast }}>
      <MailDomainContext.Provider value={mailDomain}>
        <div className="layout">
          <aside className="sidebar">
            <div className="brand">
              <span className="brand-mark">
                <Icon name="shield" size={18} />
              </span>
              <div>
                <div className="brand-name">{t("shell.brandName")}</div>
                <div className="brand-sub">{t("shell.brandSub")}</div>
              </div>
            </div>
            <nav aria-label={t("nav.main")}>
              {LINKS.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.to === "/"}
                  className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
                >
                  <Icon name={l.icon} size={18} />
                  <span>{t(l.label)}</span>
                </NavLink>
              ))}
            </nav>
            <LanguagePicker />
            <div className="sidebar-user">
              <Avatar name={userDisplayName(user)} seed={attrVal(user, "name")} size="sm" />
              <div className="sidebar-user-text">
                <div className="sidebar-user-name">{userDisplayName(user)}</div>
                <div className="sidebar-user-sub">{t("shell.administrator")}</div>
              </div>
              <button className="icon-btn" onClick={handleSignOut} title={t("shell.signOut")} aria-label={t("shell.signOut")}>
                <Icon name="logout" size={18} />
              </button>
            </div>
          </aside>
          <main className="main" key={location.pathname}>
            <Outlet context={user} />
          </main>
        </div>
        <ToastContainer toasts={toasts} onRemove={removeToast} />
      </MailDomainContext.Provider>
    </ToastContext.Provider>
  );
}
