import type { ReactNode } from 'react';
import './ui.css';

export interface GoldBadgeProps {
  children: ReactNode;
  tone?: 'gold' | 'jade' | 'celestial' | 'lavender';
  icon?: ReactNode;
  className?: string;
}

export function GoldBadge({
  children,
  tone = 'gold',
  icon,
  className = '',
}: GoldBadgeProps) {
  return (
    <span className={`xx-badge xx-badge--${tone} ${className}`.trim()}>
      {icon && <span aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
