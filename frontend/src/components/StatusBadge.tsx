import type { KanidmEntry } from "../types";
import { accountStatus, formatDate } from "../types";
import { useI18n } from "../i18n";

export default function StatusBadge({ user }: { user: KanidmEntry }) {
  const { t } = useI18n();
  const status = accountStatus(user);
  switch (status.kind) {
    case "suspended":
      return <span className="badge badge-danger">{t("status.suspended")}</span>;
    case "not_started":
      return (
        <span className="badge badge-warning" title={t("status.startsOnHint")}>
          {t("status.startsOn", { date: formatDate(status.startsAt) })}
        </span>
      );
    case "active":
      return status.endsAt ? (
        <span className="badge badge-warning" title={t("status.activeUntilHint")}>
          {t("status.activeUntil", { date: formatDate(status.endsAt) })}
        </span>
      ) : (
        <span className="badge badge-success">{t("status.active")}</span>
      );
  }
}
