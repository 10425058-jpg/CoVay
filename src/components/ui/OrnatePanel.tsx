import type { HTMLAttributes, ReactNode } from 'react';
import './ui.css';

export interface OrnatePanelProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  title?: string;
  headerRight?: ReactNode;
  elevated?: boolean;
  variant?: 'primary' | 'secondary' | 'elevated' | 'parchment';
  padded?: boolean;
  showCorners?: boolean;
}

function CornerOrnament({ position }: { position: 'tl' | 'tr' | 'bl' | 'br' }) {
  return (
    <svg
      className={`xx-panel-corner-svg xx-panel-corner-svg--${position}`}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 17V6C2 3.8 3.8 2 6 2H17"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
      />
      <path
        d="M6 12V7.5C6 6.7 6.7 6 7.5 6H12"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.7"
      />
      <rect x="4.5" y="4.5" width="2.2" height="2.2" fill="currentColor" opacity="0.85" />
    </svg>
  );
}

export function OrnatePanel({
  children,
  title,
  headerRight,
  elevated = false,
  variant,
  padded = true,
  showCorners = true,
  className = '',
  ...rest
}: OrnatePanelProps) {
  const resolvedVariant = variant ?? (elevated ? 'elevated' : 'primary');
  const variantClass =
    resolvedVariant === 'elevated'
      ? 'xx-panel--elevated'
      : resolvedVariant === 'secondary'
      ? 'xx-panel--secondary'
      : resolvedVariant === 'parchment'
      ? 'xx-panel--parchment'
      : '';

  return (
    <div
      className={`xx-panel ${variantClass} ${className}`.trim()}
      {...rest}
    >
      {showCorners && (
        <>
          <CornerOrnament position="tl" />
          <CornerOrnament position="tr" />
          <CornerOrnament position="bl" />
          <CornerOrnament position="br" />
        </>
      )}
      {(title || headerRight) && (
        <div className="xx-panel-header">
          {title && <h3 className="xx-panel-title">{title}</h3>}
          {headerRight && <div>{headerRight}</div>}
        </div>
      )}
      <div className={padded ? 'xx-panel-body' : undefined}>{children}</div>
    </div>
  );
}
