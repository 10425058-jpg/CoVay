import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './ui.css';

export interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'gold' | 'jade' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  icon?: ReactNode;
}

export function PrimaryButton({
  children,
  variant = 'gold',
  size = 'md',
  fullWidth = false,
  icon,
  className = '',
  type = 'button',
  ...rest
}: PrimaryButtonProps) {
  const variantClass =
    variant === 'jade' ? 'xx-btn-jade' : variant === 'danger' ? 'xx-btn-danger' : '';
  const sizeClass = size === 'sm' ? 'xx-btn-sm' : size === 'lg' ? 'xx-btn-lg' : '';
  const widthClass = fullWidth ? 'xx-btn-full' : '';

  return (
    <button
      type={type}
      className={`xx-btn-primary ${variantClass} ${sizeClass} ${widthClass} ${className}`.trim()}
      {...rest}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
