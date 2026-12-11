import { create } from 'zustand';
import type { CaptureEffect } from '@/components/board/GoBoard';
import { AI_DIFFICULTY_PROFILES, chooseAIMove } from '@/engine/ai';
import {
  createInitialGameState,
  finalizeScoring,
  passTurn,
  playMove,
  resignGame,
  resumeFromScoring,
  setPracticeStone,
  toggleDeadStoneGroup,
  undoMove,
} from '@/engine/engine';
import { getGroup } from '@/engine/rules';
import { calculateScore } from '@/engine/scoring';
import type {
  AIDifficulty,
  BoardSize,
  GameMode,
  GameState,
  Point,
  RuleSet,
  SavedGameRecord,
  ScoreResult,
  StoneColor,
  StoneGroup,
} from '@/engine/types';
import { audioService } from '@/services/audio';
import { useAppStore } from './useAppStore';
import { useReplayStore } from './useReplayStore';

export type PracticeTool = 'play' | 'place-black' | 'place-white' | 'remove' | 'inspect';

export interface StartMatchOptions {
  mode: Exclude<GameMode, 'replay'>;
  size: BoardSize;
  ruleSet: RuleSet;
  komi: number;
  aiDifficulty?: AIDifficulty;
  playerColor?: StoneColor; // for AI mode
  blackName?: string;
  whiteName?: string;
}

interface GameStoreState {
  mode: Exclude<GameMode, 'replay'>;
  gameState: GameState;
  aiDifficulty: AIDifficulty;
  playerColor: StoneColor;
  blackName: string;
  whiteName: string;
  aiThinking: boolean;
  showTerritoryOverlay: boolean;
  showResultModal: boolean;
  savedToReplays: boolean;
  captureEffects: CaptureEffect[];

  // Practice mode state
  practiceTool: PracticeTool;
  inspectedGroup: StoneGroup | null;

  startMatch: (options: StartMatchOptions) => void;
  restartMatch: () => void;
  handleIntersectionClick: (point: Point) => void;
  handlePass: () => void;
  handleUndo: () => void;
  handleResign: () => void;
  handleFinalizeScoring: () => void;
  handleResumeFromScoring: () => void;
  toggleTerritoryOverlay: () => void;
  setShowResultModal: (open: boolean) => void;
  setPracticeTool: (tool: PracticeTool) => void;
  clearPracticeBoard: () => void;
  saveCurrentGameToReplays: () => void;
  getLiveScore: () => ScoreResult;
}

let aiTimerId: ReturnType<typeof setTimeout> | null = null;

function clearAITimer() {
  if (aiTimerId !== null) {
    globalThis.clearTimeout(aiTimerId);
    aiTimerId = null;
  }
}

