import type { EntitySheetBootstrap, ModalityId } from './types.js';

/**
 * Deterministic, substrate-driven Modality Resolver.
 * Selects which Character Sheet modules mount purely from codec headers,
 * mask banks (banks.tsv), highways, physicality tier, and attested kind —
 * never regex guessing on display labels.
 */
export function resolveModalities(entity: EntitySheetBootstrap): ModalityId[] {
  if (entity.detectedModalities && entity.detectedModalities.length > 0) {
    return entity.detectedModalities;
  }

  const found = new Set<ModalityId>();
  const kind = (entity.ref.kind ?? '').toLowerCase();
  const banks = entity.banks ?? {};
  const physBanks = entity.physicalityBanks ?? [];
  const allBankKeys = new Set<string>([
    ...Object.keys(banks),
    ...physBanks.flatMap((b) => Object.keys(b)),
  ]);
  const highways = entity.highways ?? [];

  // 1. Realizable media codecs (lp-image-v1, audio, video, pdf)
  if (entity.media) {
    if (entity.media.mediaKind === 'image') found.add('image');
    else if (entity.media.mediaKind === 'audio') found.add('audio');
    else if (entity.media.mediaKind === 'video') found.add('video');
    else if (entity.media.mediaKind === 'pdf') found.add('document');
  }

  // 2. Witness / Source trunk
  if (entity.isWitness || kind === 'witness' || kind === 'source') {
    found.add('witness');
  }

  // 3. Claims & Assertions (kind slot 0 = claim or structured statement)
  if (banks.kind?.includes('claim') || (entity.statement && entity.statement.parts.length > 0)) {
    found.add('claim');
  }

  // 4. Chess (players vs games/positions/openings)
  if (kind.includes('chess_player') || kind === 'chess player' || highways.some((h) => /^fide:/i.test(h))) {
    found.add('chess-player');
  }
  if (
    kind.includes('chess_game') ||
    kind.includes('chess_opening') ||
    [...allBankKeys].some((k) => k.startsWith('chess_'))
  ) {
    found.add('chess-game');
  }

  // 5. Mathematics (math_* mask banks or formal math highways)
  if (
    [...allBankKeys].some((k) => k.startsWith('math_')) ||
    highways.some((h) => /^(oeis:|openmath:|metamath:|mathlib:)/i.test(h))
  ) {
    found.add('math');
  }

  // 6. Source code / AST (never match Unicode "codepoint" or Tier-0 atoms)
  if (
    (entity.ref.tier ?? 0) > 0 &&
    !kind.includes('codepoint') &&
    (kind.includes('code') || kind.includes('ast') || kind.includes('symbol') || kind.includes('function'))
  ) {
    found.add('code');
  }

  // 7. World entity (Wikidata Q*, geographic, encyclopedia)
  if (highways.some((h) => /^(Q\d+|wikidata:Q\d+|geonames:)/i.test(h))) {
    found.add('world');
  }

  // 8. Lexical / Concepts / CILI highways (skip empty lexical hero when chess-player has no lexical banks)
  const hasLexicalBanks = Boolean(banks.upos || banks.lexfile || banks.wnframe);
  const hasLexicalHighways = highways.some((h) => /^(i\d+|cili:|iso639:|pb:|vn:|fn:)/i.test(h));
  if (hasLexicalBanks || hasLexicalHighways) {
    found.add('lexical');
  }

  // 9. Document / file composition
  if (banks.kind?.includes('file') && !found.has('image') && !found.has('audio') && !found.has('video')) {
    found.add('document');
  }

  // 10. Unicode Tier-0 codepoint atom
  if (entity.ref.tier === 0 && entity.size === 0) {
    found.add('unicode');
  }

  // Universal fallback: lexical/general concept dossier
  if (found.size === 0) {
    found.add('lexical');
  }

  return [...found];
}
