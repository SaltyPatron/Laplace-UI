import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Crown, FlaskConical, Play, Search, Swords, Trophy } from 'lucide-react';
import { chessApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, SheetCard, StateFrame } from '@laplace/ui';
import styles from './ChessPages.module.css';

const COHORTS = [
  { id: 'open', label: 'World Open' },
  { id: 'women', label: 'Top Women' },
  { id: 'juniors', label: 'Top Juniors' },
  { id: 'men_rapid', label: 'Rapid' },
  { id: 'men_blitz', label: 'Blitz' },
];

const TITLES = [
  { id: '', label: 'All Titles' },
  { id: 'GM', label: 'GM' },
  { id: 'WGM', label: 'WGM' },
  { id: 'IM', label: 'IM' },
  { id: 'WIM', label: 'WIM' },
  { id: 'FM', label: 'FM' },
  { id: 'CM', label: 'CM' },
];

export function ChessHomePage() {
  const navigate = useNavigate();
  const [cohort, setCohort] = useState('open');
  const [title, setTitle] = useState('GM');
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [spotlightName, setSpotlightName] = useState('Hikaru');

  const leaders = useResource({
    key: `chess:fide-leaders:${cohort}:${title}`,
    read: (s) => chessApi.fideLeaders({ cohort, title: title || undefined, limit: 50 }, { signal: s }),
    isEmpty: (d) => (d.items?.length ?? 0) === 0,
  });

  const recorded = useResource({
    key: `chess:recorded:${search}`,
    read: (s) => chessApi.searchPlayers(search, 30, 0, { signal: s }),
    isEmpty: (d) => (d.players?.length ?? 0) === 0,
  });

  const spotlight = useResource({
    key: `chess:spotlight:${spotlightName}`,
    read: (s) => chessApi.player(spotlightName, 8, 0, { signal: s }),
  });

  const fideRows = leaders.data?.items ?? [];
  const recordedRows = recorded.data?.players ?? [];
  const spotlightGames = spotlight.data?.games ?? [];

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <section className={styles.hero} aria-label="Laplace Chess">
          <div className={styles.heroTop}>
            <div>
              <h1 className={styles.heroTitle}>Laplace Chess</h1>
              <p className={styles.heroSub}>
                World FIDE ratings, Grandmaster &amp; International Master rosters, recorded tournament archives,
                Syzygy tablebases, and grounded engine play — all addressed as Merkle trajectories.
              </p>
            </div>
            <div className={styles.actions}>
              <Button variant="primary" icon={<Play size={15} />} onClick={() => navigate('/chess/play')}>
                Play vs Laplace
              </Button>
              <Button variant="secondary" icon={<Swords size={15} />} onClick={() => navigate('/chess/laplace')}>
                Laplace Games
              </Button>
              <Button variant="secondary" icon={<FlaskConical size={15} />} onClick={() => navigate('/chess/lab')}>
                Chess Lab
              </Button>
            </div>
          </div>

          <div className={styles.searchRow}>
            <div className={styles.searchGrow}>
              <Input
                type="search"
                aria-label="Search chess players"
                placeholder="Find any player (Carlsen, Hikaru, Firouzja, Naroditsky, Kasparov)…"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setSearch(draft.trim());
                }}
              />
            </div>
            <Button variant="primary" icon={<Search size={15} />} onClick={() => setSearch(draft.trim())}>
              Search Players
            </Button>
            {search && (
              <Button variant="ghost" onClick={() => { setDraft(''); setSearch(''); }}>
                Clear
              </Button>
            )}
          </div>

          <div className={styles.kpiGrid}>
            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Recorded Players</span>
              <span className={styles.kpiValue}>
                {recorded.data?.total != null ? recorded.data.total.toLocaleString() : '—'}
              </span>
            </div>
            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>World #1 ({cohort})</span>
              <span className={styles.kpiValue}>{fideRows[0]?.name?.split(',')[0] ?? '—'}</span>
            </div>
            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Top Rating</span>
              <span className={styles.kpiValue}>
                {fideRows[0]?.standard ?? fideRows[0]?.rapid ?? fideRows[0]?.blitz ?? '—'}
              </span>
            </div>
            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Active Filter</span>
              <span className={styles.kpiValue}>{title || 'All'} · {cohort}</span>
            </div>
          </div>
        </section>
      </BentoCell>

      <BentoCell span={12}>
        <SheetCard
          title="FIDE World Leaderboards &amp; Title Rosters"
          subtitle="Live from FIDE rating estate · Switch cohorts or filter GM / WGM / IM / WIM / FM / CM"
          icon={<Trophy size={16} />}
        >
          <div className={styles.filterBar}>
            <div className={styles.filterGroup} role="group" aria-label="Rating list cohort">
              {COHORTS.map((c) => (
                <Button key={c.id} size="sm" variant={cohort === c.id ? 'primary' : 'secondary'} onClick={() => setCohort(c.id)}>
                  {c.label}
                </Button>
              ))}
            </div>
            <span className={styles.divider} aria-hidden="true" />
            <div className={styles.filterGroup} role="group" aria-label="FIDE title filter">
              {TITLES.map((t) => (
                <Button key={t.id || 'all'} size="sm" variant={title === t.id ? 'primary' : 'ghost'} onClick={() => setTitle(t.id)}>
                  {t.label}
                </Button>
              ))}
            </div>
          </div>

          <StateFrame
            status={leaders.status}
            error={leaders.error}
            emptyMessage="No FIDE players matched that cohort and title filter."
            onRetry={() => leaders.reload()}
          >
            <DataGrid
              label="FIDE world leaderboard"
              rows={fideRows}
              rowKey={(r) => r.fide_id}
              columns={[
                { key: 'rank', label: '#', sortable: true, sortValue: (r) => r.rank ?? 9999, render: (r) => <span className={styles.mono}>{r.rank ?? '—'}</span> },
                { key: 'title', label: 'Title', render: (r) => (r.title ? <Badge tone="accent">{r.title}</Badge> : '—') },
                {
                  key: 'name',
                  label: 'Player',
                  sortable: true,
                  sortValue: (r) => r.name,
                  render: (r) => {
                    const target = r.chesscom || r.lichess || r.name;
                    return (
                      <Link className={styles.playerLink} to={`/chess/players/${encodeURIComponent(target)}`}>
                        {r.name}
                      </Link>
                    );
                  },
                },
                { key: 'federation', label: 'Fed', sortable: true, sortValue: (r) => r.federation ?? '', render: (r) => (r.federation ? <Badge>{r.federation}</Badge> : '—') },
                { key: 'standard', label: 'Classical', sortable: true, sortValue: (r) => r.standard ?? 0, render: (r) => <span className={styles.mono}>{r.standard ?? '—'}</span> },
                { key: 'rapid', label: 'Rapid', sortable: true, sortValue: (r) => r.rapid ?? 0, render: (r) => <span className={styles.mono}>{r.rapid ?? '—'}</span> },
                { key: 'blitz', label: 'Blitz', sortable: true, sortValue: (r) => r.blitz ?? 0, render: (r) => <span className={styles.mono}>{r.blitz ?? '—'}</span> },
                {
                  key: 'accounts',
                  label: 'Linked Handles',
                  render: (r) => (
                    <span className={styles.actions}>
                      {r.chesscom && (
                        <Link to={`/chess/players/${encodeURIComponent(r.chesscom)}`}>
                          <Badge tone="confirmed">Chess.com: {r.chesscom}</Badge>
                        </Link>
                      )}
                      {r.lichess && (
                        <Link to={`/chess/players/${encodeURIComponent(r.lichess)}`}>
                          <Badge tone="structural">Lichess: {r.lichess}</Badge>
                        </Link>
                      )}
                      {!r.chesscom && !r.lichess && '—'}
                    </span>
                  ),
                },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={7}>
        <SheetCard
          title={search ? `Recorded Players matching “${search}”` : 'Most Recorded Players in Substrate'}
          subtitle="Click any player to open their full Career Sheet, Elo progression, and games"
          icon={<Crown size={16} />}
          coverage={
            recorded.data
              ? { loaded: recordedRows.length, total: recorded.data.total ?? null, truncated: Boolean(recorded.data.truncated) }
              : null
          }
        >
          <StateFrame status={recorded.status} error={recorded.error} emptyMessage="No recorded players matched." onRetry={() => recorded.reload()}>
            <DataGrid
              label="Recorded players"
              rows={recordedRows}
              rowKey={(r) => r.name}
              columns={[
                {
                  key: 'name',
                  label: 'Player',
                  sortable: true,
                  sortValue: (r) => r.name,
                  render: (r) => (
                    <Link className={styles.playerLink} to={`/chess/players/${encodeURIComponent(r.name)}`}>
                      {r.name}
                    </Link>
                  ),
                },
                { key: 'title', label: 'Title', render: (r) => (r.title ? <Badge tone="accent">{r.title}</Badge> : '—') },
                { key: 'games', label: 'Games', sortable: true, sortValue: (r) => r.games, render: (r) => <span className={styles.mono}>{r.games.toLocaleString()}</span> },
                {
                  key: 'preview',
                  label: 'Spotlight',
                  render: (r) => (
                    <Button size="sm" variant={spotlightName === r.name ? 'primary' : 'ghost'} onClick={() => setSpotlightName(r.name)}>
                      Games
                    </Button>
                  ),
                },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={5}>
        <SheetCard
          title={`Top Games · ${spotlightName}`}
          subtitle="Click any game to launch the interactive SAN board replay"
          icon={<Swords size={16} />}
          actions={
            <Link to={`/chess/players/${encodeURIComponent(spotlightName)}`}>
              <Button size="sm" variant="secondary">
                Career Sheet
              </Button>
            </Link>
          }
        >
          <div className={styles.filterBar}>
            {['Hikaru', 'Firouzja2003', 'DanielNaroditsky', 'wonderfultime'].map((p) => (
              <Button key={p} size="sm" variant={spotlightName === p ? 'primary' : 'ghost'} onClick={() => setSpotlightName(p)}>
                {p}
              </Button>
            ))}
          </div>
          <StateFrame status={spotlight.status} error={spotlight.error} emptyMessage="No recorded games for this player." onRetry={() => spotlight.reload()}>
            <div className={styles.gameCardList}>
              {spotlightGames.map((g) => (
                <Link key={g.id} to={`/chess/games/${g.id}`} className={styles.gameCard}>
                  <div>
                    <strong>
                      {g.white} vs {g.black}
                    </strong>
                    <div className={styles.gameMeta}>
                      {g.eco && <Badge tone="accent">{g.eco}</Badge>}
                      {g.date && <span>{g.date}</span>}
                      {g.event && <span>· {g.event}</span>}
                    </div>
                  </div>
                  <Badge tone="confirmed">{g.result ?? '*'}</Badge>
                </Link>
              ))}
            </div>
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
