import { useMemo } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Eraser,
  Eye,
  Flag,
  Map as MapIcon,
  RotateCcw,
  Settings,
  SkipForward,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import { GoBoard } from '@/components/board/GoBoard';
import { GameResultModal } from '@/components/layout/GameResultModal';
import {
  GoldBadge,
  IconButton,
  OrnatePanel,
  PlayerInfo,
  PrimaryButton,
  SecondaryButton,
  Tooltip,
} from '@/components/ui';
import { AI_DIFFICULTY_PROFILES } from '@/engine/ai';
import { calculateScore } from '@/engine/scoring';
import { useAppStore } from '@/store/useAppStore';
import { useGameStore, type PracticeTool } from '@/store/useGameStore';
import './screens.css';

export function GameScreen() {
  const profile = useAppStore((s) => s.profile);
  const settings = useAppStore((s) => s.settings);
  const setScreen = useAppStore((s) => s.setScreen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);

  const mode = useGameStore((s) => s.mode);
  const gameState = useGameStore((s) => s.gameState);
  const aiDifficulty = useGameStore((s) => s.aiDifficulty);
  const playerColor = useGameStore((s) => s.playerColor);
  const blackName = useGameStore((s) => s.blackName);
  const whiteName = useGameStore((s) => s.whiteName);
  const aiThinking = useGameStore((s) => s.aiThinking);
  const showTerritoryOverlay = useGameStore((s) => s.showTerritoryOverlay);
  const showResultModal = useGameStore((s) => s.showResultModal);
  const savedToReplays = useGameStore((s) => s.savedToReplays);
  const captureEffects = useGameStore((s) => s.captureEffects);
  const practiceTool = useGameStore((s) => s.practiceTool);
  const inspectedGroup = useGameStore((s) => s.inspectedGroup);

  const handleIntersectionClick = useGameStore((s) => s.handleIntersectionClick);
  const handlePass = useGameStore((s) => s.handlePass);
  const handleUndo = useGameStore((s) => s.handleUndo);
  const handleResign = useGameStore((s) => s.handleResign);
  const restartMatch = useGameStore((s) => s.restartMatch);
  const handleFinalizeScoring = useGameStore((s) => s.handleFinalizeScoring);
  const handleResumeFromScoring = useGameStore((s) => s.handleResumeFromScoring);
  const toggleTerritoryOverlay = useGameStore((s) => s.toggleTerritoryOverlay);
  const setShowResultModal = useGameStore((s) => s.setShowResultModal);
  const setPracticeTool = useGameStore((s) => s.setPracticeTool);
  const clearPracticeBoard = useGameStore((s) => s.clearPracticeBoard);
  const saveCurrentGameToReplays = useGameStore((s) => s.saveCurrentGameToReplays);

  const liveScore = useMemo(
    () =>
      calculateScore(
        gameState.board,
        gameState.captures,
        gameState.config,
        gameState.deadStones
      ),
    [gameState.board, gameState.captures, gameState.config, gameState.deadStones]
  );

  const moveNumberMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const mv of gameState.moveHistory) {
      if (mv.type === 'place' && mv.point) {
        map.set(`${mv.point.row},${mv.point.col}`, mv.moveNumber);
      }
    }
    return map;
  }, [gameState.moveHistory]);

  const deadStoneSet = useMemo(() => new Set(gameState.deadStones), [gameState.deadStones]);

  const boardInteractive =
    gameState.status === 'scoring' ||
    (gameState.status === 'playing' &&
      !(mode === 'ai' && (aiThinking || gameState.currentTurn !== playerColor)));

  const previewColor =
    gameState.status === 'scoring'
      ? null
      : mode === 'practice'
      ? practiceTool === 'place-black'
        ? 'black'
        : practiceTool === 'place-white'
        ? 'white'
        : practiceTool === 'play'
        ? gameState.currentTurn
        : null
      : gameState.currentTurn;

  const aiMeta = AI_DIFFICULTY_PROFILES[aiDifficulty];
  const blackEmblem =
    mode === 'ai' && playerColor === 'white' ? aiMeta.emblem : profile.emblem;
  const whiteEmblem =
    mode === 'ai' && playerColor === 'black'
      ? aiMeta.emblem
      : mode === 'local'
      ? '玉'
      : '白';

  const blackRank =
    mode === 'ai' && playerColor === 'white'
      ? `AI · ${aiMeta.label}`
      : mode === 'practice'
      ? 'Free Study'
      : profile.cultivationRank;
  const whiteRank =
    mode === 'ai' && playerColor === 'black'
      ? `AI · ${aiMeta.label}`
      : mode === 'practice'
      ? 'Free Study'
      : 'Celestial Guest';

  return (
    <div className="xx-app-shell">
      {/* Top Bar */}
      <header className="xx-menu-topbar" style={{ marginBottom: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <SecondaryButton
            size="sm"
            icon={<ArrowLeft size={15} />}
            onClick={() => setScreen('menu')}
          >
            Menu
          </SecondaryButton>
          <GoldBadge tone="gold">
            {gameState.config.size}×{gameState.config.size}
          </GoldBadge>
          <GoldBadge tone="jade">
            {gameState.config.ruleSet === 'chinese' ? 'Chinese Rules' : 'Japanese Rules'} · Komi{' '}
            {gameState.config.komi}
          </GoldBadge>
          {aiThinking && (
            <GoldBadge tone="lavender" icon={<Sparkles size={12} />}>
              AI Contemplating…
            </GoldBadge>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Tooltip content="Toggle Territory Preview">
            <IconButton
              icon={<MapIcon size={17} />}
              label="Toggle territory overlay"
              size="sm"
              active={showTerritoryOverlay || gameState.status === 'scoring'}
              onClick={toggleTerritoryOverlay}
            />
          </Tooltip>
          <Tooltip content="Sanctuary Settings">
            <IconButton
              icon={<Settings size={17} />}
              label="Settings"
              size="sm"
              onClick={() => setSettingsOpen(true)}
            />
          </Tooltip>
        </div>
      </header>

      <div className="xx-game-layout">
        {/* Left/Center Main Board Column */}
        <div className="xx-game-stage">
          {/* Player Info HUDs */}
          <div className="xx-game-players-bar">
            <PlayerInfo
              name={blackName}
              rank={blackRank}
              emblem={blackEmblem}
              stoneColor="black"
              captures={gameState.captures.black}
              isActive={gameState.status === 'playing' && gameState.currentTurn === 'black'}
              accent="gold"
            />
            <PlayerInfo
              name={whiteName}
              rank={whiteRank}
              emblem={whiteEmblem}
              stoneColor="white"
              captures={gameState.captures.white}
              isActive={gameState.status === 'playing' && gameState.currentTurn === 'white'}
              reverse
              accent="celestial"
            />
          </div>

          {/* Scoring Phase Action Banner */}
          {gameState.status === 'scoring' && (
            <OrnatePanel
              elevated
              style={{ width: '100%', maxWidth: 720 }}
              padded={false}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                  padding: '0.75rem 1rem',
                }}
              >
                <div>
                  <strong className="font-display" style={{ color: 'var(--color-gold-bright)' }}>
                    Scoring Verification Phase
                  </strong>
                  <p style={{ fontSize: '0.78rem', color: 'var(--color-mist-silver)' }}>
                    Click any dead stone group on the board to mark/unmark it, then confirm final score.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <SecondaryButton size="sm" onClick={handleResumeFromScoring}>
                    Resume Play
                  </SecondaryButton>
                  <PrimaryButton
                    size="sm"
                    variant="jade"
                    icon={<CheckCircle2 size={15} />}
                    onClick={handleFinalizeScoring}
                  >
                    Accept Score
                  </PrimaryButton>
                </div>
              </div>
            </OrnatePanel>
          )}

          {/* Sacred SVG Go Board */}
          <GoBoard
            board={gameState.board}
            size={gameState.config.size}
            currentTurn={gameState.currentTurn}
            lastMovePoint={gameState.lastMove?.point ?? null}
            koPoint={gameState.koPoint}
            interactive={boardInteractive}
            confirmTouchPlacement={settings.confirmTouchPlacement}
            showCoordinates={settings.showCoordinates}
            showMoveNumbers={settings.showMoveNumbers}
            moveNumberMap={moveNumberMap}
            territory={
              showTerritoryOverlay || gameState.status !== 'playing'
                ? liveScore.territory
                : null
            }
            deadStoneKeys={deadStoneSet}
            highlightedStones={inspectedGroup?.stones}
            highlightedLiberties={inspectedGroup?.liberties}
            captureEffects={captureEffects}
            boardTheme={profile.equippedBoard}
            stoneTheme={profile.equippedStones}
            previewColor={previewColor}
            onIntersectionClick={handleIntersectionClick}
          />

          {/* Bottom Match Action Controls */}
          <div className="xx-game-controls-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <SecondaryButton
                size="sm"
                icon={<Undo2 size={15} />}
                disabled={gameState.moveHistory.length === 0 || aiThinking}
                onClick={handleUndo}
              >
                Undo
              </SecondaryButton>
              <SecondaryButton
                size="sm"
                icon={<SkipForward size={15} />}
                disabled={gameState.status !== 'playing' || aiThinking}
                onClick={handlePass}
              >
                Pass
              </SecondaryButton>
              {mode !== 'practice' && (
                <SecondaryButton
                  size="sm"
                  icon={<Flag size={15} />}
                  disabled={gameState.status === 'finished'}
                  onClick={handleResign}
                >
                  Resign
                </SecondaryButton>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {gameState.status === 'finished' && (
                <PrimaryButton size="sm" onClick={() => setShowResultModal(true)}>
                  View Verdict
                </PrimaryButton>
              )}
              <SecondaryButton
                size="sm"
                icon={<RotateCcw size={15} />}
                onClick={restartMatch}
              >
                Restart
              </SecondaryButton>
            </div>
          </div>
        </div>

        {/* Right Sidebar: Practice Tools, Live Score Estimate & Move History */}
        <aside className="xx-game-sidebar">
          {/* Practice Mode Inspector & Setup Tools */}
          {mode === 'practice' && (
            <OrnatePanel title="Practice Tools" elevated>
              <div className="xx-practice-toolbar">
                {(
                  [
                    { id: 'play', label: 'Normal Play', icon: <Compass size={14} /> },
                    { id: 'inspect', label: 'Inspect Liberties', icon: <Eye size={14} /> },
                    { id: 'place-black', label: 'Place Black', icon: null },
                    { id: 'place-white', label: 'Place White', icon: null },
                    { id: 'remove', label: 'Remove Stone', icon: <Eraser size={14} /> },
                  ] as Array<{ id: PracticeTool; label: string; icon: React.ReactNode }>
                ).map((tool) => (
                  <SecondaryButton
                    key={tool.id}
                    size="sm"
                    icon={tool.icon}
                    className={practiceTool === tool.id ? 'xx-chip-active' : ''}
                    onClick={() => setPracticeTool(tool.id)}
                  >
                    {tool.label}
                  </SecondaryButton>
                ))}
                <SecondaryButton
                  size="sm"
                  icon={<Trash2 size={14} />}
                  onClick={clearPracticeBoard}
                >
                  Clear Board
                </SecondaryButton>
              </div>

              {practiceTool === 'inspect' && (
                <div
                  style={{
                    marginTop: '0.8rem',
                    padding: '0.65rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'rgba(7, 13, 28, 0.72)',
                    border: '1px solid rgba(100, 218, 184, 0.35)',
                    fontSize: '0.8rem',
                  }}
                >
                  {inspectedGroup ? (
                    <>
                      <strong style={{ color: 'var(--color-jade-light)' }}>
                        {inspectedGroup.color === 'black' ? 'Black' : 'White'} Group Inspected
                      </strong>
                      <div style={{ color: 'var(--color-mist-silver)', marginTop: 4 }}>
                        Connected Stones: <strong>{inspectedGroup.stones.length}</strong> · Shared
                        Liberties: <strong>{inspectedGroup.liberties.length}</strong>
                      </div>
                    </>
                  ) : (
                    <span style={{ color: 'var(--color-mist-muted)' }}>
                      Click any stone on the board to highlight its connected group and shared liberties.
                    </span>
                  )}
                </div>
              )}
            </OrnatePanel>
          )}

          {/* Live Territory & Score Breakdown */}
          <OrnatePanel
            title="Live Score Ledger"
            headerRight={
              <GoldBadge tone={liveScore.winner === 'black' ? 'gold' : 'celestial'}>
                {liveScore.winner === 'draw'
                  ? 'Even'
                  : `${liveScore.winner === 'black' ? 'Black' : 'White'} +${liveScore.margin.toFixed(1)}`}
              </GoldBadge>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.82rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-mist-silver)' }}>Black Total</span>
                <strong style={{ color: 'var(--color-gold-bright)' }}>
                  {liveScore.blackTotal.toFixed(1)} pts
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--color-mist-muted)' }}>
                <span>Territory: {liveScore.blackTerritory}</span>
                <span>Stones: {liveScore.blackStones}</span>
                <span>Caps: {liveScore.blackCaptures}</span>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid rgba(230,194,104,0.18)', margin: '2px 0' }} />

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-mist-silver)' }}>
                  White Total (incl. {liveScore.komi} komi)
                </span>
                <strong style={{ color: 'var(--color-celestial-blue-light)' }}>
                  {liveScore.whiteTotal.toFixed(1)} pts
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--color-mist-muted)' }}>
                <span>Territory: {liveScore.whiteTerritory}</span>
                <span>Stones: {liveScore.whiteStones}</span>
                <span>Caps: {liveScore.whiteCaptures}</span>
              </div>

              <SecondaryButton
                size="sm"
                fullWidth
                icon={<MapIcon size={14} />}
                onClick={toggleTerritoryOverlay}
                style={{ marginTop: 4 }}
              >
                {showTerritoryOverlay ? 'Hide Territory Overlay' : 'Visualize Territory'}
              </SecondaryButton>
            </div>
          </OrnatePanel>

          {/* Move History Ledger */}
          <OrnatePanel
            title="Move Chronicle"
            headerRight={<GoldBadge tone="gold">{gameState.moveHistory.length} Moves</GoldBadge>}
          >
            {gameState.moveHistory.length === 0 ? (
              <p style={{ fontSize: '0.8rem', color: 'var(--color-mist-muted)' }}>
                Place the first Black stone on the sacred board to begin the chronicle.
              </p>
            ) : (
              <div className="xx-move-history-list">
                {gameState.moveHistory.map((mv, idx) => {
                  const isLatest = idx === gameState.moveHistory.length - 1;
                  return (
                    <div
                      key={mv.moveNumber}
                      className={`xx-move-chip ${isLatest ? 'xx-move-chip--latest' : ''}`}
                    >
                      <span
                        className={`xx-stone-pip ${
                          mv.color === 'black' ? 'xx-stone-pip--black' : 'xx-stone-pip--white'
                        }`}
                        style={{ width: 10, height: 10 }}
                        aria-hidden="true"
                      />
                      <span>
                        #{mv.moveNumber} {mv.notation}
                        {mv.captured.length > 0 ? ` ×${mv.captured.length}` : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </OrnatePanel>
        </aside>
      </div>

      <GameResultModal
        isOpen={showResultModal}
        onClose={() => setShowResultModal(false)}
        gameState={gameState}
        score={liveScore}
        blackName={blackName}
        whiteName={whiteName}
        savedToReplays={savedToReplays}
        onSaveReplay={saveCurrentGameToReplays}
        onPlayAgain={restartMatch}
        onReturnMenu={() => {
          setShowResultModal(false);
          setScreen('menu');
        }}
      />
    </div>
  );
}
