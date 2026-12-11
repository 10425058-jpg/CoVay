import { motion } from 'framer-motion';
import './ui.css';

export interface LoadingScreenProps {
  title?: string;
  subtitle?: string;
}

export function LoadingScreen({
  title = 'CoVay',
  subtitle = 'Entering the Celestial Go Realm…',
}: LoadingScreenProps) {
  return (
    <motion.div
      className="xx-loading-screen"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
      role="status"
      aria-live="polite"
    >
      <div className="xx-loading-seal" aria-hidden="true">
        <div className="xx-loading-ring" />
        <div className="xx-loading-ring xx-loading-ring--inner" />
        <svg width="46" height="46" viewBox="0 0 64 64" fill="none">
          <circle cx="32" cy="32" r="24" stroke="#e6c268" strokeWidth="2" opacity="0.85" />
          <path
            d="M32 8A24 24 0 0 1 32 56A12 12 0 0 1 32 32A12 12 0 0 0 32 8Z"
            fill="#f4f7fd"
            opacity="0.92"
          />
          <path
            d="M32 56A24 24 0 0 1 32 8A12 12 0 0 1 32 32A12 12 0 0 0 32 56Z"
            fill="#0d162c"
          />
          <circle cx="32" cy="20" r="3.4" fill="#0d162c" />
          <circle cx="32" cy="44" r="3.4" fill="#f4f7fd" />
        </svg>
      </div>
      <div className="xx-loading-title">{title}</div>
      <div className="xx-loading-sub">{subtitle}</div>
    </motion.div>
  );
}
