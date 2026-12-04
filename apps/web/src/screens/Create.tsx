import { useState } from 'react';
import {
  ARCHETYPES,
  TRAITS,
  SKILLS,
  defaultConfig,
  type ArchetypeId,
  type Axis,
  type Difficulty,
  type SkillId,
  type TraitId,
} from '@ipg/engine';
import { content, getPack } from '@ipg/content';
import { t } from '../i18n';
import { useStore } from '../store';

const POINTS = 20;
const AX: Axis[] = ['security', 'economy', 'religionState', 'judiciary'];
const DIFFS: Difficulty[] = ['easy', 'normal', 'hard', 'simulation'];

export function Create() {
  const newGame = useStore((s) => s.newGame);
  const go = useStore((s) => s.go);
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'m' | 'f'>('m');
  const [city, setCity] = useState(content.cities[0]!.id);
  const [arch, setArch] = useState<ArchetypeId>('student_chair');
  const [traits, setTraits] = useState<TraitId[]>(['charismatic', 'ambitious']);
  const [pts, setPts] = useState<Partial<Record<SkillId, number>>>({});
  const [ideo, setIdeo] = useState<Record<Axis, number>>({
    security: 0,
    economy: 0,
    religionState: 0,
    judiciary: 0,
  });
  const [startParty, setStartParty] = useState('');
  const [diff, setDiff] = useState<Difficulty>('normal');
  const [scenario, setScenario] = useState<'fictional' | 'israel2026'>('israel2026');
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const spent = Object.values(pts).reduce((a, b) => a + (b ?? 0), 0);
  const left = POINTS - spent;
  const toggleTrait = (id: TraitId): void =>
    setTraits((cur) =>
      cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < 2 ? [...cur, id] : cur,
    );
  const startOptions = (() => {
    const st = ARCHETYPES[arch].start;
    if (!st) return [];
    const needsPrimaries = st === 'branch_chair' || st === 'central_committee';
    return getPack(scenario).parties.filter(
      (p) => !p.closed && (!needsPrimaries || p.type === 'primaries'),
    );
  })();
  const startKey = startOptions.some((p) => p.key === startParty)
    ? startParty
    : (startOptions[0]?.key ?? '');
  const canNext =
    step === 1
      ? name.trim().length > 0
      : step === 2
        ? !ARCHETYPES[arch].start || startKey !== ''
      : step === 3
        ? traits.length === 2
        : step === 4
          ? left === 0
          : true;
  const start = (): void =>
    newGame(
      defaultConfig(seed, {
        name: name.trim(),
        gender,
        cityId: city,
        archetype: arch,
        ...(ARCHETYPES[arch].start ? { startPartyKey: startKey } : {}),
        traits: [traits[0]!, traits[1]!],
        skillPoints: pts,
        ideology: ideo,
        difficulty: diff,
        scenario,
      }),
    );
  const A = ARCHETYPES[arch];
  return (
    <main className="page narrow">
      <h1>{t('create.title')}</h1>
      <p className="muted">
        {t('create.step')} {step} {t('create.of')} 5 · {t(`create.s${step}`)}
      </p>
      {step === 1 && (
        <section className="stack">
          <label>
            {t('create.name')}
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
          </label>
          <fieldset>
            <legend>{t('create.gender')}</legend>
            <label className="inline">
              <input type="radio" checked={gender === 'm'} onChange={() => setGender('m')} />
              {t('create.male')}
            </label>
            <label className="inline">
              <input type="radio" checked={gender === 'f'} onChange={() => setGender('f')} />
              {t('create.female')}
            </label>
          </fieldset>
          <label>
            {t('create.city')}
            <select value={city} onChange={(e) => setCity(e.target.value)}>
              {content.cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </section>
      )}
      {step === 2 && (
        <section className="stack">
          {Object.values(ARCHETYPES).map((a) => (
            <button
              key={a.id}
              className={`card choice ${arch === a.id ? 'sel' : ''}`}
              onClick={() => setArch(a.id)}
              aria-pressed={arch === a.id}
            >
              <strong>{a.nameHe}</strong>
              <span className="good">
                {t('create.advantage')}: {a.advantageHe}
              </span>
              <span className="bad">
                {t('create.disadvantage')}: {a.disadvantageHe}
              </span>
              <span className="muted">
                {t('create.startMoney')}: {a.money.toLocaleString('he-IL')} ·{' '}
                {t('create.startActivists')}: {a.activists}
              </span>
            </button>
          ))}
          {startOptions.length > 0 && (
            <label className="stack">
              {t('create.startParty')}
              <select value={startKey} onChange={(e) => setStartParty(e.target.value)}>
                {startOptions.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.name}
                  </option>
                ))}
              </select>
              <span className="muted">{t('create.startPartyHint')}</span>
            </label>
          )}
        </section>
      )}
      {step === 3 && (
        <section className="stack">
          <p>
            {t('ui.pickTraits')} ({traits.length}/2)
          </p>
          {Object.values(TRAITS).map((tr) => (
            <button
              key={tr.id}
              className={`card choice ${traits.includes(tr.id) ? 'sel' : ''}`}
              onClick={() => toggleTrait(tr.id)}
              aria-pressed={traits.includes(tr.id)}
            >
              <strong>{tr.nameHe}</strong>
              <span className="muted">{tr.descHe}</span>
            </button>
          ))}
        </section>
      )}
      {step === 4 && (
        <section className="stack">
          <p>
            {t('create.pointsLeft')}: <strong>{left}</strong> / {POINTS}
          </p>
          {SKILLS.map((sk) => (
            <div key={sk} className="row">
              <span>
                {t(`ui.skills.${sk}`)}{' '}
                <span className="muted">({(A.skills[sk] ?? 0) + 50 + (pts[sk] ?? 0)})</span>
              </span>
              <span className="stepper">
                <button
                  className="btn"
                  aria-label="-"
                  disabled={(pts[sk] ?? 0) <= 0}
                  onClick={() => setPts({ ...pts, [sk]: (pts[sk] ?? 0) - 1 })}
                >
                  −
                </button>
                <output>{pts[sk] ?? 0}</output>
                <button
                  className="btn"
                  aria-label="+"
                  disabled={left <= 0}
                  onClick={() => setPts({ ...pts, [sk]: (pts[sk] ?? 0) + 1 })}
                >
                  +
                </button>
              </span>
            </div>
          ))}
        </section>
      )}
      {step === 5 && (
        <section className="stack">
          {AX.map((ax) => (
            <label key={ax}>
              {t(`ui.axes.${ax}`)}: <output>{ideo[ax]}</output>
              <input
                type="range"
                min={-100}
                max={100}
                step={5}
                value={ideo[ax]}
                onChange={(e) => setIdeo({ ...ideo, [ax]: Number(e.target.value) })}
              />
              <span className="scale muted">
                <span>{t('create.dovish')}</span>
                <span>{t('create.hawkish')}</span>
              </span>
            </label>
          ))}
          <label>
            {t('create.scenario')}
            <select
              value={scenario}
              onChange={(e) => setScenario(e.target.value as 'fictional' | 'israel2026')}
            >
              <option value="israel2026">{t('create.scenarioIsrael')}</option>
              <option value="fictional">{t('create.scenarioFictional')}</option>
            </select>
          </label>
          {scenario === 'israel2026' && <p className="note">{t('create.scenarioNote')}</p>}
          <label>
            {t('ui.diffHint')}
            <select value={diff} onChange={(e) => setDiff(e.target.value as Difficulty)}>
              {DIFFS.map((d) => (
                <option key={d} value={d}>
                  {t(`create.diff.${d}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('create.seed')}
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(Math.floor(Number(e.target.value)) || 0)}
            />
            <button
              className="btn"
              type="button"
              onClick={() => setSeed(Math.floor(Math.random() * 1e9))}
            >
              {t('create.randomSeed')}
            </button>
          </label>
          <p className="card">
            <strong>{name}</strong> · {A.nameHe} · {content.cities.find((c) => c.id === city)?.name}
          </p>
        </section>
      )}
      <nav className="row sticky">
        <button className="btn" onClick={() => (step === 1 ? go('start') : setStep(step - 1))}>
          {t('common.back')}
        </button>
        {step < 5 ? (
          <button className="btn primary" disabled={!canNext} onClick={() => setStep(step + 1)}>
            {t('common.next')}
          </button>
        ) : (
          <button className="btn primary" onClick={start}>
            {t('create.start')}
          </button>
        )}
      </nav>
    </main>
  );
}
