import { test } from "node:test";
import assert from "node:assert/strict";
import { OrderStatus } from "./enums";
import { ORDER_TRANSITIONS, canTransition } from "./state-machine";

test("the normal path is allowed, step by step", () => {
  const path = ["DRAFT", "APPROVED", "PICKING", "PICKED", "LOADED"] as const;
  for (let i = 0; i < path.length - 1; i++) assert.equal(canTransition(path[i]!, path[i + 1]!), true, `${path[i]} -> ${path[i + 1]}`);
});

test("a draft can be rejected, and an approved order can load directly when picking is off", () => {
  assert.equal(canTransition("DRAFT", "REJECTED"), true);
  assert.equal(canTransition("APPROVED", "LOADED"), true);
});

test("steps cannot be skipped", () => {
  assert.equal(canTransition("DRAFT", "PICKING"), false);
  assert.equal(canTransition("DRAFT", "LOADED"), false);
  assert.equal(canTransition("PICKING", "LOADED"), false);
});

test("an order cannot go backwards", () => {
  assert.equal(canTransition("APPROVED", "DRAFT"), false);
  assert.equal(canTransition("PICKED", "PICKING"), false);
  assert.equal(canTransition("LOADED", "PICKED"), false);
});

test("an approved order can no longer be rejected", () => {
  assert.equal(canTransition("APPROVED", "REJECTED"), false);
});

test("REJECTED and LOADED are final", () => {
  for (const to of OrderStatus.options) {
    assert.equal(canTransition("REJECTED", to), false, `REJECTED -> ${to}`);
    assert.equal(canTransition("LOADED", to), false, `LOADED -> ${to}`);
  }
});

test("no status can move to itself, and every status has a rule", () => {
  for (const s of OrderStatus.options) {
    assert.ok(ORDER_TRANSITIONS[s], `${s} has no rule`);
    assert.equal(canTransition(s, s), false, s);
  }
});
