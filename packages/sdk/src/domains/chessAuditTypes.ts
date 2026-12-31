export interface ChessPhaseStats {
  moves: number;
  hanging: number;
  blunders: number;
  sacrifices: number;
  hanging_rate: number;
  blunder_rate: number;
  craft_density: number;
}

export interface ChessSideMotifs {
  forks: number;
  pins: number;
  skewers: number;
  discovered_attacks: number;
  checks: number;
  king_ring_attacks: number;
  back_rank_threats: number;
  passed_pawn_plies: number;
  promo_threats: number;
  open_file_rook_plies: number;
  seventh_rank_rook_plies: number;
  bishop_pair_plies: number;
  connected_rooks_plies: number;
  king_exposed_plies: number;
}

export interface ChessTwinGame {
  plane?: number;
  id: string;
  white: string;
  black: string;
  white_elo: number;
  black_elo: number;
  result: string;
  date?: string | null;
  eco?: string | null;
  plies?: number;
  titled: boolean;
  geodesic_4d?: number;
  frechet_4d?: number;
  dtw_4d?: number | null;
  hausdorff_4d?: number | null;
}

export interface ChessCrossCorpusBridge {
  plane: number;
  term: string;
  relation: string;
  witness: string;
  text: string;
  claim_id: string;
  rating: number | null;
}

export interface ChessAuditedGameRow {
  id: string;
  line?: string;
  lens?: string;
  reason?: string;
  white: string;
  black: string;
  opponent: string;
  result: string;
  date: string | null;
  event: string | null;
  eco: string | null;
  opening_name?: string | null;
  opening_is_system?: boolean;
  book_plies?: number;
  termination: string | null;
  speed: string | null;
  as_white: boolean;
  outcome: number;
  self_elo: number;
  opp_elo: number;
  plies: number;
  pareto: boolean;
  self_hanging_left: number;
  self_hanging_rate: number;
  self_blunders?: number;
  self_blunder_rate?: number;
  self_sacrifices?: number;
  opp_hanging_left: number;
  opp_hanging_rate: number;
  punish_rate?: number;
  craft_count: number;
  craft_density: number;
  plies_down_material: number;
  endgame_plies: number;
  syzygy_plies: number;
  tactical_plies: number;
  novelty_ply: number | null;
  mean_salience_bits: number | null;
  gm_twin?: ChessTwinGame | null;
}

export interface ChessRepertoireRow {
  eco: string | null;
  name: string;
  as_white: boolean;
  is_system?: boolean;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  score: number;
  avg_opp_elo: number;
  avg_hang_rate: number;
  avg_blunder_rate: number;
  avg_book_plies: number;
  best_game: { id: string; opponent: string; opp_elo: number } | null;
}

export interface ChessPlayerAuditResponse {
  name: string;
  coverage?: {
    recorded: number;
    evaluated: number;
    evaluated_wins: number;
    unscored: number;
    rate_games: number;
    eligible: number;
    frontier: number;
    repertoire_rows: number;
  };
  corpus_profile: {
    total_games: number;
    wins: number;
    losses: number;
    draws: number;
    competitive_wins: number;
    untimed_wins: number;
    flag_while_down_wins: number;
    checkmate_wins: number;
    comeback_wins: number;
    wire_to_wire_wins: number;
    syzygy_games: number;
    verified_sacrifices?: number;
    career_punish_rate?: number;
    avg_plies: number;
    avg_self_hanging_rate: number;
    avg_self_blunder_rate?: number;
    avg_opp_hanging_rate: number;
    phase_discipline?: {
      opening: ChessPhaseStats;
      middlegame: ChessPhaseStats;
      endgame: ChessPhaseStats;
    };
    style_4d?: {
      plane: number;
      win_loss_separation: number;
      dispersion: number;
      games_mapped: number;
    };
    motifs: ChessSideMotifs;
    terminations: Record<string, number>;
    speeds: Record<string, number>;
  };
  career_style_twins?: ChessTwinGame[];
  repertoire?: ChessRepertoireRow[];
  notable_caveats: ChessAuditedGameRow[];
  signature_games: ChessAuditedGameRow[];
  pareto_frontier: ChessAuditedGameRow[];
  candidates: ChessAuditedGameRow[];
  cross_corpus?: ChessCrossCorpusBridge[];
}

export interface ChessGameAuditPly {
  ply: number;
  san: string;
  white_moved: boolean;
  phase: string;
  material: number;
  left_hanging: boolean;
  blunder?: boolean;
  sacrifice?: boolean;
  punished?: boolean;
  df: number;
  salience_bits: number;
  radius_4d: number;
  step_4d: number;
  clock_ds: number;
  think_ds: number;
  syzygy_wdl: number | null;
  syzygy_dtz: number | null;
  syzygy_drop: boolean;
  consensus?: { rank: number; games: number; rating: number; best_san: string; best_games: number; best_rating: number } | null;
  motifs: string[];
}

export interface ChessGameAuditResponse {
  id: string;
  line: string | null;
  summary: {
    result: string | null;
    white: string | null;
    black: string | null;
    white_elo: number | null;
    black_elo: number | null;
    date: string | null;
    event: string | null;
    eco: string | null;
    opening_name?: string | null;
    book_plies?: number;
    plies: number;
    white_blunders?: number;
    black_blunders?: number;
    white_blunder_rate?: number;
    black_blunder_rate?: number;
    white_hanging_left: number;
    black_hanging_left: number;
    white_sacrifices?: number;
    black_sacrifices?: number;
    lead_changes: number;
    tactical_plies: number;
    endgame_plies: number;
    syzygy_plies: number;
    novelty_ply: number;
    mean_salience_bits: number;
    peak_salience_bits: number;
    white_motifs: ChessSideMotifs;
    black_motifs: ChessSideMotifs;
    phase_discipline?: {
      white: { opening: ChessPhaseStats; middlegame: ChessPhaseStats; endgame: ChessPhaseStats };
      black: { opening: ChessPhaseStats; middlegame: ChessPhaseStats; endgame: ChessPhaseStats };
    };
    consensus_alignment?: {
      theory_plies_probed: number;
      white_top1: number;
      white_top3: number;
      black_top1: number;
      black_top3: number;
      white_avg_rating: number;
      black_avg_rating: number;
    };
    geometry_4d: {
      mean_radius: number;
      min_radius: number;
      max_step_4d: number;
      max_step_ply: number;
      total_path_length_4d: number;
    };
  };
  plies: ChessGameAuditPly[];
  twins: ChessTwinGame[];
  cross_corpus: ChessCrossCorpusBridge[];
}