export const useGameStore = create<GameStoreState>((set, get) => {
  const triggerCaptureEffects = (captured: Point[], capturedColor: StoneColor) => {
    if (captured.length === 0) return;
    const batchId = Date.now();
    const effects: CaptureEffect[] = captured.map((pt, i) => ({
      id: `${batchId}-${i}-${pt.row}-${pt.col}`,
      row: pt.row,
      col: pt.col,
      color: capturedColor,
    }));
    set((s) => ({ captureEffects: [...s.captureEffects, ...effects] }));
    globalThis.setTimeout(() => {
      const ids = new Set(effects.map((e) => e.id));
      set((s) => ({
        captureEffects: s.captureEffects.filter((e) => !ids.has(e.id)),
      }));
    }, 600);
  };

  const awardMatchCompletion = (finishedState: GameState) => {
    const { mode, playerColor } = get();
    if (mode === 'practice') return;

    // Local 2-Player has two human players on one device with no single account identity.
    // Never attribute Local 2P wins/losses/gamesPlayed/streaks to the single player profile.
    if (mode === 'local') {
      if (finishedState.winner === 'draw') {
        audioService.playClick();
      } else {
        audioService.playVictory();
      }
      return;
    }

    // AI match statistics belong strictly to the single player profile.
    const app = useAppStore.getState();
    if (finishedState.winner === 'draw') {
      audioService.playClick();
      app.recordMatchOutcome('draw', 110, 110);
      return;
    }

    const userWon = finishedState.winner === playerColor;
    if (userWon) {
      audioService.playVictory();
      app.recordMatchOutcome('win', 200, 180);
    } else {
      audioService.playDefeat();
      app.recordMatchOutcome('loss', 75, 80);
    }
  };

  const scheduleAITurnIfNeeded = () => {
    clearAITimer();
    const { mode, gameState, playerColor, aiDifficulty } = get();
    if (mode !== 'ai' || gameState.status !== 'playing') return;
    if (gameState.currentTurn === playerColor) return;

    set({ aiThinking: true });
    aiTimerId = globalThis.setTimeout(() => {
      aiTimerId = null;
      const latest = get();
      if (latest.mode !== 'ai' || latest.gameState.status !== 'playing') {
        set({ aiThinking: false });
        return;
      }

      const decision = chooseAIMove(latest.gameState, aiDifficulty);
      if (decision.type === 'pass' || !decision.point) {
        const nextState = passTurn(latest.gameState);
        audioService.playClick();
        set({ gameState: nextState, aiThinking: false });

        useAppStore.getState().pushToast({
          title: 'AI Passed',
          message:
            nextState.status === 'scoring'
              ? 'Both sides passed. Review dead stones and finalize score.'
              : `${AI_DIFFICULTY_PROFILES[aiDifficulty].cultivationTitle} passed their turn.`,
          tone: 'info',
        });
        return;
      }

      const movingColor = latest.gameState.currentTurn;
      const res = playMove(latest.gameState, decision.point);
      if (res.ok) {
        audioService.playStonePlace(movingColor === 'black');
        if (res.captured.length > 0) {
          audioService.playCapture(res.captured.length);
          triggerCaptureEffects(
            res.captured,
            movingColor === 'black' ? 'white' : 'black'
          );
        }
        set({ gameState: res.state, aiThinking: false });
      } else {
        // Fallback safety: pass if something changed unexpectedly
        const nextState = passTurn(latest.gameState);
        set({ gameState: nextState, aiThinking: false });
      }
    }, 360);
  };

  return {
    mode: 'ai',
    gameState: createInitialGameState({ size: 19, ruleSet: 'chinese', komi: 7.5 }),
    aiDifficulty: 'intermediate',
    playerColor: 'black',
    blackName: 'Cloud Wanderer',
    whiteName: 'Golden Core Master (AI)',
    aiThinking: false,
    showTerritoryOverlay: false,
    showResultModal: false,
    savedToReplays: false,
    captureEffects: [],
    practiceTool: 'play',
    inspectedGroup: null,

    startMatch: (options) => {
      clearAITimer();
      const profile = useAppStore.getState().profile;
      const aiDiff = options.aiDifficulty ?? 'intermediate';
      const playerColor = options.playerColor ?? 'black';
      const aiLabel = `${AI_DIFFICULTY_PROFILES[aiDiff].cultivationTitle} (AI)`;

      let blackName = options.blackName ?? profile.nickname;
      let whiteName = options.whiteName ?? 'Jade Challenger';

      if (options.mode === 'ai') {
        blackName = playerColor === 'black' ? profile.nickname : aiLabel;
        whiteName = playerColor === 'white' ? profile.nickname : aiLabel;
      } else if (options.mode === 'practice') {
        blackName = 'Practice · Black';
        whiteName = 'Practice · White';
      }

      const fresh = createInitialGameState({
        size: options.size,
        ruleSet: options.ruleSet,
        komi: options.komi,
      });

      set({
        mode: options.mode,
        gameState: fresh,
        aiDifficulty: aiDiff,
        playerColor,
        blackName,
        whiteName,
        aiThinking: false,
        showTerritoryOverlay: false,
        showResultModal: false,
        savedToReplays: false,
        captureEffects: [],
        practiceTool: 'play',
        inspectedGroup: null,
      });

      useAppStore.getState().setScreen('game');
      scheduleAITurnIfNeeded();
    },

    restartMatch: () => {
      const { mode, gameState, aiDifficulty, playerColor, blackName, whiteName } = get();
      get().startMatch({
        mode,
        size: gameState.config.size,
        ruleSet: gameState.config.ruleSet,
        komi: gameState.config.komi,
        aiDifficulty,
        playerColor,
        blackName,
        whiteName,
      });
    },

    handleIntersectionClick: (point) => {
      const { mode, gameState, aiThinking, playerColor, practiceTool } = get();

      // Scoring phase: click stones to mark/unmark dead groups
      if (gameState.status === 'scoring') {
        if (gameState.board[point.row]?.[point.col] !== null) {
          audioService.playClick();
          set({ gameState: toggleDeadStoneGroup(gameState, point) });
        }
        return;
      }

      if (gameState.status !== 'playing') return;

      // Practice Mode special tools
      if (mode === 'practice' && practiceTool !== 'play') {
        if (practiceTool === 'inspect') {
          const grp = getGroup(gameState.board, point);
          audioService.playClick();
          set({ inspectedGroup: grp });
          return;
        }
        const stone =
          practiceTool === 'place-black'
            ? 'black'
            : practiceTool === 'place-white'
            ? 'white'
            : null;
        audioService.playStonePlace(stone !== 'white');
        set({
          gameState: setPracticeStone(gameState, point, stone),
          inspectedGroup: null,
        });
        return;
      }

      // Guard AI turn
      if (mode === 'ai' && (aiThinking || gameState.currentTurn !== playerColor)) {
        return;
      }

      const movingColor = gameState.currentTurn;
      const res = playMove(gameState, point);
      if (!res.ok) {
        useAppStore.getState().pushToast({
          title: 'Illegal Move',
          message: res.message ?? 'Cannot place a stone on this intersection.',
          tone: 'warning',
        });
        return;
      }

      audioService.playStonePlace(movingColor === 'black');
      if (res.captured.length > 0) {
        audioService.playCapture(res.captured.length);
        triggerCaptureEffects(
          res.captured,
          movingColor === 'black' ? 'white' : 'black'
        );
        useAppStore.getState().pushToast({
          title: 'Stones Captured',
          message: `${movingColor === 'black' ? 'Black' : 'White'} captured ${res.captured.length} stone${
            res.captured.length > 1 ? 's' : ''
          }!`,
          tone: 'success',
        });
      }

      set({ gameState: res.state, inspectedGroup: null });
      scheduleAITurnIfNeeded();
    },

    handlePass: () => {
      const { mode, gameState, aiThinking, playerColor } = get();
      if (gameState.status !== 'playing') return;
      if (mode === 'ai' && (aiThinking || gameState.currentTurn !== playerColor)) return;

      audioService.playClick();
      const next = passTurn(gameState);
      set({ gameState: next });

      if (next.status === 'scoring') {
        useAppStore.getState().pushToast({
          title: 'Scoring Phase',
          message: 'Two consecutive passes reached. Click dead stone groups if any, then finalize score.',
          tone: 'info',
        });
      } else {
        scheduleAITurnIfNeeded();
      }
    },

    handleUndo: () => {
      clearAITimer();
      const { mode, gameState } = get();
      if (gameState.moveHistory.length === 0) return;

      // In AI mode, undo 2 plies when it's the human's turn so the player gets their turn back
      const steps =
        mode === 'ai' && gameState.moveHistory.length >= 2 && !get().aiThinking ? 2 : 1;
      const undone = undoMove(gameState, steps);
      audioService.playClick();
      set({
        gameState: undone,
        aiThinking: false,
        showResultModal: false,
        inspectedGroup: null,
      });
    },

    handleResign: () => {
      clearAITimer();
      const { mode, gameState, playerColor } = get();
      if (gameState.status === 'finished') return;
      const resigningColor = mode === 'ai' ? playerColor : gameState.currentTurn;
      const finished = resignGame(gameState, resigningColor);
      set({
        gameState: finished,
        aiThinking: false,
        showResultModal: true,
      });
      awardMatchCompletion(finished);
    },

    handleFinalizeScoring: () => {
      const { gameState } = get();
      if (gameState.status === 'finished') return;
      const finished = finalizeScoring(gameState);
      set({
        gameState: finished,
        showTerritoryOverlay: true,
        showResultModal: true,
      });
      awardMatchCompletion(finished);
    },

    handleResumeFromScoring: () => {
      const { gameState } = get();
      audioService.playClick();
      set({
        gameState: resumeFromScoring(gameState),
        showTerritoryOverlay: false,
      });
      scheduleAITurnIfNeeded();
    },

    toggleTerritoryOverlay: () => {
      audioService.playClick();
      set((s) => ({ showTerritoryOverlay: !s.showTerritoryOverlay }));
    },

    setShowResultModal: (open) => set({ showResultModal: open }),

    setPracticeTool: (tool) => {
      audioService.playClick();
      set({ practiceTool: tool, inspectedGroup: null });
    },

    clearPracticeBoard: () => {
      audioService.playClick();
      const cfg = get().gameState.config;
      set({
        gameState: createInitialGameState(cfg),
        inspectedGroup: null,
      });
    },

    saveCurrentGameToReplays: () => {
      const { mode, gameState, blackName, whiteName } = get();
      const score = calculateScore(
        gameState.board,
        gameState.captures,
        gameState.config,
        gameState.deadStones
      );
      const resultSummary =
        gameState.endReason === 'resignation'
          ? `${gameState.winner === 'black' ? 'B' : 'W'}+Resign`
          : score.winner === 'draw'
          ? 'Draw'
          : `${score.winner === 'black' ? 'B' : 'W'}+${score.margin.toFixed(1)}`;

      const record: SavedGameRecord = {
        id: `match-${Date.now()}`,
        title: `${blackName} vs ${whiteName}`,
        date: new Date().toLocaleDateString(),
        mode,
        boardSize: gameState.config.size,
        ruleSet: gameState.config.ruleSet,
        komi: gameState.config.komi,
        blackPlayer: blackName,
        whitePlayer: whiteName,
        resultSummary,
        moves: gameState.moveHistory,
      };

      useReplayStore.getState().saveRecord(record);
      set({ savedToReplays: true });
      useAppStore.getState().pushToast({
        title: 'Scroll Archived',
        message: 'This match has been saved to Replay Records.',
        tone: 'success',
      });
    },

    getLiveScore: () => {
      const { gameState } = get();
      return calculateScore(
        gameState.board,
        gameState.captures,
        gameState.config,
        gameState.deadStones
      );
    },
  };
});
