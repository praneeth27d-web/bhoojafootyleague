import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildLedger } from "./finance";

const t = (o: Partial<Parameters<typeof buildLedger>[1][number]>) => ({ id: "t", from_slug: "chelsea", to_slug: "arsenal", fee_cr: 5, fee_payer_slug: "arsenal", happened_on: "2026-01-02", created_at: "a", deal_type: "cash", ...o });

describe("buildLedger", () => {
  it("starts at 0 and seller books the buyer as income", () => {
    const rows = buildLedger("chelsea", [t({})], []);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.counterparty, "arsenal");
    assert.equal(rows[0]?.income, 5);
    assert.equal(rows[0]?.expense, 0);
    assert.equal(rows[0]?.balance, 5);
  });
  it("buyer books the seller as expense", () => {
    const rows = buildLedger("arsenal", [t({})], []);
    assert.equal(rows[0]?.counterparty, "chelsea");
    assert.equal(rows[0]?.expense, 5);
    assert.equal(rows[0]?.balance, -5);
  });
  it("league grants are League Distribution income in date order", () => {
    const rows = buildLedger("arsenal", [t({})], [{ id: "g", club_slug: "arsenal", amount_cr: 20, granted_on: "2026-01-01", created_at: "a", note: null }]);
    assert.deepEqual(rows.map((r) => [r.label, r.balance]), [["League Distribution", 20], ["cash", 15]]);
  });
  it("swap fee paid by the selling club flows the other way", () => {
    const rows = buildLedger("arsenal", [t({ deal_type: "swap", fee_payer_slug: "chelsea", fee_cr: 2 })], []);
    assert.equal(rows[0]?.income, 2);
    assert.equal(rows[0]?.counterparty, "chelsea");
  });
  it("ignores free deals", () => {
    assert.deepEqual(buildLedger("arsenal", [t({ fee_cr: null })], []), []);
  });
});
