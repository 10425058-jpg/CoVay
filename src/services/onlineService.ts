import type { BoardSize, Point, RuleSet, StoneColor } from '@/engine/types';

/**
 * Online Multiplayer Integration Architecture for CoVay.
 *
 * NOTE: This repository currently runs as a pure client-side Vite application
 * without a deployed WebSocket / matchmaking backend server.
 * Rather than faking online opponents with local bots, this module defines
 * the clean typed transport contract and backend requirements needed to
 * connect a real-time Go server (e.g. WebSockets + authoritative Go engine).
 */

export type ConnectionState = 'unconfigured' | 'connecting' | 'connected' | 'disconnected' | 'error';

export interface MatchmakingRequest {
  boardSize: BoardSize;
  ruleSet: RuleSet;
  komi: number;
  timeControlSeconds: number;
  byoyomiSeconds: number;
  ranked: boolean;
}

export interface OnlineMatchRoom {
  roomId: string;
  inviteCode?: string;
  boardSize: BoardSize;
  ruleSet: RuleSet;
  komi: number;
  localColor: StoneColor;
  opponent: {
    id: string;
    nickname: string;
    cultivationRank: string;
    rating: number;
  };
}

export interface OnlineServerEvent {
  type:
    | 'MATCH_FOUND'
    | 'MOVE_COMMITTED'
    | 'PASS_COMMITTED'
    | 'RESIGNED'
    | 'CLOCK_SYNC'
    | 'OPPONENT_DISCONNECTED';
  payload: unknown;
}

export interface OnlineMultiplayerClient {
  readonly state: ConnectionState;
  readonly endpointUrl: string | null;
  connect(): Promise<void>;
  disconnect(): void;
  enqueueMatchmaking(req: MatchmakingRequest): Promise<void>;
  cancelMatchmaking(): Promise<void>;
  createPrivateRoom(req: MatchmakingRequest): Promise<{ inviteCode: string; roomId: string }>;
  joinPrivateRoom(inviteCode: string): Promise<OnlineMatchRoom>;
  sendMove(roomId: string, point: Point): Promise<void>;
  sendPass(roomId: string): Promise<void>;
  sendResign(roomId: string): Promise<void>;
  subscribe(listener: (event: OnlineServerEvent) => void): () => void;
}

export interface BackendRequirementItem {
  area: string;
  requirement: string;
  endpointOrProtocol: string;
}

export const ONLINE_BACKEND_REQUIREMENTS: BackendRequirementItem[] = [
  {
    area: 'Authentication & Player Identity',
    requirement: 'JWT / OAuth session issuance, persistent player rating (Elo/Glicko-2), cultivation rank progression, and anti-cheat identity.',
    endpointOrProtocol: 'POST /api/auth/session, GET /api/players/me',
  },
  {
    area: 'Matchmaking Queue & Private Rooms',
    requirement: 'Skill-based matchmaking queue by board size (9x9, 13x13, 19x19) and private room invite codes for playing with friends remotely.',
    endpointOrProtocol: 'POST /api/matchmaking/enqueue, POST /api/rooms',
  },
  {
    area: 'Authoritative Real-Time Game Server',
    requirement: 'WebSocket room server running the shared pure TypeScript Go engine (src/engine/) to validate legality, Ko/Superko, captures, and server-authoritative clocks.',
    endpointOrProtocol: 'WSS /ws/match/:roomId',
  },
  {
    area: 'Persistence & Replays',
    requirement: 'Store completed match SGF/move histories, territory scoring agreements, and global seasonal leaderboard snapshots.',
    endpointOrProtocol: 'GET /api/matches/:id, GET /api/leaderboard',
  },
];

class UnconfiguredOnlineClient implements OnlineMultiplayerClient {
  public readonly state: ConnectionState = 'unconfigured';
  public readonly endpointUrl: string | null;

  constructor() {
    this.endpointUrl =
      (import.meta.env.VITE_COVAY_WS_URL as string | undefined)?.trim() || null;
  }

  public async connect(): Promise<void> {
    throw new Error(
      'Online multiplayer server is not configured. Set VITE_COVAY_WS_URL and deploy the CoVay WebSocket backend.'
    );
  }

  public disconnect(): void {
    // No active socket to close
  }

  public async enqueueMatchmaking(): Promise<void> {
    throw new Error('Matchmaking requires an active CoVay backend server.');
  }

  public async cancelMatchmaking(): Promise<void> {
    // No-op when unconfigured
  }

  public async createPrivateRoom(): Promise<{ inviteCode: string; roomId: string }> {
    throw new Error('Private online rooms require an active CoVay backend server.');
  }

  public async joinPrivateRoom(): Promise<OnlineMatchRoom> {
    throw new Error('Joining private online rooms requires an active CoVay backend server.');
  }

  public async sendMove(): Promise<void> {
    throw new Error('Online moves require an active WebSocket room connection.');
  }

  public async sendPass(): Promise<void> {
    throw new Error('Online pass requires an active WebSocket room connection.');
  }

  public async sendResign(): Promise<void> {
    throw new Error('Online resign requires an active WebSocket room connection.');
  }

  public subscribe(): () => void {
    return () => {};
  }
}

export const onlineService: OnlineMultiplayerClient = new UnconfiguredOnlineClient();
