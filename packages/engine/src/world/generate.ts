import { content, getPack, type ScenarioId } from '@ipg/content';
import { newId } from '../core/ids';
import { createRng, streamFromKey, type Stream } from '../core/rng';
import { weekToDateISO } from '../core/clock';
import { AXES, ARCHETYPES, BALANCE, SKILLS } from '../rules/balance';
import { lawAt } from '../rules/electionLaw';
import type {
  ArchetypeId,
  Axis,
  Camp,
  Character,
  Difficulty,
  GameState,
  Id,
  LightMk,
  LoyaltyStyle,
  NpcGoal,
  Party,
  SegmentId,
  SkillId,
  TraitId,
  VoterSegment,
} from '../core/types';

export interface PlayerConfig {
  name: string;
  gender: 'm' | 'f';
  cityId: string;
  archetype: ArchetypeId;
  /** Party key for archetypes that start inside a party (D-037). */
  startPartyKey?: string;
  traits: [TraitId, TraitId];
  skillPoints: Partial<Record<SkillId, number>>;
  ideology: Record<Axis, number>;
  difficulty: Difficulty;
  seed: number;
  /** Content pack; default 'fictional' (D-029). */
  scenario?: ScenarioId;
  createdAt?: string;
}

export const SCHEMA_VERSION = 3;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const SEGS = content.segments.map((s) => s.id as SegmentId);
const zeroSeg = (): Record<SegmentId, number> =>
  Object.fromEntries(SEGS.map((s) => [s, 0])) as Record<SegmentId, number>;

function emptyResources(): Character['resources'] {
  return {
    tu: 0,
    energy: 80,
    money: 0,
    campaignFunds: 0,
    politicalCapital: 0,
    activists: 0,
    recruitedMembers: 0,
    employment: 'part',
  };
}

function emptyImage(): Character['publicImage'] {
  return { recognition: zeroSeg(), favorability: zeroSeg(), labels: [] };
}

function baseChar(id: Id, name: string, gender: 'm' | 'f', age: number, city: string): Character {
  return {
    id,
    name,
    gender,
    birthWeek: -Math.round(age * 52.1775),
    city,
    isPlayer: false,
    alive: true,
    active: true,
    traits: [],
    skills: Object.fromEntries(SKILLS.map((s) => [s, 40])) as Record<SkillId, number>,
    ideology: { security: 0, economy: 0, religionState: 0, judiciary: 0 },
    ambition: 50,
    loyaltyStyle: 'transactional',
    positions: [],
    resources: emptyResources(),
    publicImage: emptyImage(),
    goals: [],
    secrets: [],
    hidden: { integrity: 50, riskTolerance: 50 },
  };
}

export function nameFor(
  rng: Stream,
  segment: SegmentId,
  gender: 'm' | 'f',
  used: Set<string>,
): string {
  const group =
    content.names.groups[content.names.segmentGroup[segment] ?? 'general'] ??
    content.names.groups['general'];
  if (!group) throw new Error('names missing');
  for (let i = 0; i < 100; i++) {
    const n = `${rng.pick(gender === 'm' ? group.m : group.f)} ${rng.pick(group.last)}`;
    if (!used.has(n)) {
      used.add(n);
      return n;
    }
  }
  const n = `${rng.pick(group.m)} ${rng.pick(group.last)} ${used.size}`;
  used.add(n);
  return n;
}

function setImage(c: Character, rng: Stream, recog: number, spread: number): void {
  for (const s of SEGS) {
    c.publicImage.recognition[s] = clamp(Math.round(rng.normal(recog, spread)), 0, 100);
    c.publicImage.favorability[s] = clamp(Math.round(rng.normal(8, 18)), -100, 100);
  }
}

function ideologyAround(rng: Stream, base: Record<Axis, number>, sd: number): Record<Axis, number> {
  const out = {} as Record<Axis, number>;
  for (const a of AXES) out[a] = clamp(Math.round(base[a] + rng.normal(0, sd)), -100, 100);
  return out;
}

