import assert from "node:assert/strict";
import { test } from "node:test";
import { add, subtract } from "../../examples/sample/math.ts";

test("add returns the sum of two numbers", () => {
    assert.equal(add(2, 3), 5);
});

test("add handles negative numbers", () => {
    assert.equal(add(-1, 1), 0);
});

test("subtract returns the difference of two numbers", () => {
    assert.equal(subtract(5, 2), 3);
});
