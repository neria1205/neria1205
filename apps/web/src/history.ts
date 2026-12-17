import { ACTIONS, type Command } from '@ipg/engine';
import { t } from './i18n';

export interface WeekEntry {
  week: number;
  startIdx: number;
  labels: string[];
}

/** One entry per game week: the commands issued in it and the command count at its start (a replay checkpoint). */
export function weekCheckpoints(commands: Command[]): WeekEntry[] {
  const out: WeekEntry[] = [];
  let cur: WeekEntry = { week: 0, startIdx: 0, labels: [] };
  commands.forEach((c, i) => {
    if (c.type === 'END_WEEK') {
      out.push(cur);
      cur = { week: cur.week + 1, startIdx: i + 1, labels: [] };
    } else if (c.type === 'PLAYER_ACTION') cur.labels.push(ACTIONS[c.actionId].labelHe);
    else if (c.type === 'RESOLVE_DECISION') cur.labels.push(t('history.decision'));
    else cur.labels.push(t('actions.internalPoll'));
  });
  return out;
}
