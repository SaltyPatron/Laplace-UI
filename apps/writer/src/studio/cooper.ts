import { appendCooperLaterChapters } from './cooperPart2'
import { active, beat, blank, fact, scene, type Citation } from './story'

// These are authored readings of the cited documents. They do not create
// witnesses for the publisher, a laboratory or the people in a case.
const documents = {
  ticket: ['FBI · Plane ticket', 'https://www.fbi.gov/history/artifacts/d-b-cooper-plane-ticket'],
  case: [
    'FBI · D.B. Cooper Hijacking',
    'https://www.fbi.gov/history/cases-and-criminals/db-cooper-hijacking',
  ],
  update: [
    'FBI Seattle · Investigation update',
    'https://www.fbi.gov/contact-us/field-offices/seattle/news/press-releases/update-on-investigation-of-1971-hijacking-by-d.b.-cooper',
  ],
  circular: [
    'FBI Vault · Description circular',
    'https://vault.fbi.gov/D-B-Cooper%20/D.B.%20Cooper%20Part%2027#page=198',
  ],
  arrival: [
    'FBI Vault · Flight 305 airtel',
    'https://vault.fbi.gov/D-B-Cooper%20/D.B.%20Cooper%20Part%2008/at_download/file#page=22',
  ],
  cash: [
    'Scientific Reports · Diatoms and burial timelines',
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC7400570/',
  ],
  lab: [
    'Journal of Forensic Sciences · Automated particle analysis',
    'https://onlinelibrary.wiley.com/doi/full/10.1111/1556-4029.70372',
  ],
}
type Document = keyof typeof documents
const alias = 'D.B. Cooper',
  name = 'Dan Cooper',
  flight = 'Flight 305',
  tie = 'Black clip-on tie',
  ransom = 'Ransom money',
  find = 'Tena Bar bills',
  sample = 'Stub #675',
  study = '2024 knot scan',
  titanium = 'Pure titanium',
  file = 'NORJAK'
