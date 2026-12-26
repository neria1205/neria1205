import { chargePools, scaleDifficulty } from './pools61'
import { recruitSupport } from './govstance'
import { liveOpen, liveMove, liveNext, liveClose } from './live61'
import { arcChoose, startChallenge } from './arcs61'
import { nemesisAnswer, counterRespond, leakToJournalist, takeAdvice, factionPost, chooseAspiration, answerDebate, conveneSpecialSession, recordAlloc, assertPlenumOpen, redLineCheck } from './extras61'
import { partyAct } from './party61'
import { joinBill, citizenChannel, committeeAct as knCommitteeAct } from './knesset61'
import { recordPromiseAct } from './phase2'
import { parseBiographyTraits } from './biographyTraits'
import { fieldAct } from './field61'
import { holdHearing, persuadeMember } from './committee61'
import { chargeDirectorAction, directorAct, endDirectorMonth, startDirector } from './director'
import { autoElection, confirmNight, electionAct, endElectionMonth, finalize, formationAct, formationEnd, getEl, syncElection } from './dirElection'
import { nationAct, NATION_ACTIONS } from './nation'
import { scheduleConsequence } from './phase1'
import { socialAction, visitAction } from './social'
import { listAction, recruitContactAction } from './partylist'
import { decideDilemma } from './clocks'
import { setDelegation } from './delegation'
import { decide } from './decision'
import { lobbyAction, foundLobby, conveneLobby } from './lobby'
import { proposeSpecial, setDemand, accelerate, bury, emergency } from './special61'
import { Rng } from './rng'
import { tourModifier, missionAction, feedReply, briefAction } from './missions61'
import { REAL_OUTLETS } from '../data/realMedia'
import { outsideAction } from './outside'
import { assertGovern } from './access'
import { legalSplitAction } from './legalSplit'
import { z } from 'zod'
import type { GameState, LogEntry } from '../types'
import { GameError } from '../types'
import { advanceTurn } from './turn'
import { careerAct, startCareer, type CareerActionId } from './career'
import { formationBroad, formationOffer } from './formation61'
import { cabinetPull, cabinetVote, coalitionFunds, customDecision, dilemmaChoice, domainAction, financeLever, officialVisit, pressGovernor, reconcile, replaceMinister, resignPM, setSize, submitProposal, takeOver } from './cabinet24'
import { pullLever } from './ministryDesk'
import { allyAction, ALLY_ACTS } from './allies'
import { pressConference } from './pressconf'
import { playerRunsBudget, submitBudget } from './budget'
import { decideInbox, counterInbox } from './inbox'
import { startElectionDebate, answerDebateRound } from './debate'
import { decideCrisis, architectCrisisTrigger } from './emergencyCabinet'
import { pickAspiration } from './aspirations'
import { respondLeak } from './realism4'
import { setDemand as setBudgetDemand, setCycle, toggleReform } from './realism3'
import { recsAuto, recsEnd, recsOffer, recsRefuse } from './recs'
import { partnerAccept, partnerRequest, partnerWalk } from './negotiation'
import { foundMovement, leaderAction, movementAct, movementToParty, movementJoin, MOVE_ACTS } from './movement'
import { openRoom, meetingTurn, endRoom, MeetingTurnSchema } from './meetingroom'
import { brewAction, campAction, crmAction, delegatePledge, recruitAction } from './phase67'
import { constructiveNoConfidence, dissolveKnesset } from './govchange'
import { setGovStance, compromiseBill, declareFreeVote, norwegianResign } from './realism1'
import { analyzeBill, coSponsor, committeeAct, filePetition, requestPairing, requestRollCall } from './law61'
import { declareVote, editBill, filibusterBill, stepBill, writeBill } from './bills61'
import { publicAction } from './publicact'
import { meet } from './meetings'
import { giveSpeech } from './speech61'
import { meetActivist } from './activists61'
import { settleMine } from './pledges'
import { career61Act, endMonth, startCareer61 } from './career61'
import { architectRecordAdd, architectRecordRemove, architectOp, enterArchitect, exitArchitect } from './architect'
import { logEvent } from './log'
import { strengthenCoalition } from './strengthen'
import { proposalAct, proposeFromTurn } from './aiproposal'
import { clearConversation, forgetMemory, recordTurn, retryReply } from './aichat'
import { isSafe } from './safety'
import { clone } from '../utils/misc'