function genStyle(rng: Stream): LoyaltyStyle {
  return rng.weighted<LoyaltyStyle>([
    { item: 'loyal', weight: 35 },
    { item: 'transactional', weight: 45 },
    { item: 'ideological', weight: 20 },
  ]);
}

const TRAIT_IDS = Object.keys(content.names.groups).length
  ? ([
      'charismatic',
      'strategic',
      'statesmanlike',
      'ideological',
      'pragmatic',
      'ambitious',
      'suspicious',
      'compromiser',
      'stubborn',
      'communicator',
      'introvert',
      'opportunist',
    ] as TraitId[])
  : [];

export function hydrateLight(
  seed: number,
  light: LightMk,
  partyIdeology: Record<Axis, number>,
): Character {
  const rng = streamFromKey(seed, `hydrate:${light.id}`);
  const c = baseChar(light.id, light.name, light.gender, 40 + rng.int(0, 20), 'tel_aviv');
  for (const s of SKILLS) c.skills[s] = clamp(Math.round(rng.normal(45, 15)) + 15, 10, 90);
  c.ideology = ideologyAround(rng, partyIdeology, 12);
  c.ambition = rng.chance(0.4) ? rng.int(65, 95) : rng.int(20, 60);
  c.loyaltyStyle = genStyle(rng);
  c.partyId = light.partyId;
  c.traits = [rng.pick(TRAIT_IDS), rng.pick(TRAIT_IDS)];
  c.positions = [{ kind: 'mk', partyId: light.partyId, fromWeek: -52, listSlot: light.slot }];
  setImage(c, rng, 14, 6);
  c.hidden = { integrity: rng.int(20, 90), riskTolerance: rng.int(10, 90) };
  return c;
}

