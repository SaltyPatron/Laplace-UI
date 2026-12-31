import type { ComponentType, ReactNode } from 'react';

declare module '@laplace/workspaces' {
  export const WorkspaceRuntime: ComponentType<{ children: ReactNode; resetKey?: string }>;
}

declare module '@laplace/workspaces/chess' {
  export const WorkspaceRuntime: ComponentType<{ children: ReactNode; resetKey?: string }>;
  export const ChessView: ComponentType<Record<string, never>>;
  export const ChessSection: ComponentType<{ children: ReactNode }>;
  export const ChessDbView: ComponentType<Record<string, never>>;
  export const PlayerPage: ComponentType<Record<string, never>>;
  export const GamePage: ComponentType<Record<string, never>>;
  export const LaplaceGames: ComponentType<Record<string, never>>;
  export const PlayersIndex: ComponentType<Record<string, never>>;
  export const LabView: ComponentType<Record<string, never>>;
  export const PositionOpenings: ComponentType<{ fen: string }>;
  export const PositionTablebase: ComponentType<{ fen: string }>;
}

declare module '@laplace/workspaces/explore' {
  export const WorkspaceRuntime: ComponentType<{ children: ReactNode; resetKey?: string }>;
  export const ExploreView: ComponentType<{ page?: string }>;
  export const MatchupView: ComponentType<Record<string, never>>;
  export const ShapeCompareView: ComponentType<Record<string, never>>;
  export const StorageProofView: ComponentType<Record<string, never>>;
  export const UnicodeGlomeView: ComponentType<Record<string, never>>;
  export const ArchitectureView: ComponentType<Record<string, never>>;
  export const WalkPanel: ComponentType<Record<string, never>>;
  export const HighwayLanding: ComponentType<Record<string, never>>;
  export const MeshView: ComponentType<Record<string, never>>;
}

declare module '@laplace/workspaces/chat' {
  export const WorkspaceRuntime: ComponentType<{ children: ReactNode; resetKey?: string }>;
  export const ChatView: ComponentType<Record<string, never>>;
}

declare module '@laplace/workspaces/writer' {
  export const WorkspaceRuntime: ComponentType<{ children: ReactNode; resetKey?: string }>;
  export const WriterView: ComponentType<Record<string, never>>;
}

declare module '@laplace/workspaces/admin' {
  export const WorkspaceRuntime: ComponentType<{ children: ReactNode; resetKey?: string }>;
  export const AdminView: ComponentType<Record<string, never>>;
}

declare module '@laplace/workspaces/platform' {
  export const WorkspaceRuntime: ComponentType<{ children: ReactNode; resetKey?: string }>;
  export const DataView: ComponentType<Record<string, never>>;
  export const FoundryView: ComponentType<Record<string, never>>;
  export const CodeView: ComponentType<Record<string, never>>;
  export const BillingView: ComponentType<Record<string, never>>;
  export const SettingsView: ComponentType<Record<string, never>>;
  export const BillingReturnView: ComponentType<Record<string, never>>;
  export const DeveloperRead: ComponentType<Record<string, never>>;
}

declare module '@laplace/workspaces/arena' {
  export const WorkspaceRuntime: ComponentType<{ children: ReactNode; resetKey?: string }>;
  export const ArenaView: ComponentType<Record<string, never>>;
  export const EventsView: ComponentType<Record<string, never>>;
}
