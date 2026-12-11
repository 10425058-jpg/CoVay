import { Volume2, VolumeX, Music, Sparkles, Compass, Eye } from 'lucide-react';
import { Modal, PrimaryButton, SecondaryButton } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import type { BoardSize, RuleSet } from '@/engine/types';

export function SettingsModal() {
  const isOpen = useAppStore((s) => s.isSettingsOpen);
  const setOpen = useAppStore((s) => s.setSettingsOpen);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => setOpen(false)}
      title="Celestial Sanctuary Settings"
      footer={
        <PrimaryButton onClick={() => setOpen(false)}>Save & Close</PrimaryButton>
      }
    >
      <div className="xx-settings-list">
        {/* Audio Section */}
        <section className="xx-settings-section">
          <h4 className="xx-settings-heading">Audio & Atmosphere</h4>

          <div className="xx-setting-row">
            <div className="xx-setting-info">
              <span className="xx-setting-label">
                {settings.sfxEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                Sound Effects
              </span>
              <span className="xx-setting-desc">Stone placement clacks, capture chimes & UI clicks</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.sfxEnabled}
              className={`xx-toggle ${settings.sfxEnabled ? 'xx-toggle--on' : ''}`}
              onClick={() => updateSettings({ sfxEnabled: !settings.sfxEnabled })}
            >
              <span className="xx-toggle-knob" />
            </button>
          </div>

          {settings.sfxEnabled && (
            <div className="xx-setting-row">
              <label htmlFor="sfx-vol" className="xx-setting-desc">
                SFX Volume ({Math.round(settings.sfxVolume * 100)}%)
              </label>
              <input
                id="sfx-vol"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
                className="xx-range"
              />
            </div>
          )}

          <div className="xx-setting-row">
            <div className="xx-setting-info">
              <span className="xx-setting-label">
                <Music size={16} />
                Ambient Guzheng Melody
              </span>
              <span className="xx-setting-desc">Soft pentatonic tones generated via Web Audio</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.musicEnabled}
              className={`xx-toggle ${settings.musicEnabled ? 'xx-toggle--on' : ''}`}
              onClick={() => updateSettings({ musicEnabled: !settings.musicEnabled })}
            >
              <span className="xx-toggle-knob" />
            </button>
          </div>

          {settings.musicEnabled && (
            <div className="xx-setting-row">
              <label htmlFor="music-vol" className="xx-setting-desc">
                Music Volume ({Math.round(settings.musicVolume * 100)}%)
              </label>
              <input
                id="music-vol"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) })}
                className="xx-range"
              />
            </div>
          )}
        </section>

        {/* Visuals & Motion */}
        <section className="xx-settings-section">
          <h4 className="xx-settings-heading">Visuals & Motion</h4>

          <div className="xx-setting-row">
            <div className="xx-setting-info">
              <span className="xx-setting-label">
                <Sparkles size={16} />
                Reduced Motion
              </span>
              <span className="xx-setting-desc">Disable petals, floating Qi particles & parallax</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.reducedMotion}
              className={`xx-toggle ${settings.reducedMotion ? 'xx-toggle--on' : ''}`}
              onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
            >
              <span className="xx-toggle-knob" />
            </button>
          </div>

          <div className="xx-setting-row">
            <div className="xx-setting-info">
              <span className="xx-setting-label">
                <Compass size={16} />
                Background Parallax
              </span>
              <span className="xx-setting-desc">Subtle camera depth on desktop pointer movement</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.parallaxEnabled}
              disabled={settings.reducedMotion}
              className={`xx-toggle ${
                settings.parallaxEnabled && !settings.reducedMotion ? 'xx-toggle--on' : ''
              }`}
              onClick={() => updateSettings({ parallaxEnabled: !settings.parallaxEnabled })}
            >
              <span className="xx-toggle-knob" />
            </button>
          </div>

          <div className="xx-setting-row">
            <div className="xx-setting-info">
              <span className="xx-setting-label">
                <Eye size={16} />
                Board Coordinates
              </span>
              <span className="xx-setting-desc">Display A–T & 1–19 indices along the board rim</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showCoordinates}
              className={`xx-toggle ${settings.showCoordinates ? 'xx-toggle--on' : ''}`}
              onClick={() => updateSettings({ showCoordinates: !settings.showCoordinates })}
            >
              <span className="xx-toggle-knob" />
            </button>
          </div>

          <div className="xx-setting-row">
            <div className="xx-setting-info">
              <span className="xx-setting-label">Show Move Numbers</span>
              <span className="xx-setting-desc">Overlay sequence numbers on placed stones</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showMoveNumbers}
              className={`xx-toggle ${settings.showMoveNumbers ? 'xx-toggle--on' : ''}`}
              onClick={() => updateSettings({ showMoveNumbers: !settings.showMoveNumbers })}
            >
              <span className="xx-toggle-knob" />
            </button>
          </div>

          <div className="xx-setting-row">
            <div className="xx-setting-info">
              <span className="xx-setting-label">Two-Tap Touch Placement</span>
              <span className="xx-setting-desc">Preview stone on first tap, confirm on second tap (ideal for 19×19 mobile)</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.confirmTouchPlacement}
              className={`xx-toggle ${settings.confirmTouchPlacement ? 'xx-toggle--on' : ''}`}
              onClick={() => updateSettings({ confirmTouchPlacement: !settings.confirmTouchPlacement })}
            >
              <span className="xx-toggle-knob" />
            </button>
          </div>
        </section>

        {/* Default Match Rules */}
        <section className="xx-settings-section">
          <h4 className="xx-settings-heading">Default Match Rules</h4>
          <div className="xx-setting-row">
            <span className="xx-setting-label">Board Size</span>
            <div className="xx-chip-group">
              {([9, 13, 19] as BoardSize[]).map((sz) => (
                <SecondaryButton
                  key={sz}
                  size="sm"
                  className={settings.defaultBoardSize === sz ? 'xx-chip-active' : ''}
                  onClick={() => updateSettings({ defaultBoardSize: sz })}
                >
                  {sz}×{sz}
                </SecondaryButton>
              ))}
            </div>
          </div>

          <div className="xx-setting-row">
            <span className="xx-setting-label">Scoring Rule Set</span>
            <div className="xx-chip-group">
              {(['chinese', 'japanese'] as RuleSet[]).map((rs) => (
                <SecondaryButton
                  key={rs}
                  size="sm"
                  className={settings.defaultRuleSet === rs ? 'xx-chip-active' : ''}
                  onClick={() =>
                    updateSettings({
                      defaultRuleSet: rs,
                      defaultKomi: rs === 'chinese' ? 7.5 : 6.5,
                    })
                  }
                >
                  {rs === 'chinese' ? 'Chinese (Area)' : 'Japanese (Territory)'}
                </SecondaryButton>
              ))}
            </div>
          </div>
        </section>
      </div>
    </Modal>
  );
}
