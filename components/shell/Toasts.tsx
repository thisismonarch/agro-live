"use client";
/** Toast notifications (legacy showToast, 3973-3982). Each disappears after 3 seconds. */
import { useApp } from "@/lib/store";

export default function Toasts() {
  const toasts = useApp((s) => s.toasts);
  return (
    <div id="toastContainer" className="toast-container">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          {t.message}
        </div>
      ))}
    </div>
  );
}
