import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, CheckCircle2, Feather, Plus, Save, Search, Trash2, Users } from 'lucide-react';
import { writerApi, type WriterChoice, type WriterChoiceKind, type WriterEditionResult } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, Select, SheetCard, TextArea } from '@laplace/ui';
import { buildEditionPayload, loadStory, WRITER_STORAGE_KEY, type StoryBeat, type StoryDoc, type StoryScene } from './writerModel.js';
import styles from './Pages.module.css';

export function WriterPage() {
  const navigate = useNavigate();
  const [story, setStory] = useState<StoryDoc>(() => loadStory());
  const [sceneIdx, setSceneIdx] = useState(0);
  const [beatIdx, setBeatIdx] = useState(0);
  const [choiceKind, setChoiceKind] = useState<WriterChoiceKind>('sense');
  const [choiceTerm, setChoiceTerm] = useState('');
  const [choices, setChoices] = useState<WriterChoice[]>([]);
  const [choiceBusy, setChoiceBusy] = useState(false);
  const [editionBusy, setEditionBusy] = useState(false);
  const [editionRes, setEditionRes] = useState<WriterEditionResult | null>(null);
  const [editionErr, setEditionErr] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(WRITER_STORAGE_KEY, JSON.stringify(story));
    } catch { /* ignore */ }
  }, [story]);

  const activeScene = story.scenes[sceneIdx] ?? story.scenes[0]!;
  const activeBeat = activeScene?.beats[beatIdx] ?? activeScene?.beats[0] ?? null;
  const actorName = useMemo(() => new Map(story.cast.map((a) => [a.id, a.name])), [story.cast]);

  function updateBeat(patch: Partial<StoryBeat>) {
    if (!activeScene || !activeBeat) return;
    setStory((prev) => ({
      ...prev,
      scenes: prev.scenes.map((sc, si) =>
        si !== sceneIdx
          ? sc
          : {
              ...sc,
              beats: sc.beats.map((b, bi) => (bi !== beatIdx ? b : { ...b, ...patch })),
            },
      ),
    }));
  }

  function addBeat() {
    const nextBeat: StoryBeat = {
      id: `b${Date.now()}`,
      kind: 'Dialogue',
      actorId: story.cast[0]?.id ?? '',
      language: 'English',
      text: '',
      factId: '',
      readings: [],
    };
    setStory((prev) => ({
      ...prev,
      scenes: prev.scenes.map((sc, si) => (si === sceneIdx ? { ...sc, beats: [...sc.beats, nextBeat] } : sc)),
    }));
    setBeatIdx(activeScene.beats.length);
  }

  function addScene() {
    const nextScene: StoryScene = {
      id: `s${Date.now()}`,
      title: `Scene ${story.scenes.length + 1}`,
      slug: 'INT. LOCATION - DAY',
      castIds: story.cast.map((c) => c.id),
      beats: [{ id: `b${Date.now()}`, kind: 'Action', actorId: story.cast[0]?.id ?? '', language: 'English', text: '', factId: '', readings: [] }],
    };
    setStory((prev) => ({ ...prev, scenes: [...prev.scenes, nextScene] }));
    setSceneIdx(story.scenes.length);
    setBeatIdx(0);
  }

  async function lookupChoices() {
    if (!choiceTerm.trim()) return;
    setChoiceBusy(true);
    try {
      setChoices(await writerApi.choices(choiceKind, choiceTerm.trim()));
    } catch {
      setChoices([]);
    } finally {
      setChoiceBusy(false);
    }
  }

  async function runEdition(action: 'inspect' | 'record' | 'forget') {
    setEditionBusy(true);
    setEditionErr(null);
    try {
      const payload = buildEditionPayload(story);
      const expected = action === 'inspect' ? undefined : (editionRes?.ids?.at(-1) ?? undefined);
      const witness = action === 'forget' ? editionRes?.editions?.[0]?.witness : undefined;
      const res = await writerApi.edition(
        action,
        {
          project: payload.project,
          nodes: payload.nodes,
          accounts: payload.accounts,
          languages: payload.languages,
          expected,
        },
        witness,
      );
      setEditionRes(res);
    } catch (err) {
      setEditionErr(err instanceof Error ? err.message : String(err));
    } finally {
      setEditionBusy(false);
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <section className={styles.hero} aria-label="Laplace Scriptwriter Studio">
          <div className={styles.heroKicker}>
            <Feather size={13} />
            <span>Laplace Scriptwriter · Native Four-Plane Story &amp; Continuity Studio</span>
          </div>
          <h1 className={styles.heroTitle}>{story.title}</h1>
          <p className={styles.heroSub}>{story.premise}</p>
          <div className={styles.rowBar}>
            <Badge tone="accent">{story.scenes.length} scenes</Badge>
            <Badge>{story.cast.length} cast</Badge>
            <Badge>{story.facts.length} tracked facts</Badge>
            <Button size="sm" variant="secondary" icon={<CheckCircle2 size={13} />} disabled={editionBusy} onClick={() => void runEdition('inspect')}>
              Inspect Edition DAG
            </Button>
            <Button size="sm" variant="primary" icon={<Save size={13} />} disabled={editionBusy} onClick={() => void runEdition('record')}>
              Record Edition to Substrate
            </Button>
            <Button size="sm" variant="ghost" icon={<Trash2 size={13} />} disabled={editionBusy} onClick={() => void runEdition('forget')}>
              Forget Edition
            </Button>
          </div>
          {editionErr && <Badge tone="refuted">{editionErr}</Badge>}
        </section>
      </BentoCell>

      <BentoCell span={4}>
        <SheetCard
          title="Scenes & Cast"
          subtitle="Select a scene to edit its beats and knowledge continuity"
          icon={<BookOpen size={16} />}
          actions={
            <Button size="sm" variant="secondary" icon={<Plus size={13} />} onClick={addScene}>
              New Scene
            </Button>
          }
        >
          <div className={styles.rowBar}>
            {story.scenes.map((sc, idx) => (
              <Button
                key={sc.id}
                size="sm"
                variant={idx === sceneIdx ? 'primary' : 'ghost'}
                onClick={() => {
                  setSceneIdx(idx);
                  setBeatIdx(0);
                }}
              >
                {idx + 1}. {sc.title} ({sc.beats.length})
              </Button>
            ))}
          </div>
          <DataGrid
            label="Cast roster"
            rows={story.cast}
            rowKey={(c) => c.id}
            columns={[
              { key: 'name', label: 'Cast', render: (c) => <strong>{c.name}</strong> },
              { key: 'role', label: 'Role', render: (c) => <Badge>{c.role}</Badge> },
              { key: 'langs', label: 'Languages', render: (c) => <span>{c.languages.join(', ')}</span> },
            ]}
          />
          <DataGrid
            label="Tracked story facts"
            rows={story.facts}
            rowKey={(f) => f.id}
            columns={[
              { key: 'claim', label: 'Claim', render: (f) => <span><strong>{f.subject}</strong> {f.predicate} <strong>{f.target}</strong></span> },
              { key: 'truth', label: 'Status', render: (f) => <Badge tone={f.truth === 'True' ? 'confirmed' : f.truth === 'False' ? 'refuted' : 'contested'}>{f.truth}</Badge> },
            ]}
          />
        </SheetCard>
      </BentoCell>

      <BentoCell span={4}>
        <SheetCard
          title={`${activeScene.title} · Beats`}
          subtitle={activeScene.slug}
          icon={<Users size={16} />}
          actions={
            <Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={addBeat}>
              Add Beat
            </Button>
          }
        >
          <div className={styles.rowBar}>
            {activeScene.beats.map((b, idx) => (
              <Button key={b.id} size="sm" variant={idx === beatIdx ? 'primary' : 'secondary'} onClick={() => setBeatIdx(idx)}>
                #{idx + 1} {b.kind} · {actorName.get(b.actorId) ?? 'Narrator'}
              </Button>
            ))}
          </div>
          {activeBeat && (
            <>
              <div className={styles.rowBar}>
                <Select
                  aria-label="Beat kind"
                  value={activeBeat.kind}
                  onChange={(e) => updateBeat({ kind: e.target.value as StoryBeat['kind'] })}
                  options={[
                    { value: 'Dialogue', label: 'Dialogue' },
                    { value: 'Action', label: 'Action' },
                    { value: 'Thought', label: 'Thought' },
                    { value: 'Note', label: 'Note' },
                    { value: 'Disguise', label: 'Disguise' },
                  ]}
                />
                <Select
                  aria-label="Performer"
                  value={activeBeat.actorId}
                  onChange={(e) => updateBeat({ actorId: e.target.value })}
                  options={story.cast.map((c) => ({ value: c.id, label: c.name }))}
                />
                <Select
                  aria-label="Linked fact"
                  value={activeBeat.factId}
                  onChange={(e) => updateBeat({ factId: e.target.value })}
                  options={[
                    { value: '', label: 'No linked fact' },
                    ...story.facts.map((f) => ({ value: f.id, label: `${f.subject} ${f.predicate} ${f.target}` })),
                  ]}
                />
              </div>
              <Input aria-label="Beat language" placeholder="Language (e.g. English, French)" value={activeBeat.language} onChange={(e) => updateBeat({ language: e.target.value })} />
              <TextArea aria-label="Beat text" value={activeBeat.text} placeholder="Write dialogue or action…" onChange={(e) => updateBeat({ text: e.target.value })} />
              {activeBeat.readings.length > 0 && (
                <div className={styles.rowBar}>
                  {activeBeat.readings.map((r, i) => (
                    <Badge key={`${r.id}:${i}`} tone="accent">
                      {r.term} → {r.kind}: {r.label}
                    </Badge>
                  ))}
                </div>
              )}
            </>
          )}
        </SheetCard>
      </BentoCell>

      <BentoCell span={4}>
        <SheetCard
          title="Substrate Sense & Grammar Annotator"
          subtitle="Ground words in this beat against WordNet senses, UPOS, FrameNet, and ISO 639 via /v1/writer/choices"
          icon={<Search size={16} />}
        >
          <div className={styles.rowBar}>
            <Select
              aria-label="Annotation kind"
              value={choiceKind}
              onChange={(e) => setChoiceKind(e.target.value as WriterChoiceKind)}
              options={[
                { value: 'sense', label: 'WordNet Sense' },
                { value: 'language', label: 'ISO 639 Language' },
                { value: 'upos', label: 'Part of Speech (UPOS)' },
                { value: 'deprel', label: 'Dependency (UD)' },
                { value: 'fnframe', label: 'FrameNet Frame' },
                { value: 'vnrole', label: 'VerbNet Role' },
                { value: 'lexfile', label: 'Lexicographer File' },
              ]}
            />
          </div>
          <div className={styles.searchRow}>
            <div className={styles.searchInput}>
              <Input
                placeholder="Word or phrase to look up in substrate…"
                value={choiceTerm}
                onChange={(e) => setChoiceTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void lookupChoices();
                }}
              />
            </div>
            <Button variant="primary" size="sm" disabled={choiceBusy || !choiceTerm.trim()} onClick={() => void lookupChoices()}>
              {choiceBusy ? '…' : 'Lookup'}
            </Button>
          </div>
          {choices.length > 0 && (
            <DataGrid
              label="Substrate lexical choices"
              rows={choices.slice(0, 15)}
              rowKey={(c) => c.id}
              columns={[
                { key: 'label', label: 'Choice', render: (c) => <strong>{c.label}</strong> },
                { key: 'detail', label: 'Gloss', render: (c) => <span>{c.detail || '—'}</span> },
                {
                  key: 'attach',
                  label: 'Attach',
                  render: (c) => (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={!activeBeat}
                      onClick={() => {
                        if (!activeBeat) return;
                        updateBeat({
                          readings: [...activeBeat.readings, { term: choiceTerm.trim(), kind: choiceKind, id: c.id, label: c.label }],
                        });
                      }}
                    >
                      Attach
                    </Button>
                  ),
                },
              ]}
            />
          )}
        </SheetCard>
      </BentoCell>

      {editionRes && (
        <BentoCell span={12}>
          <SheetCard title="Edition Substrate Receipt" subtitle="Verified Merkle DAG roots and witness records returned by /v1/writer/editions">
            <div className={styles.rowBar}>
              <Badge tone={editionRes.verified ? 'confirmed' : 'contested'}>
                {editionRes.verified ? 'Edition Verified' : 'Unverified'}
              </Badge>
              <Badge tone="accent">{editionRes.ids.length} Merkle IDs</Badge>
              <Badge>{editionRes.records.length} attested records</Badge>
              {editionRes.editions[0]?.root && (
                <Button size="sm" variant="secondary" onClick={() => navigate(`/entity/${editionRes.editions[0]!.root}`)}>
                  Open Edition Character Sheet
                </Button>
              )}
            </div>
            <JsonInspector data={editionRes} label="Writer edition receipt" initialDepth={2} />
          </SheetCard>
        </BentoCell>
      )}
    </BentoGrid>
  );
}
