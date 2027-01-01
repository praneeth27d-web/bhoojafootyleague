import { test } from "node:test";
import assert from "node:assert/strict";
import { liveScore, liveSeconds } from "./live-match";
import { matchTimeline } from "./match-timeline";
import { matchResult } from "./match-result";
import { addPracticeCard, addPracticeGoal, addPracticeSave, removePracticeSave, createPracticeMatch, patchPractice, removePractice, skipMinutes } from "./practice-match";
import { tieState } from "./season-outcomes";

const player = (id: string) => ({ id, slug: id, name: id.toUpperCase(), jerseyNumber: 1, marketValue: "₹10cr", captain: false, viceCaptain: false }) as never;
const lineup = (club: string) => ({ formation: "2-2", goalkeeper: player(`${club}1`), rows: [[player(`${club}2`), player(`${club}3`)], [player(`${club}4`), null]], bench: [player(`${club}6`)], usesStats: false });
const start = new Date("2026-12-25T12:00:00Z");
const setUp = (kind: "league" | "final" = "league") => createPracticeMatch({ slug: "juventus", lineup: lineup("j") }, { slug: "chelsea", lineup: lineup("c") }, kind, 3, start);
const at = (seconds: number) => new Date(start.getTime() + seconds * 1000);

test("the lineups keep empty places and the bench", () => {
  const m = setUp();
  assert.deepEqual(m.lineups.filter((l) => l.side === "home").map((l) => [l.playerId, l.role, l.positionIndex]), [["j1", "starter", 0], ["j2", "starter", 1], ["j3", "starter", 2], ["j4", "starter", 3], ["j6", "substitute", 0]]);
});

test("a whole practice match works with the real score, timeline and result", () => {
  let m = patchPractice(setUp(), { status: "live", live_period: "first", period_started_at: start.toISOString(), home_goals: 0, away_goals: 0 });
  m = addPracticeGoal(m, { scorer_id: "j4", assist_id: "j2", minute: 2, is_own_goal: false, is_penalty: false }, "g1", at(100));
  m = addPracticeGoal(m, { scorer_id: "j3", assist_id: null, minute: 3, is_own_goal: true, is_penalty: false }, "g2", at(170));
  m = addPracticeCard(m, { player_id: "c2", card_type: "red", minute: 4 }, "c1", at(200));
  assert.deepEqual(liveScore(m), { home: 1, away: 1 });
  assert.equal(m.cards[0]?.side, "away");
  assert.deepEqual(matchTimeline(m).filter((e) => e.score).map((e) => `${e.playerName} ${e.score!.home}-${e.score!.away}`), ["J4 1-0", "J3 1-1"]);
  m = removePractice(m, "g2");
  m = patchPractice(m, { status: "completed", live_period: "full_time", period_started_at: null, home_goals: 1, away_goals: 0 });
  assert.equal(matchResult(m, [m], (slug) => slug)?.winner, "juventus");
});

test("skipping moves the clock, and only while it runs", () => {
  const live = patchPractice(setUp(), { status: "live", live_period: "first", period_started_at: start.toISOString() });
  assert.equal(liveSeconds("first", skipMinutes(live, 5).periodStartedAt, start.getTime()), 300);
  assert.equal(skipMinutes(setUp(), 5).periodStartedAt, null);
});

test("a practice Final can go to extra time, a league match can't", () => {
  const level = { home: 2, away: 2 };
  assert.equal(tieState(setUp("final"), level, []).level, true);
  assert.equal(tieState(setUp("league"), level, []).level, false);
});

test("saves keep the recorded minute, update the lineup count and can be removed", () => {
  let m = addPracticeSave(setUp(), { player_id: "j1", minute: 7 }, "s1", at(420));
  m = addPracticeSave(m, { player_id: "j1", minute: null }, "s2", at(480));
  assert.equal(m.lineups.find((l) => l.playerId === "j1")?.saves, 2);
  assert.deepEqual(matchTimeline(m).filter((e) => e.kind === "save").map((e) => e.minute), [7, null]);
  m = removePracticeSave(m, "s1");
  assert.equal(m.lineups.find((l) => l.playerId === "j1")?.saves, 1);
  assert.equal(m.saveEvents?.length, 1);
  m = removePracticeSave(m, "s2");
  assert.equal(m.lineups.find((l) => l.playerId === "j1")?.saves, 0);
});

test("saves do not change earlier seasons or accept players outside the lineup", () => {
  const old = { ...setUp(), season: 2 };
  assert.equal(addPracticeSave(old, { player_id: "j1", minute: 2 }, "s", at(120)), old);
  const m = setUp();
  assert.equal(addPracticeSave(m, { player_id: "absent", minute: 2 }, "s", at(120)), m);
});
