# 03 — Characters, Relationships and Roster

## Character model
```ts
Person {
  id, name, birthYear, gender, origin, region
  isReal: boolean
  background: 'military' | 'academia' | 'local_gov' | 'media' | 'business' | 'activism' | 'religious' | 'law' | 'other'
  ideology: { security, economy, religionState, judiciary }   // each axis -100..+100
  traits: { charisma, ambition, intelligence, experience, negotiation, media,
            leadership, integrity, loyalty, riskTolerance, ideologicalCommitment, strategy } // 0..100
  ambitions: Ambition[]          // e.g. { type: 'PORTFOLIO', target: 'finance', priority }
  reputation, publicSupport, scandalRisk, resources
  partyId | null, role
  memory: Memory[]               // see below
  knowledge: KnowledgeSet        // what this character knows (incomplete information)
  autonomy: 'AUTONOMOUS' | 'DIRECTED' | 'PLAYER_CONTROLLED'
}
```

## Relationships
These are directed and weighted (-100 to +100), with types: friendship, cooperation, alliance, rivalry, hostility, mentorship, dependency, family, ideological partnership, betrayal. They change through actions and decay slowly over time, at a rate set in `config/relationships.json`.

## Memory
Characters remember significant events, such as a denied appointment, a broken promise, a public attack, a favor, a betrayal or a successful deal. Each memory has a weight and a decay rate. Memories feed into AI scoring. Characters only know what they plausibly learned (incomplete information).

## AI decision-making
- Each week, each active character scores candidate actions: `score = Σ weight_i × factor_i` over ambitions, ideology, loyalty, relationships, resources, risk, opportunity and memories.
- Top-k selection uses the seeded PRNG to break ties and add controlled variety.
- Every important decision stores a `reason` string. For example: "Defected because passed over for Finance + rivalry with leader".
- For performance, only "active" characters (MKs, ministers, leaders, mayors of large cities, key journalists) run full AI weekly. Minor characters run monthly or are aggregated.

## Lifecycle
Characters age, retire, die of natural causes (off-screen, handled respectfully), and enter politics from the talent pipeline: military, local government, academia, media, protest movements, business. A generator creates new fictional characters with realistic distributions.

## Roster modes (chosen at New Game)
1. **Real:** parties and MKs based on the current Knesset (from `data/roster_real.json`).
2. **Fictional:** all characters and parties are generated.
3. **Mixed:** starts real. Real characters age out and retire, and fictional ones gradually replace them.

## Real-person rules (mandatory)
- A persistent disclaimer appears on the Home screen and on every real character's card: **"המשחק סאטירי ובדיוני. כל מה שהדמויות עושות ואומרות במשחק אינו מייצג את האנשים האמיתיים."**
- For real people, the narrative layer and the event generator must **not** generate criminal acts, sexual content, racist statements, violence, health conditions or deaths. Scandals involving real people stay generic and political (for example a "coalition dispute" or a "controversial statement on policy").
- Real data lives only in `data/roster_real.json` and must be easy to update. Anything not verified gets `"verified": false`. Never invent biographical facts.
- The player can turn real characters into fictional ones (rename) in Architect mode.
