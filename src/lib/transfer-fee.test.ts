import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canEditFee, feeChange } from "./transfer-deals";
import { buildLedger } from "./finance";

const deal = (dealType: string) => ({ dealType, fromSlug: "chelsea", toSlug: "arsenal" });

describe("editing a transfer fee", () => {
  it("keeps the joining club paying for cash deals and loans", () => {
    assert.deepEqual(feeChange(deal("cash"), "24.5", "chelsea"), { fee_cr: 24.5, fee_payer_slug: "arsenal" });
    assert.deepEqual(feeChange(deal("loan"), "2", ""), { fee_cr: 2, fee_payer_slug: "arsenal" });
  });
  it("can add a fee to an old transfer that has none", () => {
    assert.equal(canEditFee(deal("legacy")), true);
    assert.deepEqual(feeChange(deal("legacy"), "8", ""), { fee_cr: 8, fee_payer_slug: "arsenal" });
  });
  it("lets either club pay in a swap, and clears the payer when there is no fee", () => {
    assert.deepEqual(feeChange(deal("swap"), "5", "chelsea"), { fee_cr: 5, fee_payer_slug: "chelsea" });
    assert.deepEqual(feeChange(deal("swap"), "0", "chelsea"), { fee_cr: 0, fee_payer_slug: null });
    assert.ok("error" in feeChange(deal("swap"), "5", "juventus"));
  });
  it("rejects fees the database would refuse", () => {
    for (const fee of ["", "-1", "1.234", "abc", "1e3"]) assert.ok("error" in feeChange(deal("cash"), fee, "arsenal"), fee);
    assert.ok("error" in feeChange(deal("cash"), "0", "arsenal"));
  });
  it("is not offered for ended loans", () => {
    assert.equal(canEditFee(deal("loan_return")), false);
    assert.equal(canEditFee(deal("cash")), true);
  });
  it("moves both clubs' balances", () => {
    const row = { id: "t", from_slug: "chelsea", to_slug: "arsenal", happened_on: "2026-12-23", created_at: "2026-12-23T12:00:00Z", deal_type: "cash" };
    const change = feeChange(deal("cash"), "30", "");
    assert.ok(!("error" in change));
    const balance = (slug: string) => buildLedger(slug, [{ ...row, ...change }], [])[0]?.balance;
    assert.deepEqual([balance("arsenal"), balance("chelsea")], [-30, 30]);
  });
});
