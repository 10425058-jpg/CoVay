import { ArrowLeft, Check, Lock, Sparkles } from 'lucide-react';
import {
  GoldBadge,
  OrnatePanel,
  PrimaryButton,
  SecondaryButton,
} from '@/components/ui';
import { useAppStore, type BoardThemeId, type StoneThemeId } from '@/store/useAppStore';
import './screens.css';

const BOARD_THEMES: Array<{
  id: BoardThemeId;
  name: string;
  desc: string;
  cost: number;
  swatchBg: string;
}> = [
  {
    id: 'celestial-parchment',
    name: 'Celestial Ink Parchment',
    desc: 'Warm sunlit vellum wood with subtle ink-wash mountain horizon and imperial gold trim.',
    cost: 0,
    swatchBg: 'linear-gradient(145deg, #f5e9cf 0%, #e5cfa7 65%, #cfb182 100%)',
  },
  {
    id: 'imperial-kaya',
    name: 'Imperial Golden Kaya',
    desc: 'Rich traditional honey-amber Kaya timber prized by grandmasters of the palace.',
    cost: 0,
    swatchBg: 'linear-gradient(145deg, #e7c079 0%, #c89348 65%, #9f6d2c 100%)',
  },
  {
    id: 'jade-sanctuary',
    name: 'Ancient Jade Sanctuary',
    desc: 'Luminous pale-celadon spirit jade etched with golden grid meridians.',
    cost: 450,
    swatchBg: 'linear-gradient(145deg, #d7ede5 0%, #9ac7b8 65%, #6a9d8e 100%)',
  },
];

const STONE_THEMES: Array<{
  id: StoneThemeId;
  name: string;
  desc: string;
  cost: number;
  blackBg: string;
  whiteBg: string;
}> = [
  {
    id: 'classic-yunzi',
    name: 'Classic Yunnan Yunzi',
    desc: 'Matte slate obsidian & warm clamshell white stones with balanced spiritual sheen.',
    cost: 0,
    blackBg: 'radial-gradient(circle at 32% 28%, #545b66, #14171f 58%, #040507 100%)',
    whiteBg: 'radial-gradient(circle at 32% 28%, #ffffff, #ebe8df 60%, #c5beae 100%)',
  },
  {
    id: 'celestial-jade',
    name: 'Spirit Jade & Moonstone',
    desc: 'Deep midnight-jade black stones paired with translucent celestial moonstone white.',
    cost: 0,
    blackBg: 'radial-gradient(circle at 32% 28%, #2e7366, #0d2b28 60%, #051112 100%)',
    whiteBg: 'radial-gradient(circle at 32% 28%, #ffffff, #d9ecff 58%, #9dbce0 100%)',
  },
  {
    id: 'obsidian-pearl',
    name: 'Imperial Obsidian & Gold Pearl',
    desc: 'Gilded starlight obsidian contrasted against luminous golden-cream river pearls.',
    cost: 500,
    blackBg: 'radial-gradient(circle at 32% 28%, #6c5938, #1b1718 55%, #070609 100%)',
    whiteBg: 'radial-gradient(circle at 32% 28%, #fffef5, #f5e6c3 62%, #cfa969 100%)',
  },
];

