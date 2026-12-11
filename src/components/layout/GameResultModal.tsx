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
      title="Imperial Match Verdict"
      footer={
        <>
          <SecondaryButton onClick={onReturnMenu}>Main Menu</SecondaryButton>
          <SecondaryButton
            tone="jade"
            icon={<Save size={15} />}
            disabled={savedToReplays}
            onClick={onSaveReplay}
          >
            {savedToReplays ? 'Saved to Archive' : 'Save Replay'}
          </SecondaryButton>
          <PrimaryButton icon={<RotateCcw size={15} />} onClick={onPlayAgain}>
            Play Again
          </PrimaryButton>
        </>
      }
    >
      <div className="xx-verdict-stack">
        <div className="xx-verdict-hero">
          <Crown size={28} color="#e6cc8a" />
          <h3 className="font-display xx-verdict-title">{winnerLabel}</h3>
          <p className="xx-verdict-subtitle">{resultSubtitle}</p>
        </div>

        <div className="xx-verdict-grid">
          <div className="xx-stat-card">
            <GoldBadge tone="gold">Black · {blackName}</GoldBadge>
            <div className="xx-stat-val tabular-nums" style={{ marginTop: 10 }}>
              {score.blackTotal.toFixed(1)}
            </div>
            <div className="xx-stat-label tabular-nums">
              Territory: {score.blackTerritory}
              {score.ruleSet === 'chinese'
                ? ` · Stones: ${score.blackStones}`
                : ` · Captures: ${score.blackCaptures + score.whiteDeadRemoved}`}
            </div>
          </div>

          <div className="xx-stat-card">
            <GoldBadge tone="celestial">White · {whiteName}</GoldBadge>
            <div className="xx-stat-val tabular-nums" style={{ marginTop: 10 }}>
              {score.whiteTotal.toFixed(1)}
            </div>
            <div className="xx-stat-label tabular-nums">
              Territory: {score.whiteTerritory}
              {score.ruleSet === 'chinese'
                ? ` · Stones: ${score.whiteStones}`
                : ` · Captures: ${score.whiteCaptures + score.blackDeadRemoved}`}{' '}
              · Komi: +{score.komi}
            </div>
          </div>
        </div>

        <div className="xx-verdict-footer-meta tabular-nums">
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
