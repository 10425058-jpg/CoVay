import type { HTMLAttributes, ReactNode } from 'react';
import './ui.css';

export interface OrnatePanelProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  title?: string;
  headerRight?: ReactNode;
  elevated?: boolean;
  padded?: boolean;
  showCorners?: boolean;
}

export function OrnatePanel({
  children,
  title,
  headerRight,
  elevated = false,
  padded = true,
  showCorners = true,
  className = '',
  ...rest
}: OrnatePanelProps) {
  return (
    <div
      className={`xx-panel ${elevated ? 'xx-panel--elevated' : ''} ${className}`.trim()}
      {...rest}
    >
      {showCorners && (
        <>
          <span className="xx-panel-corner xx-panel-corner--tl" aria-hidden="true" />
          <span className="xx-panel-corner xx-panel-corner--tr" aria-hidden="true" />
          <span className="xx-panel-corner xx-panel-corner--bl" aria-hidden="true" />
          <span className="xx-panel-corner xx-panel-corner--br" aria-hidden="true" />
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
