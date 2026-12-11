import { ArrowLeft, Crown, Trophy } from 'lucide-react';
import { GoldBadge, OrnatePanel, PlayerAvatar, SecondaryButton } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import './screens.css';

interface ElderEntry {
  id: string;
  name: string;
  emblem: string;
  rank: string;
  rating: number;
  wins: number;
  isPlayer?: boolean;
}

const HALL_ELDERS: ElderEntry[] = [
  { id: 'e1', name: 'Sovereign Bai Yun', emblem: '雲', rank: 'Celestial Sovereign · V', rating: 2680, wins: 142 },
  { id: 'e2', name: 'Elder Qing Lian', emblem: '蓮', rank: 'Immortal Ascension · IV', rating: 2490, wins: 118 },
  { id: 'e3', name: 'Master Xuan Ming', emblem: '玄', rank: 'Void Refinement · III', rating: 2260, wins: 96 },
  { id: 'e4', name: 'Daoist Lin Feng', emblem: '風', rank: 'Soul Formation · II', rating: 2040, wins: 74 },
  { id: 'e5', name: 'Adept Mei Yue', emblem: '月', rank: 'Nascent Soul · IV', rating: 1850, wins: 52 },
  { id: 'e6', name: 'Disciple Shen He', emblem: '鶴', rank: 'Foundation · V', rating: 1480, wins: 22 },
];

export function LeaderboardScreen() {
  const profile = useAppStore((s) => s.profile);
  const setScreen = useAppStore((s) => s.setScreen);

  const playerRating = 1350 + profile.level * 28 + profile.wins * 16;

  const entries: ElderEntry[] = [
    ...HALL_ELDERS,
    {
      id: 'player-me',
      name: profile.nickname,
      emblem: profile.emblem,
      rank: profile.cultivationRank,
      rating: playerRating,
      wins: profile.wins,
      isPlayer: true,
    },
  ].sort((a, b) => b.rating - a.rating);

  return (
    <div className="xx-app-shell">
      <div className="xx-subscreen">
        <div className="xx-subscreen-header">
          <SecondaryButton icon={<ArrowLeft size={16} />} onClick={() => setScreen('menu')}>
            Return to Pavilion
          </SecondaryButton>
          <h1 className="xx-subscreen-title">Immortal Sect Rankings</h1>
          <GoldBadge tone="celestial" icon={<Trophy size={13} />}>
            Local Cultivation Hall
          </GoldBadge>
        </div>

        <OrnatePanel
          title="Heavenly Weiqi Scroll"
          headerRight={<GoldBadge tone="gold">Your Rating: {playerRating}</GoldBadge>}
        >
          <p style={{ fontSize: '0.82rem', color: 'var(--color-mist-muted)', marginBottom: '1rem' }}>
            Local realm standings comparing your cultivation progression against the Pavilion&apos;s
            reference elders. Connect a backend leaderboard service to synchronize global online rankings.
          </p>

          <div className="xx-leaderboard-table">
            {entries.map((entry, idx) => (
              <div
                key={entry.id}
                className={`xx-leaderboard-row ${entry.isPlayer ? 'xx-leaderboard-row--me' : ''}`}
              >
                <div
                  className="font-display"
                  style={{
                    fontWeight: 700,
                    color: idx === 0 ? '#faeaad' : idx < 3 ? '#e6c268' : 'var(--color-mist-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  {idx === 0 && <Crown size={15} color="#faeaad" />}
                  #{idx + 1}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                  <PlayerAvatar
                    name={entry.name}
                    emblem={entry.emblem}
                    size="sm"
                    active={entry.isPlayer}
                    accent={entry.isPlayer ? 'gold' : 'celestial'}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div
                      className="font-display"
                      style={{
                        fontWeight: 700,
                        fontSize: '0.92rem',
                        color: entry.isPlayer ? 'var(--color-gold-bright)' : 'var(--color-mist-white)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {entry.name} {entry.isPlayer ? '(You)' : ''}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-gold)' }}>{entry.rank}</div>
                  </div>
                </div>

                <span className="xx-leaderboard-hide-sm" style={{ fontSize: '0.8rem', color: 'var(--color-mist-silver)' }}>
                  {entry.wins} Wins
                </span>

                <GoldBadge tone={entry.isPlayer ? 'gold' : 'jade'}>{entry.rating} Qi</GoldBadge>
              </div>
            ))}
          </div>
        </OrnatePanel>
      </div>
    </div>
  );
}
