import { useState } from 'react';
import { t, fmt } from '../i18n';
import { useStore } from '../store';
import { knownPeople, player, relOf } from '../selectors';
import { TRAITS, type GameState, type Id } from '@ipg/engine';

const ROLE: Record<string, string> = {
  party_leader: 'summary.pos.party_leader',
  mk: 'summary.pos.mk',
  party_list_candidate: 'summary.pos.party_list_candidate',
  branch_chair: 'summary.pos.branch_chair',
  central_committee: 'summary.pos.central_committee',
  branch_activist: 'summary.pos.branch_activist',
  member: 'summary.pos.member',
};
const roleOf = (s: GameState, id: Id): string => {
  const c = s.characters[id]!;
  const order = Object.keys(ROLE);
  const kinds = c.positions.filter((x) => x.toWeek === undefined).map((x) => x.kind as string);
  if (s.parties[c.partyId ?? '']?.leaderId === id) return t(ROLE['party_leader']!);
  const k = order.find((o) => kinds.includes(o));
  return k ? t(ROLE[k]!) : t('common.none');
};

export function Card({ id }: { id: Id }) {
  const s = useStore((x) => x.state)!;
  const { preset, selectChar } = useStore();
  const c = s.characters[id]!;
  const r = relOf(s, id);
  const info = r.information;
  const mems = Object.values(s.memories).filter(
    (m) => m.holderId === id && m.aboutId === s.playerId,
  );
  const owes = Object.values(s.favors).filter(
    (f) => !f.redeemed && f.debtorId === id && f.creditorId === s.playerId,
  ).length;
  const owed = Object.values(s.favors).filter(
    (f) => !f.redeemed && f.debtorId === s.playerId && f.creditorId === id,
  ).length;
  const promise = Object.values(s.promises).find(
    (p) => p.status === 'open' && p.promiseeId === id && p.promiserId === s.playerId,
  );
  return (
    <section className="stack">
      <button className="link" onClick={() => selectChar(null)}>
        {t('common.back')}
      </button>
      <div className="card">
        <h2>{c.name}</h2>
        <p>
          {roleOf(s, id)} · {s.parties[c.partyId ?? '']?.name ?? t('ui.noParties')}
        </p>
        <p className="muted">
          {t('char.age')}: {Math.floor((s.clock.week - c.birthWeek) / 52)} · {t('char.city')}:{' '}
          {s.characters[id]?.city}
        </p>
        {c.campId && (
          <p>
            {t('char.camp')}: {s.camps[c.campId]?.name}
          </p>
        )}
        <p className="muted">
          {t('char.level')}: {info} / 3
        </p>
      </div>
      <div className="card">
        <dl className="grid">
          <dt>{t('char.trust')}</dt>
          <dd>{fmt(r.trust)}</dd>
          <dt>{t('char.respect')}</dt>
          <dd>{fmt(r.respect)}</dd>
          <dt>{t('char.affinity')}</dt>
          <dd>{fmt(r.affinity)}</dd>
          <dt>{t('char.fear')}</dt>
          <dd>{fmt(r.fear)}</dd>
          <dt>{t('char.rivalry')}</dt>
          <dd>{fmt(r.rivalry)}</dd>
        </dl>
      </div>
      {info >= 2 ? (
        <div className="card">
          <p>
            {t('char.traits')}: {c.traits.map((x) => TRAITS[x].nameHe).join(', ')}
          </p>
          <p>
            {t('char.style')}: {t(`char.styles.${c.loyaltyStyle}`)}
          </p>
        </div>
      ) : (
        <p className="muted">{t('char.noAccess')}</p>
      )}
      {info >= 3 ? (
        <div className="card">
          <h3>{t('char.hidden')}</h3>
          <p>
            {t('char.integrity')}: {fmt(c.hidden.integrity)} · {t('char.risk')}:{' '}
            {fmt(c.hidden.riskTolerance)}
          </p>
        </div>
      ) : null}
      <div className="card">
        <h3>{t('char.memories')}</h3>
        {mems.length === 0 ? (
          <p className="muted">{t('char.noMemories')}</p>
        ) : (
          <ul className="list">
            {mems.map((m) => (
              <li key={m.id}>
                {t(`char.mem.${m.kind}`)}{' '}
                <span className="muted">
                  · {t('common.week')} {m.week}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="muted">
          {t('char.owesYou')}: {owes} · {t('char.youOwe')}: {owed}
        </p>
        {promise && (
          <p className="warn">
            {t('char.openPromise')}: {promise.text}
            {promise.dueWeek ? ` (${t('ui.promiseDue', { w: promise.dueWeek })})` : ''}
          </p>
        )}
      </div>
      <div className="row">
        <button className="btn" onClick={() => preset('meet', id)}>
          {t('char.quick')}: {t('ui.quick.meet')}
        </button>
        <button className="btn" onClick={() => preset('ask_endorsement', id)}>
          {t('ui.quick.endorse')}
        </button>
      </div>
    </section>
  );
}

export function People() {
  const s = useStore((x) => x.state)!;
  const { selectedChar, selectChar } = useStore();
  const [rel, setRel] = useState<'any' | 'ally' | 'rival'>('any');
  const [q, setQ] = useState('');
  if (selectedChar && s.characters[selectedChar]) return <Card id={selectedChar} />;
  const ids = knownPeople(s)
    .filter((id) => {
      const r = relOf(s, id);
      if (rel === 'ally' && r.trust + r.affinity < 60) return false;
      if (rel === 'rival' && r.rivalry < 30) return false;
      return !q || (s.characters[id]?.name ?? '').includes(q);
    })
    .sort((a, b) => (s.characters[a]!.name < s.characters[b]!.name ? -1 : 1));
  void player;
  return (
    <section className="stack">
      <h2>{t('people.title')}</h2>
      <input
        type="search"
        placeholder={t('common.search')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <select
        value={rel}
        aria-label={t('people.filterRel')}
        onChange={(e) => setRel(e.target.value as typeof rel)}
      >
        <option value="any">{t('people.rel.any')}</option>
        <option value="ally">{t('people.rel.ally')}</option>
        <option value="rival">{t('people.rel.rival')}</option>
      </select>
      {ids.length === 0 && <p className="muted">{t('people.empty')}</p>}
      <ul className="list">
        {ids.map((id) => {
          const c = s.characters[id]!;
          const r = relOf(s, id);
          return (
            <li key={id}>
              <button className="card row choice" onClick={() => selectChar(id)}>
                <span>
                  <strong>{c.name}</strong>
                  <br />
                  <span className="muted">
                    {roleOf(s, id)} · {s.parties[c.partyId ?? '']?.shortName ?? ''}
                  </span>
                </span>
                <span className="muted">
                  {t('ui.relLine', { t: Math.round(r.trust), r: Math.round(r.respect) })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
