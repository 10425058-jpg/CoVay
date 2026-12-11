import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { GoBoard } from '@/components/board/GoBoard';
import {
  GoldBadge,
  IconButton,
  OrnatePanel,
  SecondaryButton,
} from '@/components/ui';
import { replayToMoveIndex } from '@/engine/engine';
import { useAppStore } from '@/store/useAppStore';
import { useReplayStore } from '@/store/useReplayStore';
import './screens.css';

export function ReplayScreen() {
  const setScreen = useAppStore((s) => s.setScreen);
  const profile = useAppStore((s) => s.profile);
  const settings = useAppStore((s) => s.settings);

  const userRecords = useReplayStore((s) => s.userRecords);
  const selectedRecordId = useReplayStore((s) => s.selectedRecordId);
  const selectRecord = useReplayStore((s) => s.selectRecord);
  const deleteRecord = useReplayStore((s) => s.deleteRecord);
  const getAllRecords = useReplayStore((s) => s.getAllRecords);

  const records = useMemo(() => getAllRecords(), [userRecords, getAllRecords]);
  const activeRecord =
    records.find((r) => r.id === selectedRecordId) ?? records[0] ?? null;

  const [moveIndex, setMoveIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  useEffect(() => {
    setMoveIndex(activeRecord ? activeRecord.moves.length : 0);
    setAutoPlay(false);
  }, [activeRecord?.id]);

  useEffect(() => {
    if (!autoPlay || !activeRecord) return;
    if (moveIndex >= activeRecord.moves.length) {
      setAutoPlay(false);
      return;
    }
    const timer = window.setInterval(() => {
      setMoveIndex((prev) => {
        if (prev >= activeRecord.moves.length) {
          setAutoPlay(false);
          return prev;
        }
        return prev + 1;
      });
    }, 800);
    return () => window.clearInterval(timer);
  }, [autoPlay, activeRecord, moveIndex]);

  const replayState = useMemo(() => {
    if (!activeRecord) return null;
    return replayToMoveIndex(
      {
        size: activeRecord.boardSize,
        ruleSet: activeRecord.ruleSet,
        komi: activeRecord.komi,
      },
      activeRecord.moves,
      moveIndex
    );
  }, [activeRecord, moveIndex]);

  const moveNumberMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!replayState) return map;
    for (const mv of replayState.moveHistory) {
      if (mv.type === 'place' && mv.point) {
        map.set(`${mv.point.row},${mv.point.col}`, mv.moveNumber);
      }
    }
    return map;
  }, [replayState]);

  return (
    <div className="xx-app-shell">
      <div className="xx-subscreen-header" style={{ marginBottom: '0.75rem' }}>
        <SecondaryButton icon={<ArrowLeft size={16} />} onClick={() => setScreen('menu')}>
          Return to Pavilion
        </SecondaryButton>
        <h1 className="xx-subscreen-title">Replay Records Archive</h1>
        <GoldBadge tone="gold">{records.length} Scrolls</GoldBadge>
      </div>

      <div className="xx-game-layout">
        <div className="xx-game-stage">
          {replayState && activeRecord ? (
            <>
              <div
                style={{
                  width: '100%',
                  maxWidth: 720,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                }}
              >
                <div>
                  <h2 className="font-display" style={{ fontSize: '1.1rem', color: 'var(--color-gold-bright)' }}>
                    {activeRecord.title}
                  </h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--color-mist-silver)' }}>
                    Black: {activeRecord.blackPlayer} vs White: {activeRecord.whitePlayer} ·{' '}
                    {activeRecord.resultSummary}
                  </p>
                </div>
                <GoldBadge tone="jade">
                  Move {moveIndex} / {activeRecord.moves.length}
                </GoldBadge>
              </div>

              <GoBoard
                board={replayState.board}
                size={activeRecord.boardSize}
                currentTurn={replayState.currentTurn}
                lastMovePoint={replayState.lastMove?.point ?? null}
                interactive={false}
                showCoordinates={settings.showCoordinates}
                showMoveNumbers
                moveNumberMap={moveNumberMap}
                boardTheme={profile.equippedBoard}
                stoneTheme={profile.equippedStones}
              />

              <div className="xx-game-controls-bar" style={{ justifyContent: 'center' }}>
                <IconButton
                  icon={<SkipBack size={18} />}
                  label="First move"
                  onClick={() => {
                    setAutoPlay(false);
                    setMoveIndex(0);
                  }}
                />
                <IconButton
                  icon={<ChevronLeft size={18} />}
                  label="Previous move"
                  onClick={() => {
                    setAutoPlay(false);
                    setMoveIndex((m) => Math.max(0, m - 1));
                  }}
                />
                <IconButton
                  icon={autoPlay ? <Pause size={18} /> : <Play size={18} />}
                  label={autoPlay ? 'Pause replay' : 'Play replay'}
                  active={autoPlay}
                  onClick={() => {
                    if (moveIndex >= activeRecord.moves.length) setMoveIndex(0);
                    setAutoPlay((p) => !p);
                  }}
                />
                <IconButton
                  icon={<ChevronRight size={18} />}
                  label="Next move"
                  onClick={() => {
                    setAutoPlay(false);
                    setMoveIndex((m) => Math.min(activeRecord.moves.length, m + 1));
                  }}
                />
                <IconButton
                  icon={<SkipForward size={18} />}
                  label="Last move"
                  onClick={() => {
                    setAutoPlay(false);
                    setMoveIndex(activeRecord.moves.length);
                  }}
                />
              </div>
            </>
          ) : (
            <OrnatePanel title="No Records Available">
              <p style={{ color: 'var(--color-mist-silver)' }}>
                Play a match and save it to inspect moves here.
              </p>
            </OrnatePanel>
          )}
        </div>

        <aside className="xx-game-sidebar">
          <OrnatePanel title="Saved & Study Scrolls">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {records.map((rec) => {
                const isSelected = activeRecord?.id === rec.id;
                return (
                  <div
                    key={rec.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.65rem 0.75rem',
                      borderRadius: 'var(--radius-md)',
                      background: isSelected
                        ? 'rgba(230, 194, 104, 0.18)'
                        : 'rgba(9, 15, 32, 0.72)',
                      border: isSelected
                        ? '1px solid rgba(250, 234, 173, 0.75)'
                        : '1px solid rgba(230, 194, 104, 0.24)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => selectRecord(rec.id)}
                      style={{ flex: 1, textAlign: 'left', minWidth: 0 }}
                    >
                      <div
                        className="font-display"
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: 700,
                          color: 'var(--color-gold-bright)',
                        }}
                      >
                        {rec.title}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--color-mist-muted)', marginTop: 2 }}>
                        {rec.boardSize}×{rec.boardSize} · {rec.moves.length} moves · {rec.resultSummary}
                      </div>
                    </button>
                    {!rec.isCurated && (
                      <IconButton
                        icon={<Trash2 size={14} />}
                        label="Delete replay"
                        size="sm"
                        onClick={() => deleteRecord(rec.id)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </OrnatePanel>
        </aside>
      </div>
    </div>
  );
}
