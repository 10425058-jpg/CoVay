import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './ui.css';

export interface SecondaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'navy' | 'jade' | 'danger';
  fullWidth?: boolean;
  icon?: ReactNode;
}

export function SecondaryButton({
  children,
  size = 'md',
  tone = 'navy',
  fullWidth = false,
  icon,
  className = '',
  type = 'button',
  ...rest
}: SecondaryButtonProps) {
  const sizeClass = size === 'sm' ? 'xx-btn-sm' : size === 'lg' ? 'xx-btn-lg' : '';
  const toneClass =
    tone === 'jade' ? 'xx-btn-sec-jade' : tone === 'danger' ? 'xx-btn-sec-danger' : '';
  const widthClass = fullWidth ? 'xx-btn-full' : '';

  return (
    <button
      type={type}
      className={`xx-btn-secondary ${sizeClass} ${toneClass} ${widthClass} ${className}`.trim()}
      {...rest}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
