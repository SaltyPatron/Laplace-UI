import type { WriterChoiceKind } from '@laplace/sdk';

export interface StoryActor {
  id: string;
  name: string;
  role: string;
  languages: string[];
}

export interface StoryFact {
  id: string;
  subject: string;
  predicate: string;
  target: string;
  truth: 'True' | 'False' | 'Open';
  knownBy: string[];
}

export interface StoryBeat {
  id: string;
  kind: 'Dialogue' | 'Action' | 'Thought' | 'Note' | 'Disguise';
  actorId: string;
  language: string;
  text: string;
  factId: string;
  readings: { term: string; kind: WriterChoiceKind; id: string; label: string }[];
}

export interface StoryScene {
  id: string;
  title: string;
  slug: string;
  castIds: string[];
  beats: StoryBeat[];
}

export interface StoryDoc {
  id: string;
  title: string;
  format: string;
  premise: string;
  cast: StoryActor[];
  facts: StoryFact[];
  scenes: StoryScene[];
}

export const WRITER_STORAGE_KEY = 'laplace.writer.story.v1';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_UUID = '7b2f8c4e-9d1a-4f3b-8e2c-1a5d9f4e8b2c';

export const DEFAULT_STORY: StoryDoc = {
  id: DEFAULT_UUID,
  title: 'The Borrowed Name',
  format: 'Screenplay',
  premise: 'Three witnesses share one passport, one ferry crossing, and two incompatible accounts of who signed the ledger.',
  cast: [
    { id: 'a1', name: 'Maren', role: 'Archivist', languages: ['English', 'Norwegian'] },
    { id: 'a2', name: 'Tomas', role: 'Harbor Clerk', languages: ['English'] },
    { id: 'a3', name: 'Sera', role: 'Courier', languages: ['English', 'French'] },
  ],
  facts: [
    { id: 'f1', subject: 'Maren', predicate: 'signed', target: 'Harbor Ledger', truth: 'True', knownBy: ['a1', 'a2'] },
    { id: 'f2', subject: 'Sera', predicate: 'carries', target: 'Sealed Envelope', truth: 'Open', knownBy: ['a3'] },
  ],
  scenes: [
    {
      id: 's1',
      title: 'The Slipway',
      slug: 'EXT. PIER FOUR - DUSK',
      castIds: ['a1', 'a2'],
      beats: [
        { id: 'b1', kind: 'Action', actorId: 'a2', language: 'English', text: 'Tomas slides the damp ledger beneath the brass lamp.', factId: 'f1', readings: [] },
        { id: 'b2', kind: 'Dialogue', actorId: 'a1', language: 'English', text: 'The ink dried before the ferry cleared the breakwater.', factId: 'f1', readings: [] },
      ],
    },
    {
      id: 's2',
      title: 'The Crossing',
      slug: 'INT. FERRY CABIN - NIGHT',
      castIds: ['a1', 'a3'],
      beats: [
        { id: 'b3', kind: 'Dialogue', actorId: 'a3', language: 'French', text: 'Keep the seal intact until Oslo.', factId: 'f2', readings: [] },
      ],
    },
  ],
};

export function loadStory(): StoryDoc {
  try {
    const raw = localStorage.getItem(WRITER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoryDoc;
      if (parsed && Array.isArray(parsed.scenes) && Array.isArray(parsed.cast)) {
        return { ...parsed, id: UUID_RE.test(parsed.id) ? parsed.id : DEFAULT_UUID };
      }
    }
  } catch { /* ignore */ }
  return DEFAULT_STORY;
}

export function buildEditionPayload(story: StoryDoc) {
  const nodes: (string | number[])[] = [];
  const intern = new Map<string, number>();
  const accounts: number[] = [];

  function internNode(val: string | number[]): number {
    if (Array.isArray(val) && val.length === 1) return val[0]!;
    const key = JSON.stringify(val);
    const hit = intern.get(key);
    if (hit !== undefined) return hit;
    const idx = nodes.push(val) - 1;
    intern.set(key, idx);
    return idx;
  }

  function group(...items: (string | number | undefined)[]): number {
    const refs = items
      .filter((x): x is string | number => x !== undefined && x !== '')
      .map((x) => (typeof x === 'number' ? x : internNode(x)));
    return internNode(refs.length ? refs : [internNode('empty')]);
  }

  const actorMap = new Map(story.cast.map((a) => [a.id, group('performer', a.name, group('role', a.role))]));
  const factMap = new Map(story.facts.map((f) => [f.id, group(f.subject, f.predicate, f.target)]));

  const sceneNodes = story.scenes.map((sc, si) => {
    const beatNodes = sc.beats.map((b, bi) => {
      const ev = group(
        b.kind,
        group('scene', String(si + 1), 'beat', String(bi + 1)),
        actorMap.get(b.actorId),
        b.language ? group('language', b.language) : undefined,
        b.text ? group('text', b.text) : undefined,
        ...b.readings.map((r) => group('reading', r.term, r.kind, r.label)),
      );
      const linked = b.factId ? factMap.get(b.factId) : undefined;
      if (linked !== undefined) {
        const acc = group(ev, 'Shows', linked);
        accounts.push(acc);
        return acc;
      }
      return ev;
    });
    return group('scene', sc.title, group('heading', sc.slug), group('beats', ...beatNodes));
  });

  const timeline = group('timeline', ...sceneNodes);
  const dialogue = group('conversations', ...sceneNodes);
  const castGroup = group('cast', ...story.cast.map((a) => actorMap.get(a.id)));
  const world = group('world', ...story.facts.map((f) => group(factMap.get(f.id), f.truth)));
  const cutNode = group('cut', 'Draft 1', timeline, dialogue, castGroup, world);
  const header = group(story.title, story.format, group('premise', story.premise), group('languages', group('story language', 'English')));
  const root = group(header, 'contains', group('cuts', cutNode));
  return { project: story.id, nodes, accounts, languages: [] as number[], root };
}
