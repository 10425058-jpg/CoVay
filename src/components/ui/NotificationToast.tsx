import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, Sparkles, X } from 'lucide-react';
import './ui.css';

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  tone?: 'info' | 'success' | 'warning' | 'error';
}

export interface NotificationToastProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function NotificationToast({ toasts, onDismiss }: NotificationToastProps) {
  return (
    <div className="xx-toast-stack" aria-live="polite" aria-atomic="false">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const tone = toast.tone ?? 'info';
          const icon =
            tone === 'success' ? (
              <CheckCircle2 size={18} color="#64dab8" />
            ) : tone === 'warning' ? (
              <AlertTriangle size={18} color="#faeaad" />
            ) : tone === 'error' ? (
              <AlertTriangle size={18} color="#f07d87" />
            ) : (
              <Sparkles size={18} color="#89bfff" />
            );

          return (
            <motion.div
              key={toast.id}
              className={`xx-toast xx-toast--${tone}`}
              initial={{ opacity: 0, x: 28, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={{ duration: 0.22 }}
            >
              <span style={{ marginTop: 2, flexShrink: 0 }} aria-hidden="true">
                {icon ?? <Info size={18} />}
              </span>
              <div className="xx-toast-content">
                <div className="xx-toast-title">{toast.title}</div>
                <div className="xx-toast-msg">{toast.message}</div>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => onDismiss(toast.id)}
                style={{ color: 'var(--color-mist-muted)', padding: 2 }}
              >
                <X size={15} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
