import './ui.css';

export interface PlayerAvatarProps {
  name: string;
  emblem?: string;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
  accent?: 'gold' | 'jade' | 'celestial' | 'lavender';
}

const ACCENT_GRADIENTS: Record<NonNullable<PlayerAvatarProps['accent']>, string> = {
  gold: 'radial-gradient(circle at 35% 30%, #4b3822 0%, #1d172c 68%, #0a0e1f 100%)',
  jade: 'radial-gradient(circle at 35% 30%, #1e594c 0%, #102a38 68%, #07131f 100%)',
  celestial: 'radial-gradient(circle at 35% 30%, #2a4d84 0%, #121f42 68%, #070d1e 100%)',
  lavender: 'radial-gradient(circle at 35% 30%, #4c3a7a 0%, #1c183c 68%, #0a0b1d 100%)',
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
