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
  tier: string;
  desc: string;
  cost: number;
  swatchBg: string;
  lineColor: string;
}> = [
  {
    id: 'celestial-parchment',
    name: 'Handcrafted Warm Walnut',
    tier: 'Classic',
    desc: 'Warm satin walnut timber with natural wood grain, antique-gold corner inlay, and crisp ebony lines.',
    cost: 0,
    swatchBg: 'linear-gradient(145deg, #dfbe89 0%, #cba269 58%, #b0844c 100%)',
    lineColor: 'rgba(45, 30, 16, 0.5)',
  },
  {
    id: 'imperial-kaya',
    name: 'Imperial Roasted Kaya',
    tier: 'Artisan',
    desc: 'Deep amber-walnut palace timber prized by senior elders for long meditative matches.',
    cost: 0,
    swatchBg: 'linear-gradient(145deg, #bd8f57 0%, #9f703d 58%, #805529 100%)',
    lineColor: 'rgba(33, 20, 8, 0.55)',
  },
  {
    id: 'jade-sanctuary',
    name: 'Ancient Jade Sanctuary',
    tier: 'Relic',
    desc: 'Polished celadon spirit jade slab engraved with deep jade-ink meridians and gold hoshi.',
    cost: 450,
    swatchBg: 'linear-gradient(145deg, #d2e5de 0%, #b0cfc5 58%, #8db2a6 100%)',
    lineColor: 'rgba(27, 58, 51, 0.45)',
  },
];

const STONE_THEMES: Array<{
  id: StoneThemeId;
  name: string;
  tier: string;
  desc: string;
  cost: number;
  blackBg: string;
  whiteBg: string;
}> = [
  {
    id: 'classic-yunzi',
    name: 'Obsidian & White Jade',
    tier: 'Classic',
    desc: 'Polished dark obsidian contrasted with translucent warm-ivory white jade stones.',
    cost: 0,
    blackBg: 'radial-gradient(circle at 34% 28%, #494f5c, #1a1d24 54%, #090a0e 100%)',
    whiteBg: 'radial-gradient(circle at 34% 26%, #fffef9, #efe8d6 60%, #c9beaa 100%)',
  },
  {
    id: 'celestial-jade',
    name: 'Deep Spirit Jade & Celadon',
    tier: 'Artisan',
    desc: 'Midnight spirit-jade black stones paired with cool luminous celadon white jade.',
    cost: 0,
    blackBg: 'radial-gradient(circle at 34% 28%, #35665d, #142c2a 56%, #081314 100%)',
    whiteBg: 'radial-gradient(circle at 34% 26%, #fdfefe, #e3eee9 58%, #b3c9c1 100%)',
  },
  {
    id: 'obsidian-pearl',
    name: 'Imperial Obsidian & Ivory Pearl',
    tier: 'Relic',
    desc: 'Warm bronze-lit obsidian stones paired with lustrous golden-ivory river pearls.',
    cost: 500,
    blackBg: 'radial-gradient(circle at 34% 28%, #5c4e36, #1c1817 55%, #0a0809 100%)',
    whiteBg: 'radial-gradient(circle at 34% 26%, #fffef6, #f3e5c7 60%, #ccb080 100%)',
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
        <header className="xx-subscreen-header">
          <SecondaryButton size="sm" icon={<ArrowLeft size={15} />} onClick={() => setScreen('menu')}>
            Return to Pavilion
          </SecondaryButton>
          <div className="xx-subscreen-heading">
            <span className="xx-subscreen-kicker">Treasure Archive</span>
            <h1 className="xx-subscreen-title">Sacred Artifact Collection</h1>
          </div>
          <GoldBadge tone="gold" icon={<Sparkles size={13} />}>
            <span className="tabular-nums">{profile.spiritStones.toLocaleString()} Spirit Stones</span>
          </GoldBadge>
        </header>

        <OrnatePanel title="Handcrafted Go Boards">
          <div className="xx-collection-grid">
            {BOARD_THEMES.map((item) => {
              const unlocked = profile.unlockedBoards.includes(item.id);
              const equipped = profile.equippedBoard === item.id;
              return (
                <article
                  key={item.id}
                  className={`xx-collection-card ${equipped ? 'xx-collection-card--equipped' : ''}`}
                >
                  <div className="xx-collection-swatch xx-collection-swatch--board" style={{ background: item.swatchBg }}>
                    <div
                      className="xx-collection-mini-grid"
                      style={{
                        borderColor: item.lineColor,
                        backgroundImage: `linear-gradient(to right, ${item.lineColor} 1px, transparent 1px), linear-gradient(to bottom, ${item.lineColor} 1px, transparent 1px)`,
                      }}
                    />
                  </div>
                  <div className="xx-collection-meta">
                    <div className="xx-collection-title-row">
                      <strong className="font-display xx-collection-name">{item.name}</strong>
                      <GoldBadge tone={equipped ? 'jade' : item.cost > 0 ? 'gold' : 'celestial'}>
                        {equipped ? 'Equipped' : item.tier}
                      </GoldBadge>
                    </div>
                    <p className="xx-collection-desc">{item.desc}</p>
                  </div>
                  {unlocked ? (
                    <SecondaryButton
                      size="sm"
                      tone={equipped ? 'jade' : 'navy'}
                      fullWidth
                      disabled={equipped}
                      icon={equipped ? <Check size={15} /> : undefined}
                      onClick={() => equipBoardTheme(item.id)}
                    >
                      {equipped ? 'Currently Equipped' : 'Equip Board'}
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
                </article>
              );
            })}
          </div>
        </OrnatePanel>

        <OrnatePanel title="Precious Go Stone Sets">
          <div className="xx-collection-grid">
            {STONE_THEMES.map((item) => {
              const unlocked = profile.unlockedStones.includes(item.id);
              const equipped = profile.equippedStones === item.id;
              return (
                <article
                  key={item.id}
                  className={`xx-collection-card ${equipped ? 'xx-collection-card--equipped' : ''}`}
                >
                  <div className="xx-collection-swatch xx-collection-swatch--stones">
                    <span className="xx-collection-stone" style={{ background: item.blackBg }} />
                    <span className="xx-collection-stone xx-collection-stone--light" style={{ background: item.whiteBg }} />
                  </div>
                  <div className="xx-collection-meta">
                    <div className="xx-collection-title-row">
                      <strong className="font-display xx-collection-name">{item.name}</strong>
                      <GoldBadge tone={equipped ? 'jade' : item.cost > 0 ? 'gold' : 'celestial'}>
                        {equipped ? 'Equipped' : item.tier}
                      </GoldBadge>
                    </div>
                    <p className="xx-collection-desc">{item.desc}</p>
                  </div>
                  {unlocked ? (
                    <SecondaryButton
                      size="sm"
                      tone={equipped ? 'jade' : 'navy'}
                      fullWidth
                      disabled={equipped}
                      icon={equipped ? <Check size={15} /> : undefined}
                      onClick={() => equipStoneTheme(item.id)}
                    >
                      {equipped ? 'Currently Equipped' : 'Equip Stones'}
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
                </article>
              );
            })}
          </div>
        </OrnatePanel>
      </div>
    </div>
  );
}
