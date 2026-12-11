import { useState } from 'react';
import { ArrowLeft, Save, Sparkles } from 'lucide-react';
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
        <div className="xx-subscreen-header">
          <SecondaryButton icon={<ArrowLeft size={16} />} onClick={() => setScreen('menu')}>
            Return to Pavilion
          </SecondaryButton>
          <h1 className="xx-subscreen-title">Cultivator Profile</h1>
          <GoldBadge tone="gold" icon={<Sparkles size={13} />}>
            {profile.spiritStones.toLocaleString()} Spirit Stones
          </GoldBadge>
        </div>

        <OrnatePanel elevated>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'center' }}>
            <PlayerAvatar name={nickname} emblem={emblem} size="lg" active accent="gold" />
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <h2 className="font-display" style={{ fontSize: '1.5rem', color: 'var(--color-gold-bright)' }}>
                  {profile.nickname}
                </h2>
                <GoldBadge tone="jade">Lv.{profile.level}</GoldBadge>
              </div>
              <p style={{ color: 'var(--color-gold)', marginTop: 4, fontSize: '0.92rem' }}>
                {profile.cultivationRank}
              </p>
              <div style={{ marginTop: 12 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.78rem',
                    color: 'var(--color-mist-silver)',
                    marginBottom: 5,
                  }}
                >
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

        <div className="xx-stats-grid">
          <div className="xx-stat-card">
            <div className="xx-stat-val">{profile.gamesPlayed}</div>
            <div className="xx-stat-label">Matches Played</div>
          </div>
          <div className="xx-stat-card">
            <div className="xx-stat-val">{profile.wins}</div>
            <div className="xx-stat-label">Victories</div>
          </div>
          <div className="xx-stat-card">
            <div className="xx-stat-val">{winRate}%</div>
            <div className="xx-stat-label">Win Rate</div>
          </div>
          <div className="xx-stat-card">
            <div className="xx-stat-val">{profile.winStreak}</div>
            <div className="xx-stat-label">Current Streak</div>
          </div>
        </div>

        <OrnatePanel title="Inscribe Cultivator Identity">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label
                htmlFor="cultivator-name"
                style={{ display: 'block', fontSize: '0.85rem', marginBottom: 6, color: 'var(--color-gold)' }}
              >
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

            <div>
              <span
                style={{ display: 'block', fontSize: '0.85rem', marginBottom: 8, color: 'var(--color-gold)' }}
              >
                Seal Emblem
              </span>
              <div className="xx-chip-group">
                {EMBLEM_CHOICES.map((glyph) => (
                  <SecondaryButton
                    key={glyph}
                    size="sm"
                    className={emblem === glyph ? 'xx-chip-active' : ''}
                    onClick={() => setEmblem(glyph)}
                  >
                    {glyph}
                  </SecondaryButton>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <PrimaryButton icon={<Save size={16} />} onClick={handleSave}>
                Save Profile
              </PrimaryButton>
            </div>
          </div>
        </OrnatePanel>
      </div>
    </div>
  );
}