export function CollectionScreen() {
  const profile = useAppStore((s) => s.profile);
  const setScreen = useAppStore((s) => s.setScreen);
  const unlockBoardTheme = useAppStore((s) => s.unlockBoardTheme);
  const equipBoardTheme = useAppStore((s) => s.equipBoardTheme);
  const unlockStoneTheme = useAppStore((s) => s.unlockStoneTheme);
  const equipStoneTheme = useAppStore((s) => s.equipStoneTheme);

  return (
    <div className="xx-app-shell">
      <div className="xx-subscreen">
        <div className="xx-subscreen-header">
          <SecondaryButton icon={<ArrowLeft size={16} />} onClick={() => setScreen('menu')}>
            Return to Pavilion
          </SecondaryButton>
          <h1 className="xx-subscreen-title">Sacred Artifact Collection</h1>
          <GoldBadge tone="gold" icon={<Sparkles size={13} />}>
            {profile.spiritStones.toLocaleString()} Spirit Stones
          </GoldBadge>
        </div>

        <OrnatePanel title="Sacred Go Boards">
          <div className="xx-collection-grid">
            {BOARD_THEMES.map((item) => {
              const unlocked = profile.unlockedBoards.includes(item.id);
              const equipped = profile.equippedBoard === item.id;
              return (
                <div key={item.id} className="xx-collection-card">
                  <div className="xx-collection-swatch" style={{ background: item.swatchBg }}>
                    <div
                      style={{
                        width: '72%',
                        height: '62%',
                        border: '1px solid rgba(55, 36, 18, 0.45)',
                        backgroundImage:
                          'linear-gradient(to right, rgba(55,36,18,0.32) 1px, transparent 1px), linear-gradient(to bottom, rgba(55,36,18,0.32) 1px, transparent 1px)',
                        backgroundSize: '18px 18px',
                      }}
                    />
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <strong className="font-display" style={{ color: 'var(--color-gold-bright)' }}>
                        {item.name}
                      </strong>
                      {equipped && <GoldBadge tone="jade">Equipped</GoldBadge>}
                    </div>
                    <p style={{ fontSize: '0.78rem', color: 'var(--color-mist-muted)', marginTop: 4 }}>
                      {item.desc}
                    </p>
                  </div>
                  {unlocked ? (
                    <SecondaryButton
                      size="sm"
                      fullWidth
                      disabled={equipped}
                      icon={equipped ? <Check size={15} /> : undefined}
                      onClick={() => equipBoardTheme(item.id)}
                    >
                      {equipped ? 'Equipped' : 'Equip Board'}
                    </SecondaryButton>
                  ) : (
                    <PrimaryButton
                      size="sm"
                      fullWidth
                      icon={<Lock size={14} />}
                      onClick={() => unlockBoardTheme(item.id, item.cost)}
                    >
                      Unlock · {item.cost} Stones
                    </PrimaryButton>
                  )}
                </div>
              );
            })}
          </div>
        </OrnatePanel>

        <OrnatePanel title="Spiritual Go Stone Sets">
          <div className="xx-collection-grid">
            {STONE_THEMES.map((item) => {
              const unlocked = profile.unlockedStones.includes(item.id);
              const equipped = profile.equippedStones === item.id;
              return (
                <div key={item.id} className="xx-collection-card">
                  <div
                    className="xx-collection-swatch"
                    style={{ background: 'linear-gradient(135deg, #1b2d52, #0d162c)' }}
                  >
                    <span
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: '50%',
                        background: item.blackBg,
                        boxShadow: '0 6px 14px rgba(0,0,0,0.7)',
                      }}
                    />
                    <span
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: '50%',
                        background: item.whiteBg,
                        boxShadow: '0 6px 14px rgba(0,0,0,0.55)',
                      }}
                    />
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <strong className="font-display" style={{ color: 'var(--color-gold-bright)' }}>
                        {item.name}
                      </strong>
                      {equipped && <GoldBadge tone="jade">Equipped</GoldBadge>}
                    </div>
                    <p style={{ fontSize: '0.78rem', color: 'var(--color-mist-muted)', marginTop: 4 }}>
                      {item.desc}
                    </p>
                  </div>
                  {unlocked ? (
                    <SecondaryButton
                      size="sm"
                      fullWidth
                      disabled={equipped}
                      icon={equipped ? <Check size={15} /> : undefined}
                      onClick={() => equipStoneTheme(item.id)}
                    >
                      {equipped ? 'Equipped' : 'Equip Stones'}
                    </SecondaryButton>
                  ) : (
                    <PrimaryButton
                      size="sm"
                      fullWidth
                      icon={<Lock size={14} />}
                      onClick={() => unlockStoneTheme(item.id, item.cost)}
                    >
                      Unlock · {item.cost} Stones
                    </PrimaryButton>
                  )}
                </div>
              );
            })}
          </div>
        </OrnatePanel>
      </div>
    </div>
  );
}
