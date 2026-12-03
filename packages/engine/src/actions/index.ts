import type { ActionDef } from './common';
import type { ActionId } from '../core/types';
import { joinParty } from './join_party';
import { branchActivity } from './branch_activity';
import { meet } from './meet';
import { requestIntro } from './request_intro';
import { recruitMembers } from './recruit_members';
import { recruitActivists } from './recruit_activists';
import { fundraise } from './fundraise';
import { socialPost } from './social_post';
import { interview } from './interview';
import { takeStance } from './take_stance';
import { askEndorsement } from './ask_endorsement';
import { doFavor } from './do_favor';
import { callInFavor } from './call_in_favor';
import { investigate } from './investigate';
import { runForOffice } from './run_for_office';
import { rest } from './rest';
import { canvass } from './canvass';

export const ACTIONS: Record<ActionId, ActionDef> = {
  join_party: joinParty,
  branch_activity: branchActivity,
  meet,
  request_intro: requestIntro,
  recruit_members: recruitMembers,
  recruit_activists: recruitActivists,
  fundraise,
  social_post: socialPost,
  interview,
  take_stance: takeStance,
  ask_endorsement: askEndorsement,
  do_favor: doFavor,
  call_in_favor: callInFavor,
  investigate,
  run_for_office: runForOffice,
  rest,
  canvass,
};
export const ACTION_ORDER: ActionId[] = Object.keys(ACTIONS) as ActionId[];
export * from './common';
export { accessible, targetsFor, introOptions } from './access';
