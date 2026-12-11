import { PlayerAvatar } from './PlayerAvatar';
import './ui.css';

export interface PlayerInfoProps {
  name: string;
  rank: string;
  emblem?: string;
  stoneColor: 'black' | 'white';
  captures: number;
  isActive?: boolean;
  reverse?: boolean;
  subtitle?: string;
  accent?: 'gold' | 'jade' | 'celestial' | 'lavender';
}

export function PlayerInfo({
  name,
  rank,
  emblem,
  stoneColor,
  captures,
  isActive = false,
  reverse = false,
  subtitle,
  accent = 'celestial',
}: PlayerInfoProps) {
  return (
    <div
      className={`xx-player-info ${reverse ? 'xx-player-info--reverse' : ''} ${
        isActive ? 'xx-player-info--active' : ''
      }`.trim()}
    >
      <PlayerAvatar name={name} emblem={emblem} size="md" active={isActive} accent={accent} />
      <div className="xx-player-meta">
        <div className="xx-player-name-row">
          <span className="xx-player-name" title={name}>
            {name}
          </span>
          {isActive && <span className="xx-turn-pill">Turn</span>}
        </div>
        <span className="xx-player-rank">{subtitle ? `${rank} · ${subtitle}` : rank}</span>
        <div className="xx-player-stats">
          <span className="xx-player-stone-chip">
            <span
              className={`xx-stone-pip ${
                stoneColor === 'black' ? 'xx-stone-pip--black' : 'xx-stone-pip--white'
              }`}
              aria-hidden="true"
            />
            <span>{stoneColor === 'black' ? 'Obsidian' : 'White Jade'}</span>
          </span>
          <span className="tabular-nums">
            Captures: <strong style={{ color: 'var(--color-ivory)' }}>{captures}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
