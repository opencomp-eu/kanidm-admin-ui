import Icon from "../components/Icon";
import { usePageTitle } from "../hooks";
import { useI18n } from "../i18n";

export default function SignedOut() {
  const { t } = useI18n();
  usePageTitle(t("signedOut.pageTitle"));
  return (
    <div className="fullscreen-center">
      <div className="signed-out-card">
        <span className="brand-mark brand-mark-lg">
          <Icon name="shield" size={26} />
        </span>
        <h1>{t("signedOut.title")}</h1>
        <p>{t("signedOut.body")}</p>
        <a className="btn btn-primary" href="/api/auth/login">
          {t("signedOut.signIn")}
        </a>
      </div>
    </div>
  );
}
