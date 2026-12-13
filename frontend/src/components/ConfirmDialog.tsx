import { useState } from "react";
import type { ReactNode } from "react";
import Modal from "./Modal";
import { useI18n } from "../i18n";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  tone = "danger",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  tone?: "danger" | "primary";
  onConfirm: () => Promise<unknown> | void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  if (!open) return null;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={title} onClose={onCancel}>
      <div className="modal-message">{message}</div>
      <div className="modal-actions">
        <button className="btn btn-secondary" onClick={onCancel} disabled={busy}>
          {t("common.cancel")}
        </button>
        <button
          className={`btn btn-${tone}`}
          onClick={handleConfirm}
          disabled={busy}
        >
          {busy ? t("common.working") : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
