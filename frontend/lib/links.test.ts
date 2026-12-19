// Run: node --experimental-strip-types lib/links.test.ts (the project has no test runner).
import assert from "node:assert/strict";
import { appHref, deepLinkPath, detailHref } from "./links.ts";

assert.equal(deepLinkPath("id.tasktify.app://auth/callback?next=%2Fdashboard#access_token=x"), "/auth/callback?next=%2Fdashboard#access_token=x");
assert.equal(deepLinkPath("https://tasktify.id/x"), undefined);

assert.equal(detailHref("tasks", "TSK 1"), "/tasks/detail?id=TSK%201");
assert.equal(appHref("/tasks/TSK-1"), "/tasks/detail?id=TSK-1");
assert.equal(appHref("/market/abc"), "/market/detail?id=abc");
assert.equal(appHref("/tasks/detail?id=1"), "/tasks/detail?id=1");
assert.equal(appHref("/chat?open=1"), "/chat?open=1");
assert.equal(appHref("https://example.com/tasks/1"), "https://example.com/tasks/1");
console.log("links ok");
