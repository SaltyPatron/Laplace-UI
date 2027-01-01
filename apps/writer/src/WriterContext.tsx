import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { draftKey } from '@writer-host';
import {
  active,
  beat,
  cloneCut,
  replay,
  type Beat,
  type Cut,
  type Fact,
  type Moment,
  type Scene,
  type Story,
} from './studio/story';
import { readLibrary } from './studio/Library';
import { allBeats } from './studio/production';
import { linked } from './studio/ProductionPanel';

type History = { past: Story[]; future: Story[]; last: string; time: number };

function freshHistory(): History {
  return { past: [], future: [], last: '', time: 0 };
}

export function defaultBeatOf(s: Story): Beat {
  const firstScene = active(s).scenes[0];
  return firstScene.beats.find((x) => x.subtitle) ?? firstScene.beats[0];
}

export interface WriterContextValue {
  books: Story[];
  story: Story;
  cut: Cut;
  rows: Moment[];
  moment: Moment;
  scene: Scene;
  beat: Beat;
  beatIndex: number;
  rowIndex: number;
  sceneIndex: number;
  issues: Moment[];
  room: Cut['cast'];
  mode: 'Write' | 'Rehearse' | 'Read';
  setMode: (mode: 'Write' | 'Rehearse' | 'Read') => void;
  pov: string;
  setPov: (pov: string) => void;
  playing: boolean;
  setPlaying: (playing: boolean) => void;
  saved: string;
  conflict: boolean;
  canUndo: boolean;
  canRedo: boolean;
  guest: string;
  setGuest: (id: string) => void;
  selectBeat: (id: string) => void;
  jump: (m: Moment) => void;
  persist: (next: Story[]) => void;
  publish: (next: Story, group?: string) => void;
  undo: (forward?: boolean) => void;
  patch: (changes: Partial<Cut>, group?: string, fork?: string) => void;
  editBeat: (delta: Partial<Beat>, line?: Beat) => void;
  insertBeat: (line: Beat, fork?: string, entry?: Fact) => void;
  moveBeat: (delta: number) => void;
  removeBeat: () => string | null;
  openBook: (s: Story) => void;
  removeBook: (id: string) => void;
  commitWorldFacts: (facts: Fact[]) => void;
}

const WriterContext = createContext<WriterContextValue | null>(null);

