import { test } from "node:test";
import assert from "node:assert/strict";
import { shootoutState } from "./live-match";
const k = (s: string) => [...s].map((c, i) => ({ side: (i % 2 ? "away" : "home") as "home" | "away", scored: c === "1" }));
test("decided early when a side cannot catch up in 3 kicks", () => { const s = shootoutState(k("1010")); assert.equal(s.decided, true); assert.equal(s.winner, "home"); });
test("level after 3 each goes to sudden death", () => { const s = shootoutState(k("111111")); assert.equal(s.decided, false); assert.equal(s.suddenDeath, true); });
test("sudden death decided after equal kicks differ", () => { const s = shootoutState(k("11111110")); assert.equal(s.winner, "home"); });
test("sudden death not decided after only one side kicks", () => { assert.equal(shootoutState(k("1111111")).decided, false); });