export function createGame(cfg: PlayerConfig): GameState {
  const pack = getPack(cfg.scenario ?? 'fictional');
  const rngState = { seed: cfg.seed >>> 0, cursors: {} as Record<string, number> };
  const rng = createRng(rngState);
  const ids = rng.fork('ids');
  const wr = rng.fork('world');
  const used = new Set<string>();
  for (const k of pack.characters) used.add(k.name);
  used.add(cfg.name);

  const law = lawAt(BALANCE.startDateISO);
  const city = content.cities.find((c) => c.id === cfg.cityId) ?? content.cities[0];
  if (!city) throw new Error('no cities');

  const state: GameState = {
    schemaVersion: SCHEMA_VERSION,
    meta: {
      createdAt: cfg.createdAt ?? '',
      difficulty: cfg.difficulty,
      lawVersionId: law.id,
      scenarioId: pack.id,
      startDateISO: BALANCE.startDateISO,
    },
    rng: rngState,
    clock: {
      week: 0,
      dateISO: BALANCE.startDateISO,
      electionWeek: BALANCE.electionWeek,
      primariesWeek: {},
    },
    playerId: '',
    characters: {},
    lightMks: {},
    parties: {},
    camps: {},
    relations: {},
    memories: {},
    favors: {},
    promises: {},
    quotes: {},
    segments: {} as Record<SegmentId, VoterSegment>,
    polls: [],
    elections: {},
    candidacies: [],
    activeEvents: {},
    pendingDecisions: {},
    eventCooldowns: {},
    news: [],
    log: [],
    flags: {},
    pollsters: [],
    outlets: [],
    done: false,
  };

  // Parties
  const partyId: Record<string, Id> = {};
  for (const p of pack.parties) partyId[p.key] = newId('pty', ids);
  for (const p of pack.parties) {
    const mix = zeroSeg();
    const raw = pack.memberMix[p.key] ?? {};
    for (const s of SEGS) mix[s] = raw[s] ?? 0;
    const party: Party = {
      id: partyId[p.key] as Id,
      key: p.key,
      name: p.name,
      shortName: p.shortName,
      color: p.color,
      ballotLetters: p.ballotLetters,
      type: p.type,
      leaderId: '',
      ideology: p.ideology,
      members: p.members,
      memberMix: mix,
      cohesion: 60,
      organization: 50,
      treasury: p.treasury,
      brand: p.brand,
      listRules: { ...p.listRules, reservedSlots: [...p.listRules.reservedSlots] },
      campIds: [],
      seatTarget: p.seatTarget,
      closed: p.closed,
      momentum: 0,
      epsilon: 0,
      ...(p.surplusPartner ? { surplusPartnerId: partyId[p.surplusPartner] as Id } : {}),
    };
    state.parties[party.id] = party;
  }

  // Segments
  for (const s of content.segments) {
    const sal = {} as Record<Axis, number>;
    for (const a of AXES) sal[a] = a === s.lead ? 0.4 : 0.2;
    const loyal: Record<Id, number> = {};
    for (const p of pack.parties) loyal[partyId[p.key] as Id] = pack.loyalty[s.id]?.[p.key] ?? 0;
    state.segments[s.id as SegmentId] = {
      id: s.id as SegmentId,
      label: s.label,
      share: s.share,
      baseTurnout: s.baseTurnout,
      ideology: s.ideology,
      salience: sal,
      partyLoyalty: loyal,
      mob: 0.3,
      spend: {},
      canvass: 0,
      mood: { economyAnxiety: 50, securityAnxiety: 50, antiEstablishment: 50 },
    };
  }

  // Key characters
  const keyId: Record<string, Id> = {};
  for (const k of pack.characters) keyId[k.key] = newId('chr', ids);
  const cityPick = (): string => (wr.pick(content.cities) as { id: string }).id;
  for (const k of pack.characters) {
    const party =
      k.party && k.party !== '@player' ? pack.parties.find((p) => p.key === k.party) : undefined;
    const c = baseChar(
      keyId[k.key] as Id,
      k.name,
      k.gender,
      k.age,
      k.playerCity ? city.id : cityPick(),
    );
    c.traits = k.traits as TraitId[];
    if (pack.id === 'israel2026' && k.key.startsWith('leader_')) c.real = true;
    c.loyaltyStyle = k.style;
    const boost = k.skill as SkillId;
    for (const s of SKILLS)
      c.skills[s] = clamp(Math.round(wr.normal(45, 8)) + (s === boost ? 25 : 0), 10, 95);
    c.ideology = party
      ? ideologyAround(wr, party.ideology, 8)
      : k.key === 'gadi_rosen'
        ? { security: 40, economy: 70, religionState: -10, judiciary: 30 }
        : ideologyAround(wr, { security: 0, economy: 0, religionState: -30, judiciary: -20 }, 15);
    c.ambition = k.traits.includes('ambitious') ? wr.int(75, 95) : wr.int(30, 70);
    c.hidden = { integrity: wr.int(30, 85), riskTolerance: wr.int(20, 80) };
    const goal: NpcGoal = k.slot
      ? { kind: k.goal as NpcGoal['kind'], slot: k.slot }
      : { kind: k.goal as NpcGoal['kind'] };
    c.goals = [goal];
    if (k.secret) c.secrets = [{ id: newId('sec', ids), text: k.secret }];
    c.resources.money = wr.int(20000, 200000);
    const isLeader = party && party.leader === k.key;
    const recog = isLeader
      ? 70
      : k.key === 'orit_sagi'
        ? 55
        : k.key === 'gadi_rosen'
          ? 30
          : k.age > 40 && party
            ? 35
            : 5;
    setImage(c, wr, recog, 8);
    if (party) {
      c.partyId = partyId[party.key] as Id;
      c.positions.push(
        isLeader
          ? { kind: 'party_leader', partyId: c.partyId, fromWeek: -470 }
          : k.branchChair
            ? { kind: 'branch_chair', partyId: c.partyId, branchCity: city.id, fromWeek: -200 }
            : party.type === 'primaries' && k.age > 30
              ? { kind: 'mk', partyId: c.partyId, fromWeek: -200 }
              : { kind: 'member', partyId: c.partyId, fromWeek: -100 },
      );
      if (isLeader) (state.parties[c.partyId] as Party).leaderId = c.id;
    }
    state.characters[c.id] = c;
  }
  for (const p of pack.parties) {
    const pt = state.parties[partyId[p.key] as Id] as Party;
    pt.leaderId = keyId[p.leader] as Id;
  }

  // Generated characters
  const genCount: Record<string, number> = {};
  const partySegs = (key: string): SegmentId[] => {
    const raw = pack.memberMix[key];
    if (raw) return Object.keys(raw) as SegmentId[];
    const loyal = content.segments
      .filter((s) => (pack.loyalty[s.id]?.[key] ?? 0) >= 1)
      .map((s) => s.id as SegmentId);
    return loyal.length ? loyal : SEGS;
  };
  const makeGen = (pKey: string, role: 'mk' | 'chair', slot: number): Character => {
    const pc = pack.parties.find((p) => p.key === pKey);
    if (!pc) throw new Error('party');
    const segs = partySegs(pKey);
    const seg = wr.pick(segs);
    const gender: 'm' | 'f' = wr.chance(0.45) ? 'f' : 'm';
    const name = nameFor(wr, seg, gender, used);
    const c = baseChar(
      newId('chr', ids),
      name,
      gender,
      role === 'mk' ? wr.int(38, 66) : wr.int(34, 60),
      role === 'chair' ? cityPick() : cityPick(),
    );
    c.partyId = partyId[pKey] as Id;
    for (const s of SKILLS)
      c.skills[s] = clamp(Math.round(wr.normal(45, 15)) + (role === 'mk' ? 15 : 0), 10, 90);
    c.ideology = ideologyAround(wr, pc.ideology, 12);
    c.ambition = wr.chance(0.4) ? wr.int(65, 95) : wr.int(20, 60);
    c.loyaltyStyle = genStyle(wr);
    c.traits = [wr.pick(TRAIT_IDS), wr.pick(TRAIT_IDS)].filter((t, i, a) => a.indexOf(t) === i);
    c.goals = [role === 'mk' ? { kind: 'keep_seat' } : { kind: 'become_branch_chair' }];
    setImage(c, wr, role === 'mk' ? 16 : 7, 6);
    c.hidden = { integrity: wr.int(20, 90), riskTolerance: wr.int(10, 90) };
    c.resources.money = wr.int(10000, 100000);
    c.positions.push(
      role === 'mk'
        ? { kind: 'mk', partyId: c.partyId, fromWeek: -150, listSlot: slot }
        : { kind: 'branch_chair', partyId: c.partyId, branchCity: c.city, fromWeek: -150 },
    );
    state.characters[c.id] = c;
    return c;
  };
  const mkSlotOf: Record<string, number> = {};
  const nextSlot = (pKey: string): number => {
    const used2 = Object.values(state.characters).filter(
      (c) => c.partyId === partyId[pKey] && c.positions.some((p) => p.kind === 'mk'),
    ).length;
    mkSlotOf[pKey] = (mkSlotOf[pKey] ?? 0) + 1;
    return used2 + mkSlotOf[pKey]!;
  };
  for (const p of pack.parties) {
    const spec = pack.generated[p.key] ?? { mks: 0, chairs: 0 };
    for (let i = 0; i < spec.mks; i++) {
      makeGen(p.key, 'mk', i + 2);
      genCount[p.key] = (genCount[p.key] ?? 0) + 1;
    }
    // The player's city needs a branch chair in every primaries party (Shalom serves metzuda).
    if (p.type === 'primaries' && p.key !== pack.mainKey) {
      const chair = makeGen(p.key, 'chair', 0);
      chair.city = city.id;
      const pos = chair.positions.find((x) => x.kind === 'branch_chair');
      if (pos) pos.branchCity = city.id;
      for (let i = 1; i < spec.chairs; i++) makeGen(p.key, 'chair', 0);
    } else {
      for (let i = 0; i < spec.chairs; i++) makeGen(p.key, 'chair', 0);
    }
  }
  void nextSlot;
  // Young activists in the player's city (mirror of the player is separate).
  for (let i = 0; i < 4; i++) {
    const gender: 'm' | 'f' = wr.chance(0.5) ? 'f' : 'm';
    const c = baseChar(
      newId('chr', ids),
      nameFor(wr, 'young_first_time', gender, used),
      gender,
      wr.int(20, 26),
      city.id,
    );
    c.ideology = ideologyAround(
      wr,
      { security: 20, economy: 10, religionState: -30, judiciary: -10 },
      20,
    );
    c.ambition = wr.int(30, 80);
    c.loyaltyStyle = genStyle(wr);
    c.traits = [wr.pick(TRAIT_IDS)];
    const pk = wr.pick(pack.youngKeys);
    c.partyId = partyId[pk] as Id;
    c.positions.push({
      kind: 'branch_activist',
      partyId: c.partyId,
      branchCity: city.id,
      fromWeek: -30,
    });
    c.goals = [{ kind: 'become_branch_chair' }];
    setImage(c, wr, 4, 3);
    state.characters[c.id] = c;
  }

  // Assign MK slots for characters holding the 'mk' position (stable order by id within party).
  for (const p of pack.parties) {
    const pid = partyId[p.key] as Id;
    const mks = Object.values(state.characters).filter(
      (c) =>
        c.partyId === pid && c.positions.some((x) => x.kind === 'mk' || x.kind === 'party_leader'),
    );
    mks.sort(
      (a, b) =>
        (a.positions.some((x) => x.kind === 'party_leader') ? -1 : 0) -
          (b.positions.some((x) => x.kind === 'party_leader') ? -1 : 0) || (a.id < b.id ? -1 : 1),
    );
    mks.forEach((c, i) => {
      const pos = c.positions.find((x) => x.kind === 'mk' || x.kind === 'party_leader');
      if (pos) pos.listSlot = i + 1;
    });
    // Light MK records for the rest of the seat count.
    const have = mks.length;
    const poolN = Math.max(p.seatTarget, pack.poolSize[p.key] ?? 0);
    for (let i = have; i < poolN; i++) {
      const gender: 'm' | 'f' = wr.chance(0.4) ? 'f' : 'm';
      const seg = wr.pick(partySegs(p.key));
      const l: LightMk = {
        id: newId('chr', ids),
        name: nameFor(wr, seg, gender, used),
        gender,
        partyId: pid,
        slot: i + 1,
      };
      state.lightMks[l.id] = l;
    }
  }

  // Camps
  for (const p of pack.parties) {
    const pt = state.parties[partyId[p.key] as Id] as Party;
    for (const cp of p.camps) {
      let leader: Id | undefined = keyId[cp.leader];
      if (cp.leader.startsWith('gen:')) {
        leader = Object.values(state.characters).find(
          (c) =>
            c.partyId === pt.id &&
            c.positions.some((x) => x.kind === 'mk') &&
            !c.campId &&
            !Object.values(state.camps).some((cm) => cm.leaderId === c.id),
        )?.id;
      }
      if (!leader) continue;
      const camp: Camp = {
        id: newId('cmp', ids),
        partyId: pt.id,
        name: cp.name,
        leaderId: leader,
        memberIds: [leader],
        strength: wr.int(40, 70),
        agenda: {},
      };
      state.camps[camp.id] = camp;
      pt.campIds.push(camp.id);
      (state.characters[leader] as Character).campId = camp.id;
    }
    // Distribute remaining party members into camps.
    const members = Object.values(state.characters).filter(
      (c) =>
        c.partyId === pt.id &&
        !c.campId &&
        !c.isPlayer &&
        c.positions.some((x) => x.kind !== 'party_leader'),
    );
    members.forEach((c, i) => {
      const camp = pt.campIds.length
        ? state.camps[pt.campIds[i % pt.campIds.length] as Id]
        : undefined;
      if (camp) {
        c.campId = camp.id;
        camp.memberIds.push(c.id);
      }
    });
    // Leaders' camps: the leader belongs to their own camp when present.
  }

  // Player
  const arch = ARCHETYPES[cfg.archetype];
  const pid = newId('chr', ids);
  const pl = baseChar(pid, cfg.name, cfg.gender, BALANCE.playerStartAge, city.id);
  pl.isPlayer = true;
  pl.archetype = cfg.archetype;
  pl.traits = [...cfg.traits];
  for (const s of SKILLS)
    pl.skills[s] = BALANCE.playerBaseSkill + (arch.skills[s] ?? 0) + (cfg.skillPoints[s] ?? 0);
  pl.ideology = { ...cfg.ideology };
  pl.ambition = 70;
  pl.resources = {
    tu: BALANCE.tu.base,
    energy: 80,
    money: arch.money,
    campaignFunds: 0,
    politicalCapital: arch.politicalCapital,
    activists: arch.activists,
    recruitedMembers: 0,
    employment: arch.employment,
  };
  for (const s of SEGS) {
    const inCity = city.mix[s] ?? 0;
    pl.publicImage.recognition[s] = Math.round(
      arch.recognitionAll +
        (arch.recognitionHome ? arch.recognitionHome * (inCity > 0 ? 1 : 0) : 0),
    );
  }
  if (arch.label) pl.publicImage.labels.push(arch.label);
  if (cfg.archetype === 'elite_unit')
    for (const s of SEGS)
      if (state.segments[s].salience.security >= 0.4) pl.publicImage.favorability[s] = 10;
  {
    const job =
      pl.resources.employment === 'full'
        ? BALANCE.tu.full
        : pl.resources.employment === 'part'
          ? BALANCE.tu.part
          : 0;
    pl.resources.tu = Math.max(
      BALANCE.tu.min,
      Math.min(BALANCE.tu.max, BALANCE.tu.base + (pl.traits.includes('ambitious') ? 1 : 0) - job),
    );
  }
  state.characters[pl.id] = pl;
  state.playerId = pl.id;
  if (arch.start) {
    const sp = Object.values(state.parties).find((x) => x.key === cfg.startPartyKey);
    if (!sp) throw new Error(`archetype ${arch.id} requires a valid startPartyKey`);
    if (sp.closed) throw new Error(`party ${sp.key} is closed to new members`);
    const needsPrimaries = arch.start === 'branch_chair' || arch.start === 'central_committee';
    if (needsPrimaries && sp.type !== 'primaries')
      throw new Error(`${arch.start} requires a primaries party`);
    pl.partyId = sp.id;
    const kind =
      arch.start === 'member'
        ? sp.type === 'primaries'
          ? 'member'
          : 'branch_activist'
        : arch.start;
    if (arch.start === 'branch_chair') {
      for (const c of Object.values(state.characters))
        for (const p of c.positions)
          if (
            c !== pl &&
            p.kind === 'branch_chair' &&
            p.partyId === sp.id &&
            p.branchCity === city.id &&
            p.toWeek === undefined
          )
            p.toWeek = -1;
    }
    pl.positions.push({ kind, partyId: sp.id, branchCity: city.id, fromWeek: 0 });
    const camp = sp.campIds.length ? state.camps[sp.campIds[0] as Id] : undefined;
    if (camp && !pl.campId) {
      pl.campId = camp.id;
      camp.memberIds.push(pl.id);
    }
  }

  // Alon: the mirror of the player (peer) — party set at join time.
  for (const c of Object.values(state.characters)) if (c.name === 'אלון מזרחי') c.city = city.id;

  // Pollsters & outlets
  const pollNames = ['מכון אופק', 'מכון מדד', 'מכון קול הציבור'];
  const pr = rng.fork('polls-init');
  state.pollsters = pollNames.map((name, i) => {
    const he: Record<Id, number> = {};
    for (const pt of Object.values(state.parties))
      he[pt.id] = Math.round((pr.next() * 2 - 1) * BALANCE.polls.houseMax * 10) / 10;
    return { id: `pol${i}`, name, houseEffect: he };
  });
  state.outlets = [
    { id: 'o1', name: 'הערוץ הלאומי', axis: 'security', lean: 30 },
    { id: 'o2', name: 'חדשות הבוקר', axis: 'judiciary', lean: -30 },
    { id: 'o3', name: 'כלכליסט היום', axis: 'economy', lean: 20 },
  ];

  // Calendar
  for (const p of Object.values(state.parties))
    if (p.type === 'primaries')
      state.clock.primariesWeek[p.id] = BALANCE.electionWeek - BALANCE.primariesLeadWeeks;
  state.clock.dateISO = weekToDateISO(BALANCE.startDateISO, 0);
  return state;
}