export function WriterProvider({ children }: { children: ReactNode }) {
  const [bookKey] = useState(draftKey);
  const [books, setBooks] = useState<Story[]>(() => readLibrary(bookKey));
  const [conflict, setConflict] = useState(false);
  const [story, ...rest] = books;
  const cut = active(story);
  const [selected, setSelected] = useState<string>(() => defaultBeatOf(story).id);
  const [mode, setMode] = useState<'Write' | 'Rehearse' | 'Read'>('Write');
  const [pov, setPov] = useState('audience');
  const [playing, setPlaying] = useState(false);
  const [saved, setSaved] = useState('Saved locally');
  const [guest, setGuest] = useState('');
  const hist = useRef<History>(freshHistory());

  const rows = useMemo(() => replay(cut), [cut]);
  const moment = rows.find((x) => x.beat.id === selected) ?? rows[0];
  const currentScene = moment.scene;
  const currentBeat = moment.beat;
  const beatIndex = currentScene.beats.indexOf(currentBeat);
  const rowIndex = rows.indexOf(moment);
  const sceneIndex = cut.scenes.indexOf(currentScene);
  const issues = useMemo(() => rows.filter((x) => x.issues.length > 0), [rows]);
  const room = useMemo(() => cut.cast.filter((x) => currentScene.cast.includes(x.id)), [cut.cast, currentScene.cast]);

  function persist(next: Story[]) {
    setBooks(next);
    if (conflict) {
      setSaved('Another tab changed drafts · export a backup');
      return;
    }
    try {
      localStorage.setItem(bookKey, JSON.stringify(next));
      setSaved('Saved locally');
    } catch {
      setSaved('Storage full · export a backup');
    }
  }

  useEffect(() => {
    persist(books);
    const onStorage = (e: StorageEvent) => {
      if (e.key === bookKey) {
        setConflict(true);
        setSaved('Another tab changed drafts · export a backup');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function publish(next: Story, group = '') {
    const h = hist.current;
    if (!group || h.last !== group || Date.now() - h.time > 900) {
      h.past = [...h.past.slice(-49), story];
    }
    h.time = Date.now();
    h.last = group;
    h.future = [];
    persist([next, ...rest]);
  }

  function undo(forward = false) {
    const h = hist.current;
    const next = (forward ? h.future : h.past).pop();
    if (!next) return;
    (forward ? h.past : h.future).push(story);
    h.last = '';
    persist([next, ...rest]);
    setPlaying(false);
  }

  function patch(changes: Partial<Cut>, group = '', fork = '') {
    const next = { ...cut, ...changes };
    if (fork) {
      const alt = cloneCut(next, fork);
      publish({ ...story, active: alt.id, cuts: [...story.cuts, alt] });
    } else {
      publish({ ...story, cuts: story.cuts.map((x) => (x === cut ? next : x)) }, group);
    }
  }

  function updateBeats(beats: Beat[], group = '', fork = '', entry?: Fact) {
    patch(
      {
        scenes: cut.scenes.map((x) => (x === currentScene ? { ...x, beats } : x)),
        facts: entry ? [...cut.facts, entry] : cut.facts,
      },
      group,
      fork,
    );
  }

  function editBeat(delta: Partial<Beat>, line = currentBeat) {
    updateBeats(
      currentScene.beats.map((x) =>
        x === line
          ? {
              ...x,
              ...delta,
              ...(x.origin &&
              ((delta.text !== undefined && delta.text !== x.text) ||
                (delta.kind !== undefined && delta.kind !== x.kind) ||
                (delta.actor !== undefined && delta.actor !== x.actor))
                ? { revised: true }
                : {}),
              ...(delta.text !== undefined && delta.text !== x.text && x.fact ? { reviewLink: true } : {}),
              ...(x.grammar &&
              ((delta.text !== undefined && delta.text !== x.text) ||
                (delta.fact !== undefined && delta.fact !== x.fact))
                ? { grammar: undefined }
                : {}),
            }
          : x,
      ),
      line.id + Object.keys(delta).join(','),
    );
  }

  function insertBeat(line: Beat, fork = '', entry?: Fact) {
    const list = [...currentScene.beats];
    list.splice(beatIndex + 1, 0, line);
    updateBeats(list, '', fork, entry);
    setSelected(line.id);
    setMode('Write');
  }

  function moveBeat(delta: number) {
    const list = [...currentScene.beats];
    list.splice(beatIndex, 1);
    list.splice(beatIndex + delta, 0, currentBeat);
    updateBeats(list);
  }

  function removeBeat(): string | null {
    if (linked(cut, currentBeat.id)) {
      return 'This beat anchors a take or continuity change. Remove the link in Production before deleting it.';
    }
    const list = currentScene.beats.filter((x) => x !== currentBeat);
    if (!list.length) list.push(beat());
    updateBeats(list);
    setSelected(list[Math.min(beatIndex, list.length - 1)].id);
    return null;
  }

  function openBook(s: Story) {
    hist.current = freshHistory();
    persist([s, ...books.filter((x) => x.id !== s.id)]);
    setSelected(defaultBeatOf(s).id);
    setMode('Write');
    setPov('audience');
  }

  function removeBook(id: string) {
    persist(books.filter((x) => x.id !== id));
  }

  function commitWorldFacts(facts: Fact[]) {
    const before = new Map(cut.facts.map((f) => [f.id, f]));
    const revised = new Set(
      facts
        .filter((f) => {
          const old = before.get(f.id);
          return (
            old &&
            (old.subject !== f.subject ||
              old.predicate !== f.predicate ||
              old.target !== f.target ||
              old.source !== f.source ||
              (['url', 'kind', 'excerpt', 'locator'] as const).some(
                (key) => old.citation?.[key] !== f.citation?.[key],
              ))
          );
        })
        .map((f) => f.id),
    );
    const scenes = revised.size ? structuredClone(cut.scenes) : cut.scenes;
    if (revised.size) {
      for (const line of scenes.flatMap(allBeats)) {
        if (revised.has(line.fact)) {
          line.reviewLink = true;
          delete line.grammar;
        }
      }
    }
    patch({ facts, scenes });
  }

  const value: WriterContextValue = {
    books,
    story,
    cut,
    rows,
    moment,
    scene: currentScene,
    beat: currentBeat,
    beatIndex,
    rowIndex,
    sceneIndex,
    issues,
    room,
    mode,
    setMode,
    pov,
    setPov,
    playing,
    setPlaying,
    saved,
    conflict,
    canUndo: hist.current.past.length > 0,
    canRedo: hist.current.future.length > 0,
    guest,
    setGuest,
    selectBeat: setSelected,
    jump: (m) => setSelected(m.beat.id),
    persist,
    publish,
    undo,
    patch,
    editBeat,
    insertBeat,
    moveBeat,
    removeBeat,
    openBook,
    removeBook,
    commitWorldFacts,
  };

  return <WriterContext.Provider value={value}>{children}</WriterContext.Provider>;
}

export function useWriter(): WriterContextValue {
  const ctx = useContext(WriterContext);
  if (!ctx) throw new Error('useWriter must be used inside WriterProvider');
  return ctx;
}
