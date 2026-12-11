import { ArrowLeft, Crown, Medal, Trophy } from 'lucide-react';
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
        <header className="xx-subscreen-header">
          <SecondaryButton size="sm" icon={<ArrowLeft size={15} />} onClick={() => setScreen('menu')}>
            Return to Pavilion
          </SecondaryButton>
          <div className="xx-subscreen-heading">
            <span className="xx-subscreen-kicker">Pavilion Honor Tablet</span>
            <h1 className="xx-subscreen-title">Immortal Sect Rankings</h1>
          </div>
          <GoldBadge tone="celestial" icon={<Trophy size={13} />}>
            Local Cultivation Hall
          </GoldBadge>
        </header>

        <OrnatePanel
          title="Heavenly Weiqi Scroll"
          variant="elevated"
          headerRight={
            <GoldBadge tone="gold">
              <span className="tabular-nums">Your Rating: {playerRating}</span>
            </GoldBadge>
          }
        >
          <p className="xx-leaderboard-caption">
            Local realm standings comparing your offline cultivation progress against the
            Pavilion&apos;s reference elders.
          </p>

          <div className="xx-leaderboard-table">
            {entries.map((entry, idx) => {
              const rankTier =
                idx === 0
                  ? 'xx-rank-num--first'
                  : idx === 1
                  ? 'xx-rank-num--second'
                  : idx === 2
                  ? 'xx-rank-num--third'
                  : '';

              return (
                <div
                  key={entry.id}
                  className={`xx-leaderboard-row ${entry.isPlayer ? 'xx-leaderboard-row--me' : ''}`}
                >
                  <div className={`font-display xx-rank-num tabular-nums ${rankTier}`}>
                    {idx === 0 ? (
                      <Crown size={15} />
                    ) : idx === 1 || idx === 2 ? (
                      <Medal size={14} />
                    ) : null}
                    <span>#{idx + 1}</span>
                  </div>

                  <div className="xx-leaderboard-player">
                    <PlayerAvatar
                      name={entry.name}
                      emblem={entry.emblem}
                      size="sm"
                      active={entry.isPlayer}
                      accent={entry.isPlayer ? 'gold' : idx === 0 ? 'gold' : 'celestial'}
                    />
                    <div className="xx-leaderboard-player-meta">
                      <div
                        className={`font-display xx-leaderboard-name ${
                          entry.isPlayer ? 'xx-leaderboard-name--me' : ''
                        }`}
                      >
                        {entry.name} {entry.isPlayer ? '(You)' : ''}
                      </div>
                      <div className="xx-leaderboard-rank">{entry.rank}</div>
                    </div>
                  </div>

                  <span className="xx-leaderboard-wins xx-leaderboard-hide-sm tabular-nums">
                    {entry.wins} Wins
                  </span>

                  <GoldBadge tone={entry.isPlayer ? 'gold' : 'jade'}>
                    <span className="tabular-nums">{entry.rating} Qi</span>
                  </GoldBadge>
                </div>
              );
            })}
          </div>
        </OrnatePanel>
      </div>
    </div>
  );
}
