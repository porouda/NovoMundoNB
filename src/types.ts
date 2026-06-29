export interface Game {
  id: string;
  name: string;
  pin: string;
  currentPhase: number;
  phase1Locked: boolean;
  phase2Locked: boolean;
  phase3Locked: boolean;
  createdAt: any;
}

export interface Team {
  id: string;
  gameId: string;
  pin: string;
  name: string;
  phase1Value?: number;
  phase2Value?: number;
  phase3Value?: number;
  updatedAt?: any;
}

export interface GameConfig {
  currentPhase: number;
  phase1Locked: boolean;
  phase2Locked: boolean;
  phase3Locked: boolean;
}

export type SortOrder = 'asc' | 'desc' | 'teamNumber' | 'entryTime';
