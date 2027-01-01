import type { Citation } from './story'
export type CooperDoc = 'ticket' | 'case' | 'update' | 'circular' | 'arrival' | 'cash' | 'lab'
export type CooperChapterFn = (title: string, slug: string) => void
export type CooperNoteFn = (doc: CooperDoc, locator: string, subject: string, predicate: string, target: string, text: string, kind?: Citation['kind'], excerpt?: string, mode?: 'Shows' | 'Denies') => void
const alias = 'D.B. Cooper', name = 'Dan Cooper', flight = 'Flight 305', tie = 'Black clip-on tie', ransom = 'Ransom money', find = 'Tena Bar bills', sample = 'Stub #675', study = '2024 knot scan', titanium = 'Pure titanium', file = 'NORJAK'
export function appendCooperLaterChapters(chapter: CooperChapterFn, note: CooperNoteFn) {
  chapter('Three bundles', 'TENA BAR · 10 FEB 1980')
  note(
    'cash',
    'Introduction · fig. 1',
    find,
    'were found by',
    'Brian Ingram',
    'On February 10, 1980, Brian Ingram uncovers three deteriorated bundles along the Columbia River at Tena Bar.',
    'Record',
    'three bundles of twenty dollar bills',
  )
  note(
    'cash',
    'Introduction · fig. 1',
    find,
    'were buried at',
    'Tena Bar',
    'The authors place the discovery north of Portland on a Columbia River beach.',
  )
  note(
    'case',
    'Money photograph and 1980 discovery',
    find,
    'match serial numbers of',
    ransom,
    'The FBI connects the recovered twenties to the ransom through their serial numbers.',
  )
  note(
    'case',
    '1980 discovery',
    find,
    'total',
    '$5,800',
    'The FBI gives an exact total of $5,800. The diatom paper rounds the find to about $6,000.',
  )
  note(
    'cash',
    'Introduction · discovery',
    find,
    'are described approximately as',
    'about $6,000',
    'The paper describes three bundles. This is the same recovery as the FBI account.',
  )
  note(
    'cash',
    'Discussion · competing explanations',
    find,
    'reached the bank by what',
    'route?',
    'Who or what brought the money to the riverbank? No chain of possession follows from a serial number.',
    'Question',
  )
  chapter('A bill under glass', 'SCIENTIFIC REPORTS · 2020')
  note(
    'cash',
    'Abstract and fig. 1',
    find,
    'include',
    'Sampled bill',
    'The study examines material from a recovered twenty. Its diagram marks the sampled areas.',
    'Observation',
  )
  note(
    'cash',
    'Results and discussion',
    'Sampled bill',
    'carries',
    'Diatoms',
    'The authors report microscopic remains of algae on the banknote.',
    'Observation',
  )
  note(
    'cash',
    'Discussion · seasonal abundance',
    'Diatoms',
    'suggest',
    'warm-season immersion',
    'The authors favour immersion in warmer months before burial, separated in time from the November flight. This is an interpretation of one bill.',
    'Interpretation',
  )
  note(
    'cash',
    'Discussion · limits',
    'Sampled bill',
    'was immersed in which',
    'year?',
    'The proposed seasonal constraint supplies neither a calendar year nor a depositor.',
    'Question',
  )
  chapter('Two shards', 'TIE SAMPLES · 2008 AND 2016')
  note(
    'lab',
    '§2.1 · sampling',
    tie,
    'supplied',
    'Group 1 samples',
    'Adhesive sampling stubs lifted particles from several parts of the tie. The initial manual survey examined roughly 700 particles.',
  )
  note(
    'lab',
    '§4.1.1 · fig. 4',
    'Group 1 samples',
    'contained two shards of',
    titanium,
    'The manual search found two metallic titanium fragments. One showed stainless steel smeared into its surface.',
    'Observation',
    'two metallic shards of pure titanium metal',
  )
  note(
    'lab',
    '§4.1.1 · material comparison',
    titanium,
    'differs from',
    'alloyed SST titanium',
    'The authors distinguish the pure metal from the alloyed titanium used for Boeing’s supersonic transport project.',
  )
  note(
    'lab',
    '§4.1.1 · occupational speculation',
    titanium,
    'identifies which',
    'employer?',
    'Can the shards identify a Boeing employee? No employment record links this trace to a named person.',
    'Question',
  )
  note(
    'lab',
    '§2.2 · automated analysis',
    tie,
    'supplied material for',
    '2016 survey',
    'The first automated survey produced about 110,000 spectra from ten stubs. Relocating specific particles proved difficult.',
  )
  note(
    'lab',
    '§4.1.1 · comparison',
    '2016 survey',
    'confirmed additional particles of',
    titanium,
    'Neither automated survey added a definite titanium metal particle to the two manual finds.',
    'Observation',
    '',
    'Denies',
  )
  chapter('What the rescan changed', 'KNOT SAMPLE · 2024')
  note(
    'lab',
    '§2.3 · reanalysis',
    tie,
    'supplied',
    sample,
    'One sampling stub comes from the centre of the knot. Its number is 675.',
  )
  note(
    'lab',
    '§2.3 and fig. 1',
    sample,
    'was examined in',
    study,
    'The later scan covers one stub and locates about 180,000 particles. Its sensitivity and sample area differ from the earlier survey.',
  )
  note(
    'lab',
    '§4.1.1',
    study,
    'confirmed additional particles of',
    titanium,
    'The absence of further confirmed metal in the new scan leaves the earlier observation in the record.',
    'Observation',
    '',
    'Denies',
  )
  note(
    'lab',
    '§4.1.2',
    '2016 survey',
    'flagged three possible',
    'Titanium–antimony particles',
    'The earlier spectra prompted comparison with a patent. The original candidates could not be relocated.',
    'Observation',
  )
  note(
    'lab',
    '§4.1.2 · fig. 5',
    study,
    'flagged 17',
    'Titanium–antimony particles',
    'Twelve of 17 candidates were relocated and studied more closely. A combined signal could come from adjacent particles.',
    'Observation',
  )
  note(
    'lab',
    '§4.1.2 · fig. 5',
    'Titanium–antimony particles',
    'established the presence of',
    'a metallic Ti–Sb alloy',
    'Closer study established no unequivocal metallic alloy. One apparent match was an aggregate of separate particles.',
    'Observation',
    '',
    'Denies',
  )
  note(
    'lab',
    '§4.1.3 · fig. 6',
    study,
    'also found',
    'gold–palladium particles',
    'The researchers report a range of compositions and discuss why a familiar jewellery source fits poorly.',
    'Observation',
  )
  note(
    'lab',
    '§4.1.4',
    study,
    'also found',
    'five mercury–silver particles',
    'The compositions differed across the five particles. A single origin was not established.',
    'Observation',
  )
  note(
    'lab',
    '§4.1.5',
    study,
    'also found',
    'one uranium-bearing particle',
    'The authors favour a natural mineral explanation. A subsequent survey of the stubs detected no radioactivity.',
    'Observation',
  )
  note(
    'lab',
    '§4.1.6',
    study,
    'confirmed',
    'tungsten–cobalt metal',
    'One particle examined in the rescan was unequivocally metallic. Its major components were tungsten and cobalt.',
    'Observation',
  )
  note(
    'lab',
    'Fig. 7 · mineral analysis',
    study,
    'mapped',
    'aluminosilicates',
    'The paper maps silicon and aluminium proportions in about 74,800 particles. Exact mineral phases remain uncertain.',
    'Observation',
  )
  chapter('From dust to biography', 'INTERPRETATION · LIMITS OF THE SAMPLE')
  note(
    'lab',
    '§5 · conclusions',
    tie,
    'may carry',
    'material transferred by handling',
    'The authors discuss transfer from fingers, environmental settling and possible later contamination. The time of deposition is unknown.',
    'Interpretation',
  )
  note(
    'lab',
    '§5 · conclusions',
    study,
    'suggests possible links with',
    'industrial environments',
    'The paper proposes possible associations with specialty metals or industrial facilities. No one workplace follows from these materials.',
    'Interpretation',
  )
  note(
    'lab',
    '§5 · limits',
    tie,
    'was exposed to particles by which',
    'wearer or handler?',
    'Which traces predate the flight, and who deposited them?',
    'Question',
  )
  chapter('An investigation changes course', 'NORJAK · 1976 TO 2016')
  note(
    'case',
    'Five-year review',
    file,
    'considered',
    'over 800 suspects',
    'By the fifth anniversary the FBI says it had eliminated all but about two dozen of the people considered.',
  )
  note(
    'case',
    'Exclusions',
    file,
    'ruled out',
    'Richard McCoy',
    'The FBI excluded McCoy, citing differences from two flight attendants’ descriptions among its reasons.',
  )
  note(
    'update',
    'Announcement dated July 12, 2016',
    file,
    'had resources redirected on',
    'July 8, 2016',
    'Seattle announces the change on July 12. The effective date was four days earlier.',
  )
  note(
    'update',
    'Closing paragraph',
    file,
    'remains open to',
    'specific physical evidence',
    'The release ends active investigation and invites physical evidence concerning the money or parachutes. It names no culprit.',
  )
}
