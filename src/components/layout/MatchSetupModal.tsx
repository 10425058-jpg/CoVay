import { useEffect, useState } from 'react';
import { Swords } from 'lucide-react';
import { Modal, PrimaryButton, SecondaryButton } from '@/components/ui';
import { AI_DIFFICULTY_PROFILES } from '@/engine/ai';
import type { AIDifficulty, BoardSize, RuleSet, StoneColor } from '@/engine/types';
import { useAppStore } from '@/store/useAppStore';
import { useGameStore } from '@/store/useGameStore';

const DIFFICULTY_LIST: AIDifficulty[] = [
  'beginner',
  'easy',
  'intermediate',
  'advanced',
  'expert',
];

export function MatchSetupModal() {
  const isOpen = useAppStore((s) => s.isMatchSetupOpen);
  const mode = useAppStore((s) => s.pendingSetupMode);
  const close = useAppStore((s) => s.closeMatchSetup);
  const settings = useAppStore((s) => s.settings);
  const profile = useAppStore((s) => s.profile);
  const startMatch = useGameStore((s) => s.startMatch);

  const [size, setSize] = useState<BoardSize>(settings.defaultBoardSize);
  const [ruleSet, setRuleSet] = useState<RuleSet>(settings.defaultRuleSet);
  const [komi, setKomi] = useState<number>(settings.defaultKomi);
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('intermediate');
  const [playerColor, setPlayerColor] = useState<StoneColor>('black');
  const [blackName, setBlackName] = useState(profile.nickname);
  const [whiteName, setWhiteName] = useState('Jade Challenger');

  useEffect(() => {
    if (isOpen) {
      setSize(settings.defaultBoardSize);
      setRuleSet(settings.defaultRuleSet);
      setKomi(settings.defaultKomi);
      setBlackName(profile.nickname);
    }
  }, [isOpen, settings.defaultBoardSize, settings.defaultRuleSet, settings.defaultKomi, profile.nickname]);

  const title =
    mode === 'ai'
      ? 'Challenge AI Spirit Master'
      : mode === 'local'
      ? 'Local Two-Player Match'
      : 'Practice Sanctuary Setup';

  const handleStart = () => {
    close();
    startMatch({
      mode,
      size,
      ruleSet,
      komi,
      aiDifficulty,
      playerColor,
      blackName: blackName.trim() || profile.nickname,
      whiteName: whiteName.trim() || 'Jade Challenger',
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      title={title}
      footer={
        <>
          <SecondaryButton onClick={close}>Cancel</SecondaryButton>
          <PrimaryButton icon={<Swords size={16} />} onClick={handleStart}>
            Enter Match
          </PrimaryButton>
        </>
      }
    >
      <div className="xx-settings-list">
        {/* Board Size */}
        <section className="xx-settings-section">
          <h4 className="xx-settings-heading">Board Dimensions</h4>
          <div className="xx-chip-group">
            {([9, 13, 19] as BoardSize[]).map((sz) => (
              <SecondaryButton
                key={sz}
                size="sm"
                className={size === sz ? 'xx-chip-active' : ''}
                onClick={() => setSize(sz)}
              >
                {sz}×{sz} {sz === 19 ? '(Standard)' : sz === 13 ? '(Medium)' : '(Quick)'}
              </SecondaryButton>
            ))}
          </div>
        </section>

        {/* AI Difficulty & Stone Color */}
        {mode === 'ai' && (
          <>
            <section className="xx-settings-section">
              <h4 className="xx-settings-heading">AI Cultivation Difficulty</h4>
              <div className="xx-chip-group">
                {DIFFICULTY_LIST.map((diff) => {
                  const meta = AI_DIFFICULTY_PROFILES[diff];
                  return (
                    <SecondaryButton
                      key={diff}
                      size="sm"
                      className={aiDifficulty === diff ? 'xx-chip-active' : ''}
                      onClick={() => setAiDifficulty(diff)}
                    >
                      {meta.label}
                    </SecondaryButton>
                  );
                })}
              </div>
              <p className="xx-setting-desc" style={{ marginTop: 4 }}>
                <strong style={{ color: 'var(--color-gold-bright)' }}>
                  {AI_DIFFICULTY_PROFILES[aiDifficulty].cultivationTitle}:
                </strong>{' '}
                {AI_DIFFICULTY_PROFILES[aiDifficulty].description}
              </p>
            </section>

            <section className="xx-settings-section">
              <h4 className="xx-settings-heading">Play As</h4>
              <div className="xx-chip-group">
                <SecondaryButton
                  size="sm"
                  className={playerColor === 'black' ? 'xx-chip-active' : ''}
                  onClick={() => setPlayerColor('black')}
                >
                  Black (Moves First)
                </SecondaryButton>
                <SecondaryButton
                  size="sm"
                  className={playerColor === 'white' ? 'xx-chip-active' : ''}
                  onClick={() => setPlayerColor('white')}
                >
                  White (+{komi} Komi)
                </SecondaryButton>
              </div>
            </section>
          </>
        )}

        {/* Local 2P Player Names */}
        {mode === 'local' && (
          <section className="xx-settings-section">
            <h4 className="xx-settings-heading">Cultivators</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label className="xx-setting-desc" htmlFor="p1-name">
                  Black Player
                </label>
                <input
                  id="p1-name"
                  className="xx-input"
                  value={blackName}
                  maxLength={22}
                  onChange={(e) => setBlackName(e.target.value)}
                />
              </div>
              <div>
                <label className="xx-setting-desc" htmlFor="p2-name">
                  White Player
                </label>
                <input
                  id="p2-name"
                  className="xx-input"
                  value={whiteName}
                  maxLength={22}
                  onChange={(e) => setWhiteName(e.target.value)}
                />
              </div>
            </div>
          </section>
        )}

        {/* Rule Set & Komi */}
        <section className="xx-settings-section">
          <h4 className="xx-settings-heading">Rules &amp; Komi</h4>
          <div className="xx-setting-row">
            <span className="xx-setting-label">Scoring Method</span>
            <div className="xx-chip-group">
              <SecondaryButton
                size="sm"
                className={ruleSet === 'chinese' ? 'xx-chip-active' : ''}
                onClick={() => {
                  setRuleSet('chinese');
                  setKomi(7.5);
                }}
              >
                Chinese (Area)
              </SecondaryButton>
              <SecondaryButton
                size="sm"
                className={ruleSet === 'japanese' ? 'xx-chip-active' : ''}
                onClick={() => {
                  setRuleSet('japanese');
                  setKomi(6.5);
                }}
              >
                Japanese (Territory)
              </SecondaryButton>
            </div>
          </div>

          <div className="xx-setting-row">
            <span className="xx-setting-label">Komi (White Compensation)</span>
            <div className="xx-chip-group">
              {[0.5, 5.5, 6.5, 7.5].map((k) => (
                <SecondaryButton
                  key={k}
                  size="sm"
                  className={komi === k ? 'xx-chip-active' : ''}
                  onClick={() => setKomi(k)}
                >
                  {k}
                </SecondaryButton>
              ))}
            </div>
          </div>
        </section>
      </div>
    </Modal>
  );
}
