import './ui.css';

export interface PlayerAvatarProps {
  name: string;
  emblem?: string;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
  accent?: 'gold' | 'jade' | 'celestial' | 'lavender';
}

const ACCENT_GRADIENTS: Record<NonNullable<PlayerAvatarProps['accent']>, string> = {
  gold: 'radial-gradient(circle at 34% 28%, #473923 0%, #1d2233 66%, #0d1320 100%)',
  jade: 'radial-gradient(circle at 34% 28%, #2e544b 0%, #162934 66%, #0b1620 100%)',
  celestial: 'radial-gradient(circle at 34% 28%, #284268 0%, #16233a 66%, #0b1322 100%)',
  lavender: 'radial-gradient(circle at 34% 28%, #3c3762 0%, #1b2038 66%, #0c1120 100%)',
};

export function PlayerAvatar({
  name,
  emblem,
  size = 'md',
  active = false,
  accent = 'celestial',
}: PlayerAvatarProps) {
  const displayGlyph = emblem || name.trim().slice(0, 2).toUpperCase() || '仙';
  const sizeClass = `xx-avatar--${size}`;

  return (
    <div
      className={`xx-avatar ${sizeClass} ${active ? 'xx-avatar--active' : ''}`.trim()}
      style={{ background: ACCENT_GRADIENTS[accent] }}
      aria-label={`${name} avatar`}
    >
      {active && <span className="xx-avatar-ring" aria-hidden="true" />}
      <span className="xx-avatar-glyph">{displayGlyph}</span>
    </div>
  );
}