/** Every state change made through the new pipeline is a serializable, Zod-validated Action. */
export const ActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ADVANCE_WEEK') }),
  z.object({ type: z.literal('CAREER_START'), name: z.string().min(2).max(40) }),
  z.object({ type: z.literal('ARCHITECT_ENTER') }),
  z.object({ type: z.literal('ARCHITECT_EXIT'), resume: z.boolean() }),
  z.object({ type: z.literal('ARCHITECT_OP'), operation: z.unknown() }),
  z.object({ type: z.literal('DIRECTOR_START') }),
  z.object({ type: z.literal('DIRECTOR_ACT'), act: z.string().min(2).max(30), target: z.string().max(60).optional() }),
  z.object({ type: z.literal('DIRECTOR_END_MONTH') }),
  z.object({ type: z.literal('DIRECTOR_ADVANCED'), on: z.boolean() }),
  z.object({ type: z.literal('DIRECTOR_ELECTION'), op: z.enum(['sync', 'act', 'month', 'confirm', 'form', 'formEnd', 'finalize', 'auto', 'offer', 'broad', 'recsOffer', 'recsEnd', 'recsRefuse', 'recsAuto']), act: z.string().min(2).max(30).optional(), target: z.string().max(60).optional(), minority: z.boolean().optional(), offer: z.object({ mode: z.enum(['join', 'external']), portfolios: z.array(z.string().max(60)).max(6), rotation: z.boolean(), commitments: z.array(z.string().max(30)).max(6), speech: z.boolean(), extra: z.object({ ministryIds: z.array(z.string().max(40)).max(3), newMinistry: z.string().max(60).optional(), deputies: z.array(z.object({ ministryId: z.string().max(40), ministerial: z.boolean() })).max(2).optional(), committee: z.string().max(60).optional(), sectoral: z.boolean().optional(), flagship: z.object({ billId: z.string().max(60).optional(), topic: z.enum(['economy', 'security', 'religion', 'judiciary', 'society']).optional(), template: z.number().int().min(0).max(20).optional() }).optional() }).optional() }).optional() }),
  z.object({ type: z.literal('NATION_ACT'), act: z.string().min(2).max(30), target: z.string().max(60).optional() }),
  z.object({ type: z.literal('CAREER61_START'), newParty: z.object({ name: z.string().max(30), orientation: z.string().max(20) }).partial().optional(), name: z.string().min(2).max(40), opening: z.enum(['backbench', 'founder', 'activist', 'realMk', 'publicFigure']), personId: z.string().optional(), publicFigureId: z.string().max(20).optional(), scenario: z.enum(['gov38', 'blank', 'unity']).optional(), playerAxes: z.object({ security: z.number().int().min(1).max(10), religion: z.number().int().min(1).max(10), economy: z.number().int().min(1).max(10), judiciary: z.number().int().min(1).max(10) }).optional(), bio: z.object({ age: z.string().max(12), city: z.string().max(40), why: z.string().max(400) }).partial().optional(), background: z.enum(['military', 'local', 'media', 'academia', 'business', 'activism', 'law', 'economist']), gender: z.enum(['m', 'f']).optional(), difficulty: z.enum(['easy', 'normal', 'hard']), partyId: z.string().optional(), weekly: z.string().regex(/^\d{4}-W\d{2}$/).optional() }),
  z.object({ type: z.literal('CAREER61_ACT'), act: z.string().min(2).max(30), partyId: z.string().optional(), targetId: z.string().optional() }),
  z.object({ type: z.literal('CAREER61_FIELD'), act: z.string().min(2).max(20), region: z.string().max(20).optional(), topic: z.string().max(20).optional() }),
  z.object({ type: z.literal('CAREER61_END_MONTH') }),
  z.object({ type: z.literal('AI_CHAT'), op: z.enum(['turn', 'clear', 'forget', 'retry']), charId: z.string().min(1).max(80), player: z.string().max(600).optional(), reply: z.string().max(900).optional(), source: z.enum(['llm', 'template']).optional(),
    memories: z.array(z.object({ kind: z.enum(['personal', 'political', 'relationship', 'strategic']), text: z.string().max(300), importance: z.number().min(1).max(5), confidence: z.number().min(0).max(1).optional() })).max(6).optional(), promise: z.string().max(160).optional(), memId: z.string().optional(), suggest: z.enum(['alliance', 'support', 'none']).optional() }),
  z.object({ type: z.literal('AI_PROPOSAL'), id: z.string().min(1), op: z.enum(['accept', 'reject', 'negotiate']) }),
  z.object({ type: z.literal('CAREER61_MEET'), targetId: z.string().min(1), intent: z.enum(['support', 'alliance', 'commitment', 'pressure']), billId: z.string().optional() }),
  z.object({ type: z.literal('CAREER61_BILL'), topic: z.enum(['economy', 'security', 'religion', 'judiciary', 'society']), title: z.string().max(120), content: z.string().max(600).optional(), position: z.number().min(-100).max(100), cost: z.number().min(0).max(5), government: z.boolean().optional(), ref: z.object({ id: z.string().max(60), mode: z.enum(['repeal', 'amend']) }).optional() }),
  z.object({ type: z.literal('CAREER61_JOIN_BILL'), billId: z.string().min(1).max(60) }),
  z.object({ type: z.literal('CAREER61_CITIZEN'), act: z.enum(['adopt', 'comment', 'hearing']), mkId: z.string().max(60).optional(), libId: z.string().max(20).optional(), billId: z.string().max(60).optional(), committeeId: z.string().max(60).optional() }),
  z.object({ type: z.literal('CAREER61_CMT'), act: z.enum(['join', 'swap', 'substitute', 'prepare', 'oversight', 'regulation']), committeeId: z.string().min(1).max(60), billId: z.string().max(60).optional(), ministryId: z.string().max(60).optional(), choice: z.enum(['approve', 'block']).optional() }),
  z.object({ type: z.literal('CAREER61_BILL_STEP'), billId: z.string().min(1) }),
  z.object({ type: z.literal('CAREER61_COMMITTEE'), billId: z.string().min(1), act: z.enum(['hearing', 'persuade']), invitees: z.array(z.string().max(20)).max(2).optional(), mkId: z.string().max(60).optional() }),
  z.object({ type: z.literal('CAREER61_BILL_EDIT'), billId: z.string().min(1), topic: z.enum(['economy', 'security', 'religion', 'judiciary', 'society']), title: z.string().max(120), content: z.string().max(400).optional(), position: z.number().min(-100).max(100), cost: z.number().min(0).max(5) }),
  z.object({ type: z.literal('CAREER61_CAMP'), act: z.enum(['rally', 'ultimatum', 'listCampaign']), method: z.enum(['primaries', 'committee']).optional() }),
  z.object({ type: z.literal('CAREER61_ALLY'), contactId: z.string().min(1).max(80), act: z.enum(ALLY_ACTS), target: z.enum(['donor', 'mk']).optional() }),
  z.object({ type: z.literal('BUDGET_SUBMIT') }),
  z.object({ type: z.literal('LEAK_RESPOND'), id: z.string().max(60), choice: z.enum(['deny', 'confirm', 'counter']) }),
  z.object({ type: z.literal('BUDGET_TABLE'), act: z.enum(['demand', 'reform', 'cycle']), partyId: z.string().max(60).optional(), choice: z.enum(['grant', 'trim', 'reject']).optional(), id: z.string().max(40).optional(), on: z.boolean().optional(), cycle: z.enum(['one', 'two']).optional() }),
  z.object({ type: z.literal('PARTNER_TALK'), op: z.enum(['request', 'accept', 'walk']), ministryIds: z.array(z.string().max(40)).max(3).optional(), newMinistry: z.string().max(60).optional(), deputies: z.array(z.object({ ministryId: z.string().max(40), ministerial: z.boolean() })).max(2).optional(), committee: z.string().max(60).optional(), sectoral: z.boolean().optional(), flagship: z.object({ billId: z.string().max(60).optional(), topic: z.enum(['economy', 'security', 'religion', 'judiciary', 'society']).optional(), template: z.number().int().min(0).max(20).optional() }).optional() }),
  z.object({ type: z.literal('PRESS_CONF'), topic: z.string().min(2).max(20), tone: z.string().min(2).max(20), answers: z.array(z.string().min(2).max(20)).min(1).max(3) }),
  z.object({ type: z.literal('MOVEMENT_FOUND'), name: z.string().min(2).max(30), ideology: z.string().min(2).max(20), goals: z.array(z.string().min(2).max(20)).min(1).max(3) }),
  z.object({ type: z.literal('MOVEMENT_LEADER'), contactId: z.string().min(1).max(80), op: z.enum(['add', 'remove']) }),
  z.object({ type: z.literal('MOVEMENT_ACT'), act: z.enum(MOVE_ACTS), region: z.string().max(20).optional(), goal: z.string().max(20).optional() }),
  z.object({ type: z.literal('MOVEMENT_PARTY'), name: z.string().max(30).optional() }),
  z.object({ type: z.literal('MOVEMENT_JOIN'), partyId: z.string().min(1).max(60) }),
  z.object({ type: z.literal('MEETING_OPEN'), targetId: z.string().min(1).max(80) }),
  MeetingTurnSchema.extend({ type: z.literal('MEETING_TURN') }),
  z.object({ type: z.literal('MEETING_END'), targetId: z.string().max(80).optional() }),
  z.object({ type: z.literal('CAREER61_CRM'), contactId: z.string().min(1), act: z.enum(['call', 'meet']) }),
  z.object({ type: z.literal('CAREER61_BREW'), id: z.string().min(1) }),
  z.object({ type: z.literal('CAREER61_SPEECH'), kind: z.enum(['plenum', 'convention', 'activists', 'recruit', 'video', 'article', 'message']), topic: z.string().max(20).optional(), tone: z.enum(['state', 'firm', 'viral']).optional() }),
  z.object({ type: z.literal('CAREER61_ACTIVIST'), id: z.string().min(1) }),
  z.object({ type: z.literal('CAREER61_BIO'), bio: z.object({ age: z.string().max(12), city: z.string().max(40), family: z.string().max(60), education: z.string().max(80), job: z.string().max(80), why: z.string().max(400) }).partial() }),
  z.object({ type: z.literal('CAREER61_PLEDGE_DELEGATE'), id: z.string().min(1) }),
  z.object({ type: z.literal('CAB_DILEMMA'), domain: z.string().min(1), idx: z.number().int().min(0).max(9), choice: z.number().int().min(0).max(2) }),
  z.object({ type: z.literal('MDESK_LEVER'), unit: z.string().min(1).max(80), lever: z.number().int().min(0).max(19) }),
  z.object({ type: z.literal('CAB_ACT'), domain: z.string().min(1), idx: z.number().int().min(0).max(9) }),
  z.object({ type: z.literal('CAB_CUSTOM'), domain: z.string().min(1), text: z.string().max(200) }),
  z.object({ type: z.literal('CAB_PROPOSE'), domain: z.string().min(1), title: z.string().max(100) }),
  z.object({ type: z.literal('CAB_VOTE'), id: z.string().min(1), approve: z.boolean() }),
  z.object({ type: z.literal('CAB_PULL'), id: z.string().min(1) }),
  z.object({ type: z.literal('CAB_TAKEOVER'), domain: z.string().min(1) }),
  z.object({ type: z.literal('CAB_REPLACE'), ministryId: z.string().min(1), politicianId: z.string().min(1) }),
  z.object({ type: z.literal('CAB_SIZE'), mode: z.enum(['full', 'merged']) }),
  z.object({ type: z.literal('CAB_RECONCILE') }),
  z.object({ type: z.literal('CAB_LIVE'), act: z.enum(['open', 'move', 'next', 'close']), propId: z.string().max(60).optional(), ministryId: z.string().max(60).optional(), how: z.enum(['persuade', 'deal', 'pressure']).optional() }),
  z.object({ type: z.literal('CAB_FUNDS'), partyId: z.string().min(1) }),
  z.object({ type: z.literal('CAB_RESIGN') }),
  z.object({ type: z.literal('CAB_LEVER'), idx: z.number().int().min(0).max(20) }),
  z.object({ type: z.literal('CAB_GOVERNOR') }),
  z.object({ type: z.literal('CAB_VISIT'), actorId: z.string().min(1) }),
  z.object({ type: z.literal('LAW61'), act: z.enum(['aide', 'support', 'delay', 'reserve', 'flood', 'cosponsor', 'pair', 'roll', 'petition']), billId: z.string().min(1).max(60), mkId: z.string().max(60).optional() }),
  z.object({ type: z.literal('CAREER61_FILIBUSTER'), billId: z.string().min(1) }),
  z.object({ type: z.literal('CAREER61_VOTE'), billId: z.string().min(1), vote: z.enum(['for', 'against', 'abstain']) }),
  z.object({ type: z.literal('CAREER61_PUBLIC'), kind: z.enum(['post', 'interview', 'tour']), outletId: z.string().optional(), tone: z.string().max(20).optional(), segmentId: z.string().max(40).optional(), media: z.boolean().optional() }),
  z.object({ type: z.literal('CAREER61_RECRUIT'), contactId: z.string().min(1).max(40) }),
  z.object({ type: z.literal('CAREER61_RECRUIT_CONTACT'), contactId: z.string().min(1).max(80), tier: z.enum(['top', 'realistic', 'list']) }),
  z.object({ type: z.literal('CAREER61_GOVRECRUIT'), motion: z.enum(['constructive', 'dissolve']), altId: z.string().max(60).optional(), partyId: z.string().min(1).max(60) }),
  z.object({ type: z.literal('CAREER61_X'), act: z.enum(['fpost', 'aspire', 'debate', 'recess', 'arc', 'challenge', 'counter', 'leak', 'advice', 'nemesis']), tone: z.enum(['unify', 'firm', 'state']).optional(), id: z.string().max(30).optional(), picks: z.array(z.enum(['honest', 'deflect'])).max(3).optional(), idx: z.number().int().min(0).max(3).optional(), yes: z.boolean().optional() }),
  z.object({ type: z.literal('CAREER61_PARTY'), act: z.string().min(2).max(24), memberId: z.string().max(60).optional() }),
  z.object({ type: z.literal('CAREER61_LEGAL_SPLIT'), name: z.string().min(2).max(40) }),
  z.object({ type: z.literal('CAREER61_OUTSIDE'), entityId: z.string().min(1).max(40), act: z.enum(['meet', 'ask']) }),
  z.object({ type: z.literal('CAREER61_LOBBY_FOUND'), topicId: z.string().min(1).max(20), name: z.string().min(3).max(60), coChairId: z.string().max(60).optional() }),
  z.object({ type: z.literal('CAREER61_LOBBY_CONVENE'), lobbyId: z.string().min(1).max(40) }),
  z.object({ type: z.literal('CAREER61_SPECIAL'), act: z.enum(['propose', 'demand', 'undemand', 'accelerate', 'bury', 'emergency']), topicId: z.string().max(20).optional(), name: z.string().max(60).optional(), focus: z.enum(['fast', 'oversight']).optional(), committeeId: z.string().max(60).optional(), billId: z.string().max(60).optional() }),
  z.object({ type: z.literal('CAREER61_STRENGTHEN'), partyId: z.string().min(1).max(40), ministryIds: z.array(z.string().max(40)).max(3), newMinistry: z.string().max(60).optional(), deputies: z.array(z.object({ ministryId: z.string().max(40), ministerial: z.boolean() })).max(2).optional(), committee: z.string().max(60).optional(), sectoral: z.boolean().optional(), flagship: z.object({ billId: z.string().max(60).optional(), topic: z.enum(['economy', 'security', 'religion', 'judiciary', 'society']).optional(), template: z.number().int().min(0).max(20).optional() }).optional() }),
  z.object({ type: z.literal('CAREER61_LOBBY'), lobbyId: z.string().min(1).max(40), act: z.enum(['join', 'leave', 'recruit']), memberId: z.string().max(60).optional() }),
  z.object({ type: z.literal('CAREER61_DELEGATE'), domain: z.enum(['field', 'committee', 'desk']), stance: z.enum(['off', 'conservative', 'balanced', 'aggressive']) }),
  z.object({ type: z.literal('CAREER61_DILEMMA'), optionId: z.string().max(20) }),
  z.object({ type: z.literal('CAREER61_INBOX'), choiceId: z.string().max(30).optional(), text: z.string().max(200).optional() }),
  z.object({ type: z.literal('CAREER61_INBOX_COUNTER'), msgId: z.string().max(40), kind: z.enum(['soften_cost', 'ask_committee_backing', 'demand_endorsement']) }),
  z.object({ type: z.literal('CAREER61_DEBATE_START') }),
  z.object({ type: z.literal('CAREER61_CRISIS_DECIDE'), optionId: z.string().max(30) }),
  z.object({ type: z.literal('ARCHITECT_CRISIS_TRIGGER'), kind: z.enum(['security_escalation', 'national_strike', 'coalition_scandal']) }),
  z.object({ type: z.literal('CAREER61_ASPIRATION_PICK'), aspirationId: z.string().max(30) }),
  z.object({ type: z.literal('CAREER61_DEBATE_ANSWER'), tactic: z.enum(['own_it', 'counter_attack', 'pivot_achievement']) }),
  z.object({ type: z.literal('ARCHITECT_RECORD_ADD'), kind: z.enum(['scar', 'achievement']), category: z.enum(['pledge_broken', 'flagship_bill', 'party_defection', 'coalition_collapse', 'scandal_survived', 'crisis_leadership', 'architect_custom']), title: z.string().min(2).max(100), quote: z.string().max(200).optional(), weight: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional() }),
  z.object({ type: z.literal('ARCHITECT_RECORD_REMOVE'), id: z.string().max(40) }),
  z.object({ type: z.literal('CAREER61_DECIDE'), presetId: z.string().max(20).optional(), text: z.string().max(200).optional() }),
  z.object({ type: z.literal('REALISM1'), act: z.enum(['govStance', 'compromise', 'freeVote', 'norwegian']), billId: z.string().max(80).optional(), stance: z.enum(['support', 'oppose', 'delay', 'free_vote']).optional(), personId: z.string().max(80).optional() }),
  z.object({ type: z.literal('GOV_CHANGE'), act: z.enum(['constructive', 'dissolve']), votingFor: z.array(z.string().max(60)).max(40), altPartyId: z.string().max(60).optional() }),
  z.object({ type: z.literal('CAREER61_LIST'), act: z.enum(['method', 'merge', 'bloc']), method: z.enum(['leader', 'committee', 'primaries']).optional(), partyId: z.string().max(60).optional() }),
  z.object({ type: z.literal('CAREER61_SOCIAL'), net: z.string().max(20), format: z.string().max(20), topic: z.string().max(20) }),
  z.object({ type: z.literal('CAREER61_VISIT'), kind: z.enum(['region', 'site']), id: z.string().max(40), media: z.boolean().optional() }),
  z.object({ type: z.literal('CAREER61_FEED_REPLY') }),
  z.object({ type: z.literal('CAREER61_BRIEF'), goal: z.enum(['bill', 'pressure', 'image']), outletId: z.string().min(1).max(40) }),
  z.object({ type: z.literal('CAREER61_MISSION'), id: z.string().min(1).max(20), mayorId: z.string().max(30).optional() }),
  z.object({ type: z.literal('CAREER61_PLEDGE'), id: z.string().min(1), keep: z.boolean() }),
  z.object({ type: z.literal('CAREER_ACT'), act: z.string().min(2).max(30), partyId: z.string().optional() }),
])
export type Action = z.infer<typeof ActionSchema>

