import { Crown, RotateCcw, Save, ScrollText } from 'lucide-react';
import { GoldBadge, Modal, PrimaryButton, SecondaryButton } from '@/components/ui';
import type { GameState, ScoreResult } from '@/engine/types';

export interface GameResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: GameState;
  score: ScoreResult;
  blackName: string;
  whiteName: string;
  savedToReplays: boolean;
  onSaveReplay: () => void;
  onPlayAgain: () => void;
  onReturnMenu: () => void;
}

export function GameResultModal({
  isOpen,
  onClose,
  gameState,
  score,
  blackName,
  whiteName,
  savedToReplays,
  onSaveReplay,
  onPlayAgain,
  onReturnMenu,
}: GameResultModalProps) {
  const winnerColor = gameState.winner ?? score.winner;
  const winnerLabel =
    winnerColor === 'black'
      ? `${blackName} (Black) Wins`
      : winnerColor === 'white'
      ? `${whiteName} (White) Wins`
      : 'Harmonious Draw';

  const resultSubtitle =
    gameState.endReason === 'resignation'
      ? `${gameState.resignedBy === 'black' ? blackName : whiteName} resigned on move ${
          gameState.moveHistory.length
        }`
      : `${
          score.ruleSet === 'chinese' ? 'Chinese Area Scoring' : 'Japanese Territory Scoring'
        } · Margin ${score.margin.toFixed(1)} pts`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Celestial Match Verdict"
      footer={
        <>
          <SecondaryButton onClick={onReturnMenu}>Main Menu</SecondaryButton>
          <SecondaryButton
            icon={<Save size={15} />}
            disabled={savedToReplays}
            onClick={onSaveReplay}
          >
            {savedToReplays ? 'Saved to Replays' : 'Save Replay'}
          </SecondaryButton>
          <PrimaryButton icon={<RotateCcw size={15} />} onClick={onPlayAgain}>
            Play Again
          </PrimaryButton>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
        <div
          style={{
            textAlign: 'center',
            padding: '1rem',
            borderRadius: 'var(--radius-lg)',
            background: 'linear-gradient(145deg, rgba(230,194,104,0.16), rgba(16,27,52,0.85))',
            border: '1px solid rgba(230,194,104,0.45)',
          }}
        >
          <Crown size={30} color="#faeaad" style={{ marginBottom: 6 }} />
          <h3 className="font-display" style={{ fontSize: '1.45rem', color: 'var(--color-gold-bright)' }}>
            {winnerLabel}
          </h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--color-mist-silver)', marginTop: 4 }}>
            {resultSubtitle}
          </p>
        </div>

        <div className="xx-stats-grid">
          <div className="xx-stat-card">
            <GoldBadge tone="gold">Black · {blackName}</GoldBadge>
            <div className="xx-stat-val" style={{ marginTop: 8 }}>
              {score.blackTotal.toFixed(1)}
            </div>
            <div className="xx-stat-label">
              Territory: {score.blackTerritory}
              {score.ruleSet === 'chinese'
                ? ` · Stones: ${score.blackStones}`
                : ` · Captures: ${score.blackCaptures + score.whiteDeadRemoved}`}
            </div>
          </div>

          <div className="xx-stat-card">
            <GoldBadge tone="celestial">White · {whiteName}</GoldBadge>
            <div className="xx-stat-val" style={{ marginTop: 8 }}>
              {score.whiteTotal.toFixed(1)}
            </div>
            <div className="xx-stat-label">
              Territory: {score.whiteTerritory}
              {score.ruleSet === 'chinese'
                ? ` · Stones: ${score.whiteStones}`
                : ` · Captures: ${score.whiteCaptures + score.blackDeadRemoved}`}{' '}
              · Komi: +{score.komi}
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.8rem',
            color: 'var(--color-mist-muted)',
            padding: '0.5rem 0.75rem',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(7,13,28,0.65)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ScrollText size={14} />
            Total Moves: {gameState.moveHistory.length}
          </span>
          <span>Board: {gameState.config.size}×{gameState.config.size}</span>
          <span>Neutral Dame: {score.territory.neutral.length}</span>
        </div>
      </div>
    </Modal>
  );
}
