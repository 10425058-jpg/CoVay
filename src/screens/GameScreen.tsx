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
      : 'Guest Cultivator';

  const scoreStageLabel =
    gameState.status === 'finished'
      ? 'Final Score'
      : gameState.status === 'scoring'
      ? 'Verification'
      : 'Provisional';

  return (
    <div className="xx-app-shell">
      {/* Top Match Header Bar */}
      <header className="xx-menu-topbar xx-game-topbar">
        <div className="xx-game-topbar-left">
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
            {gameState.config.ruleSet === 'chinese' ? 'Chinese Area' : 'Japanese Territory'} · Komi{' '}
            {gameState.config.komi}
          </GoldBadge>
          {aiThinking && (
            <GoldBadge tone="lavender" icon={<Sparkles size={12} />}>
              AI Contemplating…
            </GoldBadge>
          )}
        </div>

        <div className="xx-game-topbar-right">
          <Tooltip content="Toggle Territory Overlay">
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
        {/* Left / Center Primary Board Stage */}
        <div className="xx-game-stage">
          {/* Player Cards */}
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

          {/* Scoring Verification Banner */}
          {gameState.status === 'scoring' && (
            <OrnatePanel
              variant="elevated"
              className="xx-scoring-banner"
              padded={false}
            >
              <div className="xx-scoring-banner-inner">
                <div>
                  <strong className="font-display xx-scoring-banner-title">
                    Scoring Verification Phase
                  </strong>
                  <p className="xx-scoring-banner-desc">
                    Select any dead stone group on the board to mark or unmark it, then accept the final score.
                  </p>
                </div>
                <div className="xx-scoring-banner-actions">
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

          {/* Handcrafted SVG Go Board */}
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

          {/* Gameplay Action Controls */}
          <div className="xx-game-controls-bar">
            <div className="xx-game-controls-group">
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
                  tone="danger"
                  icon={<Flag size={15} />}
                  disabled={gameState.status === 'finished'}
                  onClick={handleResign}
                >
                  Resign
                </SecondaryButton>
              )}
            </div>

            <div className="xx-game-controls-group">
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

        {/* Right Side Panel: Practice Tools, Score Ledger & Move Chronicle */}
        <aside className="xx-game-sidebar">
          {mode === 'practice' && (
            <OrnatePanel title="Practice Tools" variant="elevated">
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
                  tone="danger"
                  icon={<Trash2 size={14} />}
                  onClick={clearPracticeBoard}
                >
                  Clear Board
                </SecondaryButton>
              </div>

              {practiceTool === 'inspect' && (
                <div className="xx-inspect-card">
                  {inspectedGroup ? (
                    <>
                      <strong className="xx-inspect-title">
                        {inspectedGroup.color === 'black' ? 'Obsidian (Black)' : 'White Jade'} Group
                      </strong>
                      <div className="xx-inspect-meta tabular-nums">
                        Connected Stones: <strong>{inspectedGroup.stones.length}</strong> · Shared
                        Liberties: <strong>{inspectedGroup.liberties.length}</strong>
                      </div>
                    </>
                  ) : (
                    <span className="xx-inspect-empty">
                      Select any stone on the board to inspect its connected group and liberties.
                    </span>
                  )}
                </div>
              )}
            </OrnatePanel>
          )}

          {/* Score Ledger */}
          <OrnatePanel
            title="Score Ledger"
            headerRight={
              <GoldBadge tone={gameState.status === 'finished' ? 'jade' : 'gold'}>
                {scoreStageLabel}
              </GoldBadge>
            }
          >
            <div className="xx-ledger">
              <div className="xx-ledger-lead">
                <span className="xx-ledger-lead-label">Current Standing</span>
                <strong className="xx-ledger-lead-value tabular-nums">
                  {liveScore.winner === 'draw'
                    ? 'Even Position'
                    : `${liveScore.winner === 'black' ? 'Black' : 'White'} +${liveScore.margin.toFixed(1)}`}
                </strong>
              </div>

              <div className="xx-ledger-sides">
                <div className="xx-ledger-side xx-ledger-side--black">
                  <div className="xx-ledger-side-head">
                    <span className="xx-stone-pip xx-stone-pip--black" aria-hidden="true" />
                    <span>Black</span>
                  </div>
                  <div className="xx-ledger-total tabular-nums">
                    {liveScore.blackTotal.toFixed(1)}
                  </div>
                  <dl className="xx-ledger-breakdown tabular-nums">
                    <div>
                      <dt>Territory</dt>
                      <dd>{liveScore.blackTerritory}</dd>
                    </div>
                    <div>
                      <dt>Stones</dt>
                      <dd>{liveScore.blackStones}</dd>
                    </div>
                    <div>
                      <dt>Captures</dt>
                      <dd>{liveScore.blackCaptures}</dd>
                    </div>
                  </dl>
                </div>

                <div className="xx-ledger-side xx-ledger-side--white">
                  <div className="xx-ledger-side-head">
                    <span className="xx-stone-pip xx-stone-pip--white" aria-hidden="true" />
                    <span>White</span>
                  </div>
                  <div className="xx-ledger-total tabular-nums">
                    {liveScore.whiteTotal.toFixed(1)}
                  </div>
                  <dl className="xx-ledger-breakdown tabular-nums">
                    <div>
                      <dt>Territory</dt>
                      <dd>{liveScore.whiteTerritory}</dd>
                    </div>
                    <div>
                      <dt>Stones</dt>
                      <dd>{liveScore.whiteStones}</dd>
                    </div>
                    <div>
                      <dt>Caps / Komi</dt>
                      <dd>
                        {liveScore.whiteCaptures} / +{liveScore.komi}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              <SecondaryButton
                size="sm"
                tone={showTerritoryOverlay ? 'jade' : 'navy'}
                fullWidth
                icon={<MapIcon size={14} />}
                onClick={toggleTerritoryOverlay}
              >
                {showTerritoryOverlay ? 'Hide Territory Overlay' : 'Visualize Territory'}
              </SecondaryButton>
            </div>
          </OrnatePanel>

          {/* Move Chronicle */}
          <OrnatePanel
            title="Move Chronicle"
            variant="parchment"
            headerRight={<GoldBadge tone="gold">{gameState.moveHistory.length} Moves</GoldBadge>}
          >
            {gameState.moveHistory.length === 0 ? (
              <p className="xx-chronicle-empty">
                Place the opening obsidian stone on the board to begin the match chronicle.
              </p>
            ) : (
              <div className="xx-move-history-list tabular-nums">
                {gameState.moveHistory.map((mv, idx) => {
                  const isLatest = idx === gameState.moveHistory.length - 1;
                  return (
                    <div
                      key={mv.moveNumber}
                      className={`xx-move-chip ${isLatest ? 'xx-move-chip--latest' : ''}`}
                    >
                      <span className="xx-move-num">{mv.moveNumber}.</span>
                      <span
                        className={`xx-stone-pip ${
                          mv.color === 'black' ? 'xx-stone-pip--black' : 'xx-stone-pip--white'
                        }`}
                        style={{ width: 10, height: 10 }}
                        aria-hidden="true"
                      />
                      <span className="xx-move-coord">{mv.notation}</span>
                      {mv.captured.length > 0 && (
                        <span className="xx-move-cap">×{mv.captured.length}</span>
                      )}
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