/** applyAction(world, action) => { world, events }. Never mutates its input. Invalid input throws GameError. */
export function applyAction(world: GameState, action: unknown): { world: GameState; events: LogEntry[] } {
  const parsed = ActionSchema.safeParse(action)
  if (!parsed.success) throw new GameError('פעולה לא תקינה: ' + parsed.error.issues[0]?.message, 'BAD_ACTION')
  const a = parsed.data
  let w = clone(world)
  assertPlenumOpen(w, a.type, (a as { kind?: string }).kind)
  const prevDecision = world.career61?.decision
  const from = (w.log?.length ?? 0) ? w.log[w.log.length - 1].seq : 0
  switch (a.type) {
    case 'ADVANCE_WEEK': {
      const prev = w.settings.turnLength
      w.settings.turnLength = 'week'
      try { w = advanceTurn(w, { force: true }).state } finally { w.settings.turnLength = prev }
      logEvent(w, 'system', 'tick', `שבוע ${w.currentTurn}`)
      break
    }
    case 'ARCHITECT_ENTER': enterArchitect(w); break
    case 'ARCHITECT_EXIT': exitArchitect(w, a.resume); break
    case 'ARCHITECT_OP': architectOp(w, a.operation); break
    case 'CAREER_START': startCareer(w, a.name); break
    case 'CAREER61_START': if (![...Object.values(a.bio ?? {}), a.newParty?.name].every(v => !v || isSafe(v, w))) throw new GameError('הטקסט כולל תוכן שאינו מתאים למשחק.', 'UNSAFE'); startCareer61(w, a); break
    case 'CAREER61_FIELD': fieldAct(w, a.act, { region: a.region, topic: a.topic }); break
    case 'CAREER61_ACT': career61Act(w, a.act, { partyId: a.partyId, targetId: a.targetId }); break
    case 'CAREER61_END_MONTH': w = endMonth(w); break
    case 'AI_PROPOSAL': proposalAct(w, a.id, a.op); break
    case 'AI_CHAT': {
      if (a.op === 'clear') clearConversation(w, a.charId)
      else if (a.op === 'retry') {
        if (!a.reply) throw new GameError('תשובה ריקה', 'bad_input')
        if (!isSafe(a.reply, w)) throw new GameError('התוכן נחסם: הוא אינו עומד בכללי הבטיחות על אנשים אמיתיים.', 'unsafe')
        retryReply(w, a.charId, a.reply, a.source ?? 'template')
      }
      else if (a.op === 'forget') forgetMemory(w, a.charId, a.memId ?? '')
      else {
        if (!a.player || !a.reply) throw new GameError('שיחה ריקה', 'bad_input')
        const all = [a.player, a.reply, ...(a.memories ?? []).map(m => m.text), a.promise ?? ''].join('\n')
        if (!isSafe(all, w)) throw new GameError('התוכן נחסם: הוא אינו עומד בכללי הבטיחות על אנשים אמיתיים.', 'unsafe')
        recordTurn(w, { charId: a.charId, player: a.player, reply: a.reply, source: a.source ?? 'template', memories: a.memories ?? [], promise: a.promise })
        proposeFromTurn(w, a.charId, a.player, a.suggest)
      }
      break
    }
    case 'CAREER61_MEET': meet(w, a); break
    case 'CAREER61_BILL': writeBill(w, a); break
    case 'CAREER61_JOIN_BILL': joinBill(w, a.billId); break
    case 'CAREER61_CITIZEN': citizenChannel(w, a); break
    case 'CAREER61_CMT': knCommitteeAct(w, a); break
    case 'CAREER61_BILL_STEP': stepBill(w, a.billId); break
    case 'CAREER61_COMMITTEE': if (a.act === 'hearing') holdHearing(w, a.billId, a.invitees ?? []); else persuadeMember(w, a.billId, a.mkId ?? ''); break
    case 'CAREER61_BILL_EDIT': editBill(w, a.billId, a); break
    case 'CAREER61_CAMP': campAction(w, a); break
    case 'CAREER61_ALLY': allyAction(w, a); break
    case 'PARTNER_TALK': if (a.op === 'request') partnerRequest(w, { ministryIds: a.ministryIds ?? [], newMinistry: a.newMinistry, deputies: a.deputies, committee: a.committee, sectoral: a.sectoral, flagship: a.flagship }); else if (a.op === 'accept') partnerAccept(w); else partnerWalk(w); break
    case 'BUDGET_SUBMIT': submitBudget(w, new Rng(w), 'player'); break
    case 'LEAK_RESPOND': respondLeak(w, a.id, a.choice); break
    case 'BUDGET_TABLE': { if (!playerRunsBudget(w) && !w.architect?.active) throw new GameError('רק ראש הממשלה או שר האוצר מנהלים את שולחן התקציב.', 'NOT_YOURS'); if (a.act === 'demand') setBudgetDemand(w, a.partyId ?? '', a.choice ?? 'trim'); else if (a.act === 'reform') toggleReform(w, a.id ?? '', !!a.on); else setCycle(w, a.cycle ?? 'one'); break }
    case 'PRESS_CONF': pressConference(w, a); break
    case 'MOVEMENT_FOUND': foundMovement(w, a); break
    case 'MOVEMENT_LEADER': leaderAction(w, a); break
    case 'MOVEMENT_ACT': movementAct(w, a); break
    case 'MOVEMENT_PARTY': movementToParty(w, a); break
    case 'MOVEMENT_JOIN': movementJoin(w, a); break
    case 'MEETING_OPEN': openRoom(w, a.targetId); break
    case 'MEETING_TURN': meetingTurn(w, a); break
    case 'MEETING_END': endRoom(w, a.targetId); break
    case 'CAREER61_CRM': crmAction(w, a); break
    case 'CAREER61_RECRUIT': recruitAction(w, a); break
    case 'CAREER61_RECRUIT_CONTACT': recruitContactAction(w, a); break
    case 'CAREER61_LEGAL_SPLIT': legalSplitAction(w, a); break
    case 'CAREER61_BREW': brewAction(w, a.id); break
    case 'CAREER61_SPEECH': giveSpeech(w, a.kind, a.topic, a.tone); break
    case 'CAREER61_ACTIVIST': meetActivist(w, a.id); break
    case 'CAREER61_BIO': { if (!w.career61) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (!Object.values(a.bio).every(v => !v || isSafe(v, w))) throw new GameError('הטקסט כולל תוכן שאינו מתאים למשחק.', 'UNSAFE'); w.career61.bio = { ...w.career61.bio, ...a.bio }; if (w.career61.opening !== 'realMk') { const tr = parseBiographyTraits({ bioText: w.career61.bio.why ?? '', age: Number(w.career61.bio.age) || undefined, city: w.career61.bio.city }); if (tr.length) w.career61.bioTraits = tr; else delete w.career61.bioTraits } break }
    case 'CAREER61_PLEDGE_DELEGATE': delegatePledge(w, a.id); break
    case 'CAB_DILEMMA': dilemmaChoice(w, a.domain, a.idx, a.choice); break
    case 'MDESK_LEVER': pullLever(w, a.unit, a.lever); break
    case 'CAB_ACT': domainAction(w, a.domain, a.idx); break
    case 'CAB_CUSTOM': customDecision(w, a.domain, a.text); break
    case 'CAB_PROPOSE': submitProposal(w, a.domain, a.title); break
    case 'CAB_VOTE': cabinetVote(w, a.id, a.approve); break
    case 'CAB_PULL': cabinetPull(w, a.id); break
    case 'CAB_TAKEOVER': takeOver(w, a.domain); break
    case 'CAB_REPLACE': replaceMinister(w, a.ministryId, a.politicianId); break
    case 'CAB_SIZE': setSize(w, a.mode); break
    case 'CAB_RECONCILE': reconcile(w); break
    case 'CAB_LIVE': if (a.act === 'open') liveOpen(w, a.propId ?? ''); else if (a.act === 'move') liveMove(w, a.ministryId ?? '', a.how ?? 'persuade'); else if (a.act === 'next') liveNext(w); else liveClose(w); break
    case 'CAB_FUNDS': coalitionFunds(w, a.partyId); break
    case 'CAB_RESIGN': resignPM(w); break
    case 'CAB_LEVER': financeLever(w, a.idx); break
    case 'CAB_GOVERNOR': pressGovernor(w); break
    case 'CAB_VISIT': officialVisit(w, a.actorId); break
    case 'LAW61': lawAction(w, a); break
    case 'CAREER61_FILIBUSTER': filibusterBill(w, a.billId); break
    case 'CAREER61_VOTE': declareVote(w, a.billId, a.vote); break
    case 'CAREER61_PUBLIC': publicAction(w, a); if (a.kind === 'tour') tourModifier(w, !!a.media); break
    case 'CAREER61_OUTSIDE': outsideAction(w, a); break
    case 'CAREER61_STRENGTHEN': strengthenCoalition(w, a.partyId, { ministryIds: a.ministryIds, newMinistry: a.newMinistry, deputies: a.deputies, committee: a.committee, sectoral: a.sectoral, flagship: a.flagship }); break
    case 'CAREER61_LOBBY': lobbyAction(w, a); break
    case 'CAREER61_LOBBY_FOUND': foundLobby(w, a); break
    case 'CAREER61_LOBBY_CONVENE': conveneLobby(w, a.lobbyId, new Rng(w).pick(REAL_OUTLETS).name); break
    case 'CAREER61_SPECIAL':
      if (a.act === 'propose') proposeSpecial(w, { topicId: a.topicId ?? '', name: a.name ?? '', focus: a.focus ?? 'fast' })
      else if (a.act === 'demand') setDemand(w, { topicId: a.topicId ?? '', name: a.name ?? '' })
      else if (a.act === 'undemand') setDemand(w, null)
      else if (a.act === 'accelerate') accelerate(w, a.committeeId ?? '', a.billId)
      else if (a.act === 'bury') bury(w, a.committeeId ?? '', a.billId)
      else emergency(w, a.committeeId ?? '')
      break
    case 'CAREER61_DELEGATE': setDelegation(w, a.domain, a.stance); break
    case 'CAREER61_DILEMMA': decideDilemma(w, a.optionId); break
    case 'CAREER61_INBOX': decideInbox(w, a); break
    case 'CAREER61_INBOX_COUNTER': counterInbox(w, a); break
    case 'CAREER61_DEBATE_START': startElectionDebate(w); break
    case 'CAREER61_CRISIS_DECIDE': decideCrisis(w, a.optionId); break
    case 'ARCHITECT_CRISIS_TRIGGER': architectCrisisTrigger(w, a.kind); break
    case 'CAREER61_ASPIRATION_PICK': pickAspiration(w, a.aspirationId); break
    case 'CAREER61_DEBATE_ANSWER': answerDebateRound(w, a.tactic); break
    case 'ARCHITECT_RECORD_ADD': architectRecordAdd(w, a); break
    case 'ARCHITECT_RECORD_REMOVE': architectRecordRemove(w, a.id); break
    case 'CAREER61_DECIDE': decide(w, a); break
    case 'CAREER61_LIST': listAction(w, a); break
    case 'CAREER61_PARTY': partyAct(w, a); break
    case 'CAREER61_X': if (a.act === 'fpost') factionPost(w, a.tone ?? 'unify'); else if (a.act === 'aspire') chooseAspiration(w, a.id ?? ''); else if (a.act === 'debate') answerDebate(w, a.picks ?? []); else if (a.act === 'arc') arcChoose(w, a.idx ?? 0); else if (a.act === 'challenge') startChallenge(w, a.id ?? ''); else if (a.act === 'counter') counterRespond(w, a.id ?? '', !!a.yes); else if (a.act === 'nemesis') nemesisAnswer(w, a.idx ?? 1); else if (a.act === 'leak') leakToJournalist(w, a.id ?? ''); else if (a.act === 'advice') takeAdvice(w, a.id === 'legal' ? 'legal' : 'media'); else conveneSpecialSession(w); break
    case 'CAREER61_GOVRECRUIT': recruitSupport(w, a); break
    case 'GOV_CHANGE': if (a.act === 'constructive') constructiveNoConfidence(w, a.votingFor, a.altPartyId ?? ''); else dissolveKnesset(w, a.votingFor); break
    case 'REALISM1': { if (a.act === 'govStance') setGovStance(w, a.billId ?? '', a.stance ?? 'support'); else if (a.act === 'compromise') compromiseBill(w, a.billId ?? '', new Rng(w)); else if (a.act === 'freeVote') declareFreeVote(w, a.billId ?? ''); else norwegianResign(w, a.personId ?? w.career?.personId ?? ''); break }
    case 'CAREER61_SOCIAL': socialAction(w, a); break
    case 'CAREER61_VISIT': visitAction(w, a); tourModifier(w, !!a.media); break
    case 'CAREER61_MISSION': missionAction(w, a); break
    case 'CAREER61_FEED_REPLY': feedReply(w); break
    case 'CAREER61_BRIEF': briefAction(w, a); break
    case 'CAREER61_PLEDGE': {
      const pl = w.career61?.pledges.find(x => x.id === a.id)
      if (!pl || pl.status !== 'open' || pl.dir !== 'mine') throw new GameError('אין הבטחה פתוחה כזו.', 'NO_PLEDGE')
      if (a.keep) { if (w.career61!.actionsLeft <= 0) throw new GameError('קיום הבטחה עולה פעולה אחת, ואין פעולות החודש.', 'NO_ACTIONS'); w.career61!.actionsLeft -= 1 }
      settleMine(w, pl, a.keep); break
    }
    case 'DIRECTOR_START': startDirector(w); break
    case 'DIRECTOR_ACT': directorAct(w, a.act, a.target); break
    case 'DIRECTOR_END_MONTH': w = endDirectorMonth(w); break
    case 'DIRECTOR_ADVANCED': if (!w.director) throw new GameError('הלולאה החודשית לא פעילה.', 'NO_DIRECTOR'); w.director.advanced = a.on; break
    case 'DIRECTOR_ELECTION': {
      if (!w.director && !w.career61) throw new GameError('הלולאה החודשית לא פעילה.', 'NO_DIRECTOR')
      syncElection(w)
      if (a.op === 'sync') break
      if (a.op === 'auto') { autoElection(w); break }
      if (!getEl(w)) throw new GameError('אין מחזור בחירות פעיל.', 'NO_ELECTION')
      if (a.op === 'act') electionAct(w, a.act ?? '', a.target)
      else if (a.op === 'month') endElectionMonth(w)
      else if (a.op === 'confirm') confirmNight(w)
      else if (a.op === 'form') formationAct(w, a.act ?? '', a.target)
      else if (a.op === 'formEnd') formationEnd(w)
      else if (a.op === 'offer') { if (!a.offer || !a.target) throw new GameError('חסרה הצעה.', 'BAD_ACTION'); formationOffer(w, a.target, a.offer) }
      else if (a.op === 'broad') formationBroad(w)
      else if (a.op === 'recsOffer') { if (!a.offer || !a.target) throw new GameError('חסרה הצעה.', 'BAD_ACTION'); recsOffer(w, a.target, a.offer as never) }
      else if (a.op === 'recsEnd') recsEnd(w)
      else if (a.op === 'recsRefuse') recsRefuse(w)
      else if (a.op === 'recsAuto') recsAuto(w)
      else { if (getEl(w)?.recs) throw new GameError('עוד לא הוטל מנדט. נהלו מגעים או סיימו את הסבב.', 'NO_MANDATE'); finalize(w, !!a.minority) }
      break
    }
    case 'NATION_ACT': { const grp = NATION_ACTIONS.find(d => d.id === a.act)?.group; if (grp) assertGovern(w, grp); chargeDirectorAction(w); nationAct(w, a.act, a.target); break }
    case 'CAREER_ACT': careerAct(w, a.act as CareerActionId, { partyId: a.partyId }); break
  }
  if (w.director || w.career61) syncElection(w)
  if (a.type.startsWith('CAREER61') || a.type === 'LAW61') { chargePools(world, w, a as { type: string; act?: string }); scaleDifficulty(world, w, a); recordAlloc(w, a.type); if (a.type === 'CAREER61_BILL') redLineCheck(w, a.topic, a.position) }
  if (a.type === 'NATION_ACT') { scheduleConsequence(w, `NATION_ACT:${a.act}`); recordPromiseAct(w, a.act) }
  else if (a.type === 'BUDGET_SUBMIT') scheduleConsequence(w, 'BUDGET_SUBMIT')
  else if (a.type === 'CAREER61_INBOX' && prevDecision?.triggerType && a.choiceId) scheduleConsequence(w, `CAREER61_INBOX:${prevDecision.triggerType}:${a.choiceId}`)
  return { world: w, events: (w.log ?? []).filter(e => e.seq > from) }
}

function lawAction(w: GameState, a: { act: 'aide' | 'support' | 'delay' | 'reserve' | 'flood' | 'cosponsor' | 'pair' | 'roll' | 'petition'; billId: string; mkId?: string }) {
  switch (a.act) {
    case 'aide': analyzeBill(w, a.billId); break
    case 'support': case 'delay': case 'reserve': case 'flood': committeeAct(w, a.billId, a.act); break
    case 'cosponsor': coSponsor(w, a.billId, a.mkId ?? ''); break
    case 'pair': requestPairing(w, a.billId); break
    case 'roll': requestRollCall(w, a.billId); break
    case 'petition': filePetition(w, a.billId); break
  }
}
