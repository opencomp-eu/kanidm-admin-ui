import { createContext, useCallback, useContext, useState } from "react";
import Icon from "./Icon";
import { useI18n } from "../i18n";

export interface Toast {
  id: number;
  message: string;
  type: "success" | "error";
}

export interface ToastContextValue {
  addToast: (message: string, type?: Toast["type"]) => void;
}

export const ToastContext = createContext<ToastContextValue>({
  addToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

let nextId = 0;

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((message: string, type: Toast["type"] = "success") => {
    const id = nextId++;
    setToasts((t) => [...t, { id, message, type }]);
    // Errors usually need reading and acting on, so they stay up longer.
    setTimeout(
      () => setToasts((t) => t.filter((x) => x.id !== id)),
      type === "error" ? 8000 : 3500,
    );
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  return { toasts, addToast, removeToast };
}

export default function ToastContainer({
  toasts,
  onRemove,
}: {
  toasts: Toast[];
  onRemove: (id: number) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.type}`}>
          <Icon name={toast.type === "success" ? "check" : "alert"} size={18} />
          <span>{toast.message}</span>
          <button
            className="icon-btn"
            onClick={() => onRemove(toast.id)}
            aria-label={t("common.dismiss")}
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
