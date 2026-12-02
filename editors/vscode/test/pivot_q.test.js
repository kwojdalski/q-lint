// The pivot's two engines against each other on a real q (#3173): the q
// pivotQuery writes, run on the process over the whole table, must answer
// the table pivotTable computes over the same rows held by the page - keys,
// names, cells and totals. Needs a q binary, so it runs only when
// QLINT_TEST_Q names one.
const test = require("node:test");
const assert = require("node:assert");
const { connect, skip } = require("./qserver.js");
const { statements } = require("../out/statements.js");
const { toGrid } = require("../out/grid.js");
const P = require("../media/pivot.js");

const SIZE = [25, 200];

// Every temporal type, numbers with nulls, and a column no symbol literal
// names. \P 0: q writes a float to 17 digits, so the comparison is close.
const SERVER = `
\\P 0
\\S 7
n:300;
trade:([] sym:n?\`a\`b\`c\`d; side:n?\`buy\`sell; time:2025.01.02D09:00+n?0D72:00; size:n?100; px:0.01*n?10000; qty:\`int$n?50;
  t:n?24:00:00.000; s:\`second$n?86400; m:\`minute$n?1440; sp:-0D02+n?0D06; d:2025.01.01+n?60; mo:2024.01m+n?24; z:2025.01.01T00:00+n?30f);
trade:update size:0N from trade where i in 5 17 99;
trade:update px:0n from trade where i in 3 44;
trade:(cols[trade],\`$"my col") xcol update mycol:n?\`x\`y from trade;
`;

/// A spec over the table's columns by name.
function spec(grid, rows, pivotOn, values, totals) {
  const at = (name) => {
    const i = grid.columns.findIndex((c) => c.name === name);
    assert.ok(i >= 0, name);
    return i;
  };
  const group = ([name, bucket = ""]) => ({ column: at(name), bucket });
  return {
    rows: rows.map(group),
    pivot: pivotOn ? group(pivotOn) : null,
    values: values.map(([agg, name]) => ({ agg, column: name ? at(name) : -1 })),
    totals,
    sort: null,
  };
}

const SPECS = [
  // Several row groups, a time bucket, a pivot, two aggregations, totals.
  [[["sym"], ["time", "5m"]], ["side"], [["sum", "size"], ["count"]], true],
  // Every aggregation, by the hour.
  [[["time", "1h"]], null, [["avg", "px"], ["med", "size"], ["dev", "px"], ["countDistinct", "sym"], ["first", "side"], ["last", "px"], ["count", "size"], ["min", "px"], ["max", "size"], ["sum", "qty"]], true],
  // Pivoted on a day bucket.
  [[["side"]], ["time", "1D"], [["max", "size"]], true],
  // A date by its week, pivoted on sym, no totals.
  [[["d", "1W"]], ["sym"], [["last", "px"], ["sum", "qty"]], false],
  // A time and a second by their buckets.
  [[["t", "15m"], ["s", "1m"]], null, [["count"]], true],
  // A minute, pivoted on a timespan by the hour.
  [[["m", "30m"]], ["sp", "1h"], [["sum", "px"]], true],
  // A month by its quarter, and a timestamp's month and year.
  [[["mo", "3M"]], null, [["avg", "px"], ["med", "px"]], true],
  [[["time", "1M"]], ["d", "1Y"], [["count"]], true],
  // A datetime by its date, a timespan by the day.
  [[["z", "1D"], ["sp", "1D"]], null, [["dev", "size"]], true],
  // A column no symbol literal names, as a group and as values.
  [[["my col"]], ["sym"], [["sum", "px"], ["avg", "px"], ["countDistinct", "my col"]], true],
  // A float as a group: by its values, as q's by groups them.
  [[["px"]], null, [["count"]], false],
];

/// Whether a cell of the page's and one of q's are the same: the same text,
/// or numbers within a float's last digits - the page writes twelve
/// significant digits, q seventeen.
function same(mine, theirs) {
  if (mine === theirs) {
    return true;
  }
  const a = Number(mine);
  const b = Number(theirs);
  return mine !== "" && theirs !== "" && Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
}

test("the pivot's q on a real process answers the table the page computes (#3173)", { skip }, async (t) => {
  const { connection } = await connect(t, SERVER);
  const held = await connection.queryGrid(statements("trade"), SIZE, 100000);
  assert.ok(held.ok && held.grid, JSON.stringify(held));
  const grid = toGrid(held.grid, -1);
  const rows = grid.cells[0].map((_, i) => i);
  for (const [groups, pivotOn, values, totals] of SPECS) {
    const s = spec(grid, groups, pivotOn, values, totals);
    const label = JSON.stringify([groups, pivotOn, values, totals]);
    const mine = P.pivotTable(grid, rows, s);
    assert.strictEqual(mine.error, undefined, label);
    const { query } = P.pivotQuery(grid, s, "trade");
    assert.strictEqual(statements(query).length, 1, label);
    const answer = await connection.queryGrid(statements(query), SIZE, 100000);
    assert.ok(answer.ok && answer.grid, `${label}: ${JSON.stringify(answer.ok ? answer.gridError : answer.error)}\n${query}`);
    const theirs = P.serverTable(toGrid(answer.grid, -1), s.rows.length, totals);
    assert.deepStrictEqual(theirs.keys, mine.keys, label);
    assert.deepStrictEqual(theirs.columns, mine.columns, label);
    assert.deepStrictEqual(theirs.rows, mine.rows, label);
    mine.cells.forEach((line, i) => {
      line.forEach((cell, j) => assert.ok(same(cell, theirs.cells[i][j]), `${label} row ${mine.rows[i]} ${mine.columns[j]}: page ${cell}, q ${theirs.cells[i][j]}`));
    });
    if (totals) {
      mine.total.forEach((cell, j) => assert.ok(same(cell, theirs.total[j]), `${label} total ${mine.columns[j]}: page ${cell}, q ${theirs.total[j]}`));
    } else {
      assert.strictEqual(theirs.total, null, label);
    }
  }
});
