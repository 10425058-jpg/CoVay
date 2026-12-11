import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './ui.css';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode;
  label: string;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
  showBadge?: boolean;
}

export function IconButton({
  icon,
  label,
  size = 'md',
  active = false,
  showBadge = false,
  className = '',
  type = 'button',
  ...rest
}: IconButtonProps) {
  const sizeClass = size === 'sm' ? 'xx-icon-btn--sm' : size === 'lg' ? 'xx-icon-btn--lg' : '';
  const activeClass = active ? 'xx-icon-btn--active' : '';

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`xx-icon-btn ${sizeClass} ${activeClass} ${className}`.trim()}
      {...rest}
    >
      {icon}
      {showBadge && <span className="xx-icon-btn-dot" aria-hidden="true" />}
    </button>
  );
}
