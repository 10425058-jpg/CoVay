import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './ui.css';

export interface SecondaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  icon?: ReactNode;
}

export function SecondaryButton({
  children,
  size = 'md',
  fullWidth = false,
  icon,
  className = '',
  type = 'button',
  ...rest
}: SecondaryButtonProps) {
  const sizeClass = size === 'sm' ? 'xx-btn-sm' : size === 'lg' ? 'xx-btn-lg' : '';
  const widthClass = fullWidth ? 'xx-btn-full' : '';

  return (
    <button
      type={type}
      className={`xx-btn-secondary ${sizeClass} ${widthClass} ${className}`.trim()}
      {...rest}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
