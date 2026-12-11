import { useState } from 'react';
import { ArrowLeft, Award, Flame, Save, Sparkles, Swords, Trophy } from 'lucide-react';
import {
  GoldBadge,
  OrnatePanel,
  PlayerAvatar,
  PrimaryButton,
  SecondaryButton,
} from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import './screens.css';

const EMBLEM_CHOICES = ['仙', '道', '雲', '龍', '月', '棋', '玉', '風'];

export function ProfileScreen() {
  const profile = useAppStore((s) => s.profile);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const pushToast = useAppStore((s) => s.pushToast);
  const setScreen = useAppStore((s) => s.setScreen);

  const [nickname, setNickname] = useState(profile.nickname);
  const [emblem, setEmblem] = useState(profile.emblem);

  const winRate =
    profile.gamesPlayed > 0
      ? Math.round((profile.wins / profile.gamesPlayed) * 100)
      : 0;
  const xpPct = Math.min(100, Math.round((profile.xp / profile.xpToNext) * 100));

  const handleSave = () => {
    const trimmed = nickname.trim() || 'Cloud Wanderer';
    updateProfile({ nickname: trimmed, emblem });
    pushToast({
      title: 'Cultivator Seal Updated',
      message: `Your name and emblem are inscribed as ${trimmed} (${emblem}).`,
      tone: 'success',
    });
  };

  return (
    <div className="xx-app-shell">
      <div className="xx-subscreen">
        <header className="xx-subscreen-header">
          <SecondaryButton size="sm" icon={<ArrowLeft size={15} />} onClick={() => setScreen('menu')}>
            Return to Pavilion
          </SecondaryButton>
          <div className="xx-subscreen-heading">
            <span className="xx-subscreen-kicker">Cultivation Record</span>
            <h1 className="xx-subscreen-title">Cultivator Profile</h1>
          </div>
          <GoldBadge tone="gold" icon={<Sparkles size={13} />}>
            <span className="tabular-nums">{profile.spiritStones.toLocaleString()} Spirit Stones</span>
          </GoldBadge>
        </header>

        {/* Identity Crest Card */}
        <OrnatePanel variant="elevated">
          <div className="xx-profile-hero">
            <PlayerAvatar name={nickname} emblem={emblem} size="lg" active accent="gold" />
            <div className="xx-profile-hero-meta">
              <div className="xx-profile-hero-title-row">
                <h2 className="font-display xx-profile-hero-name">{profile.nickname}</h2>
                <GoldBadge tone="jade">Lv.{profile.level}</GoldBadge>
              </div>
              <p className="xx-profile-hero-rank">{profile.cultivationRank}</p>
              <div className="xx-xp-block">
                <div className="xx-xp-header tabular-nums">
                  <span>Realm Enlightenment (XP)</span>
                  <span>
                    {profile.xp} / {profile.xpToNext} ({xpPct}%)
                  </span>
                </div>
                <div className="xx-xp-bar-track">
                  <div className="xx-xp-bar-fill" style={{ width: `${xpPct}%` }} />
                </div>
              </div>
            </div>
          </div>
        </OrnatePanel>

        {/* Match Statistics */}
        <div className="xx-stats-grid">
          <div className="xx-stat-card">
            <Swords size={18} className="xx-stat-icon" />
            <div className="xx-stat-val tabular-nums">{profile.gamesPlayed}</div>
            <div className="xx-stat-label">AI Matches Played</div>
          </div>
          <div className="xx-stat-card">
            <Trophy size={18} className="xx-stat-icon" />
            <div className="xx-stat-val tabular-nums">{profile.wins}</div>
            <div className="xx-stat-label">Victories</div>
          </div>
          <div className="xx-stat-card">
            <Award size={18} className="xx-stat-icon" />
            <div className="xx-stat-val tabular-nums">{winRate}%</div>
            <div className="xx-stat-label">Win Rate</div>
          </div>
          <div className="xx-stat-card">
            <Flame size={18} className="xx-stat-icon" />
            <div className="xx-stat-val tabular-nums">{profile.winStreak}</div>
            <div className="xx-stat-label">Current Streak</div>
          </div>
        </div>

        {/* Identity Inscription Panel */}
        <OrnatePanel title="Inscribe Cultivator Identity" variant="parchment">
          <div className="xx-form-stack">
            <div className="xx-form-field">
              <label htmlFor="cultivator-name" className="xx-form-label">
                Daoist Nickname
              </label>
              <input
                id="cultivator-name"
                type="text"
                maxLength={24}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="xx-input"
              />
            </div>

            <div className="xx-form-field">
              <span className="xx-form-label">Seal Emblem</span>
              <div className="xx-emblem-grid">
                {EMBLEM_CHOICES.map((glyph) => (
                  <button
                    key={glyph}
                    type="button"
                    aria-label={`Select emblem ${glyph}`}
                    aria-pressed={emblem === glyph}
                    className={`xx-emblem-tile ${emblem === glyph ? 'xx-emblem-tile--active' : ''}`}
                    onClick={() => setEmblem(glyph)}
                  >
                    {glyph}
                  </button>
                ))}
              </div>
            </div>

            <div className="xx-form-actions">
              <PrimaryButton icon={<Save size={15} />} onClick={handleSave}>
                Save Profile
              </PrimaryButton>
            </div>
          </div>
        </OrnatePanel>
      </div>
    </div>
  );
}