export function cooper() {
  const s = blank(
    'D.B. Cooper',
    'Investigation',
    'From the ticket counter to the microscope. Open Story timelines → Sources to follow an object across records. Selected documents, editorial paraphrases and unresolved questions.',
  )
  const c = active(s)
  c.name = 'Documentary record'
  c.scenes = []
  function chapter(title: string, slug: string) {
    const sc = scene(title, [])
    sc.slug = slug
    sc.beats = []
    c.scenes.push(sc)
  }
  function note(
    doc: Document,
    locator: string,
    subject: string,
    predicate: string,
    target: string,
    text: string,
    kind: Citation['kind'] = 'Record',
    excerpt = '',
    mode: 'Shows' | 'Denies' = 'Shows',
  ) {
    const [source, url] = documents[doc]
    const open = kind === 'Question' || kind === 'Interpretation'
    const f = {
      ...fact(),
      category: 'History',
      subject,
      predicate,
      target,
      source,
      truth: open ? ('Open' as const) : mode === 'Denies' ? ('False' as const) : ('True' as const),
      citation: { kind, url, locator, excerpt },
    }
    c.facts.push(f)
    c.scenes
      .at(-1)!
      .beats.push(beat(text, { mode, fact: f.id, kind: kind === 'Question' ? 'Note' : 'Action' }))
  }
  chapter('One ticket, two names', 'PORTLAND · 24 NOV 1971')
  note(
    'ticket',
    'Ticket caption',
    'One-way ticket',
    'bears the name',
    name,
    'The passenger pays cash at the Northwest Orient counter in Portland, Oregon. The destination is Seattle.',
    'Record',
    'under the name Dan Cooper',
  )
  note(
    'case',
    'Opening paragraphs',
    name,
    'buys passage on',
    flight,
    'On November 24, 1971, the passenger books Northwest Orient Flight 305.',
    'Record',
    'He used cash to buy a one-way ticket on Flight #305',
  )
  note(
    'case',
    'Final paragraphs · initials',
    name,
    'becomes known in the press as',
    alias,
    'The FBI attributes the initials to an apparent press error. A different man with those initials was questioned and excluded.',
  )
  note(
    'ticket',
    'Investigation history',
    alias,
    'is the subject of',
    file,
    'Investigators shorten Northwest Hijacking to NORJAK.',
  )
  note(
    'case',
    'Opening and closing paragraphs',
    alias,
    'has what verified',
    'legal name?',
    'Which record, if any, establishes the passenger’s legal name?',
    'Question',
  )
  chapter('An artist’s composite', 'DESCRIPTION CIRCULAR · FLIGHT 305')
  note(
    'circular',
    'Part 27 · p. 198 · appearance',
    alias,
    'is described as',
    'mid-forties',
    'The circular estimates height at 5 ft 10 in to 6 ft and weight at 170 to 180 pounds. These are estimates.',
    'Observation',
  )
  note(
    'circular',
    'Part 27 · p. 198 · hair and eyes',
    alias,
    'is described with',
    'dark hair',
    'The description gives dark hair parted on the left. Eye colour is tentative. Dark wraparound glasses appear later in the flight.',
    'Observation',
  )
  note(
    'circular',
    'Part 27 · p. 198 · voice',
    alias,
    'is reported to have',
    'a low voice',
    'The description gives no definite regional accent.',
    'Observation',
  )
  note(
    'circular',
    'Part 27 · p. 198 · characteristic',
    alias,
    'is reported to smoke',
    'Raleigh filter cigarettes',
    'A brand appears in the description alongside a dark suit, white shirt and narrow black tie.',
    'Observation',
  )
  note(
    'case',
    'Before takeoff',
    alias,
    'orders',
    'bourbon and soda',
    'Before departure, the passenger orders a drink.',
  )
  chapter('Two legs of a flight', 'PORTLAND → SEATTLE → RENO · 24 NOV 1971')
  note(
    'case',
    'In-flight account',
    flight,
    'has a demand for',
    ransom,
    'A flight attendant carries instructions to the captain. The case history gives the sum as $200,000 in twenties and records a request for four parachutes.',
  )
  note(
    'case',
    'Seattle exchange',
    ransom,
    'has a face value of',
    '$200,000',
    'At Seattle the passenger receives the money and parachutes. The crew releases 36 passengers.',
  )
  note(
    'ticket',
    'Departure from Seattle',
    flight,
    'is directed toward',
    'Mexico City',
    'Several crew members remain aboard for the next leg. Mexico City is the requested destination.',
  )
  note(
    'ticket',
    'Evening chronology',
    alias,
    'is reported to leave',
    flight,
    'The FBI places the jump shortly after 8 p.m. between Seattle and Reno, with the money.',
  )
  note(
    'arrival',
    'Part 08 · p. 22 · Reno arrival',
    flight,
    'lands at',
    'Reno',
    'At the Reno stop, the passenger and the ransom are missing from the aircraft.',
  )
  note(
    'case',
    'After the jump',
    alias,
    'has what',
    'fate after the flight?',
    'Where did he land, and did he survive? The flight record ends without either answer.',
    'Question',
  )
  chapter('The tie left behind', 'AIRCRAFT EVIDENCE · SEATTLE')
  note(
    'case',
    'Tie photograph',
    alias,
    'wore',
    tie,
    'The FBI identifies the black tie as a J.C. Penney tie. The particle study describes the clip-on knot.',
    'Record',
    'this black J.C. Penney tie',
  )
  note(
    'lab',
    'Introduction · fig. 1 and abstract',
    tie,
    'was left aboard',
    flight,
    'The paper describes the tie left in the aircraft and shows the knot in visible and ultraviolet light.',
  )
  note(
    'lab',
    '§5 · evidence history',
    tie,
    'is stored by',
    'FBI Seattle',
    'The authors describe earlier transfers to other FBI offices and a crime lab. They also note a 2001 removal for DNA testing.',
  )
  note(
    'case',
    'Tie photograph',
    tie,
    'yielded',
    'DNA sample',
    'The FBI reports recovering a sample from the tie. The caption gives no identification of its contributor.',
    'Record',
    'provided us with a DNA sample',
  )
  note(
    'case',
    'Tie photograph',
    'DNA sample',
    'came from which',
    'contributor?',
    'Whose DNA was recovered? Possession, wearing and biological contribution are separate questions.',
    'Question',
  )
  appendCooperLaterChapters(chapter, note)
  return s
}
