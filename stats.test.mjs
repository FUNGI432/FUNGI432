import test from "node:test";
import assert from "node:assert/strict";
import { summarise, draw, walk } from "./stats.mjs";

const day = (weekday, contributionCount) => ({ date: "2026-01-01", weekday, contributionCount });
const repo = (o) => ({ languages: { edges: Object.entries(o).map(([name, size]) => ({ size, node: { name } })) } });
const user = { createdAt: "2026-01-01T00:00:00Z", contributionsCollection: { contributionCalendar: { totalContributions: 5, weeks: [{ contributionDays: [day(0, 0), day(1, 5)] }] } }, repositories: { totalCount: 3, nodes: [repo({ Kotlin: 10 }), repo({ CSS: 9e6, Kotlin: 1e6 }), repo({})] } };

test("counts days, active days and languages", () => {
  const s = summarise(user, new Date("2026-01-11T12:00:00Z"));
  assert.deepEqual([s.days, s.active, s.total, s.repos], [10, 1, 5, 3]);
  assert.deepEqual(s.languages.map((l) => l.name), ["Kotlin", "CSS"]);
});
test("the drop visits every active day, in order", () => {
  const { at, seconds, css } = walk([{ x: 0, y: 0 }, { x: 230, y: 0 }, { x: 231, y: 0 }]);
  assert.deepEqual(at, [0, 1, 1.3]);
  assert.ok(seconds > at.at(-1)); assert.equal(css.match(/%\{/g).length, 4);
  assert.equal(walk([{ x: 0, y: 0 }]).seconds, 0);
});
test("draws a picture even for an empty account", () => {
  const s = summarise({ ...user, repositories: { totalCount: 0, nodes: [] }, contributionsCollection: { contributionCalendar: { totalContributions: 0, weeks: [] } } });
  assert.doesNotMatch(draw(s, () => ""), /NaN|undefined|Infinity/);
});
