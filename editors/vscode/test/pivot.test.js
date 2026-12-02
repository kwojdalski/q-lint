// The result panel's pivot (#3173, media/pivot.js): its time buckets, its
// client engine, the q it writes for the process, and the page's controls,
// run under node. test/pivot_q.test.js runs the q on a real process and
// holds it to the engine here.
const test = require("node:test");
const assert = require("node:assert");
const P = require("../media/pivot.js");
const { loadPage } = require("./pagedom.js");

const NUMERIC = [5, 6, 7, 8, 9];
const TEMPORAL = [12, 13, 14, 15, 16, 17, 18, 19];

/// A grid as grid.ts's toGrid makes it, from [name, type, cells, values?]:
/// ranked as GRID ranks, by the values where given, else by text.
function grid(columns) {
  return {
    columns: columns.map(([name, type]) => ({ name, type, typeName: "", key: false, numeric: NUMERIC.includes(type), temporal: TEMPORAL.includes(type) })),
    cells: columns.map(([, , cells]) => cells),
    values: columns.map(([, type, cells, values]) => values ?? (NUMERIC.includes(type) ? cells.map((c) => (c === "" ? null : Number(c))) : null)),
    rank: columns.map(([, , cells, values]) => {
      const keys = values ?? cells;
      const order = [...new Set(keys)].sort((a, b) => (a === null ? -1 : b === null ? 1 : typeof a === "number" ? a - b : a < b ? -1 : a > b ? 1 : 0));
      return keys.map((k) => order.indexOf(k));
    }),
    total: columns[0][2].length,
  };
}

const all = (g) => g.cells[0].map((_, i) => i);

test("a time column's bucket is q's xbar of it, written as q writes the type", () => {
  const ts = grid([["t", 12, ["2025.01.02D10:17:33.123456789", "1999.12.31D23:59:59.999999999", "", "0Wp"]]]);
  const at = (bucket, r) => P.bucketOf(ts, 0, bucket, r).label;
  assert.strictEqual(at("5m", 0), "2025.01.02D10:15:00.000000000");
  assert.strictEqual(at("4h", 0), "2025.01.02D08:00:00.000000000");
  assert.strictEqual(at("1s", 1), "1999.12.31D23:59:59.000000000");
  assert.strictEqual(at("1D", 0), "2025.01.02");
  // From a Monday, as `week$ and 2000.01.03+7 xbar d-2000.01.03.
  assert.strictEqual(at("1W", 0), "2024.12.30");
  assert.strictEqual(at("1M", 0), "2025.01");
  assert.strictEqual(at("3M", 1), "1999.10");
  assert.strictEqual(at("1Y", 0), "2025.01");
  // A null is its own bucket, first; an infinity is its own text.
  assert.deepStrictEqual(P.bucketOf(ts, 0, "5m", 2), { key: null, label: "" });
  assert.strictEqual(at("5m", 3), "0Wp");
  // A timespan floors towards minus infinity, as div does.
  const span = grid([["n", 16, ["-0D00:00:30.000000000", "1D02:17:00.000000000"]]]);
  assert.strictEqual(P.bucketOf(span, 0, "1m", 0).label, "-0D00:01:00.000000000");
  assert.strictEqual(P.bucketOf(span, 0, "1D", 1).label, "1D00:00:00.000000000");
  // Time, second and minute from their numbers.
  const time = grid([["t", 19, ["10:17:33.123"], [37053123]], ["s", 18, ["10:17:33"], [37053]], ["m", 17, ["10:17"], [617]]]);
  assert.strictEqual(P.bucketOf(time, 0, "5m", 0).label, "10:15:00.000");
  assert.strictEqual(P.bucketOf(time, 1, "15s", 0).label, "10:17:30");
  assert.strictEqual(P.bucketOf(time, 2, "1h", 0).label, "10:00");
  // A date by week and month, a month by quarter, a datetime by its date.
  const dates = grid([["d", 14, ["2025.01.08"], [9139]], ["m", 13, ["2025.05"], [304]], ["z", 15, ["1999.12.31T12:00:00.000"], [-0.5]]]);
  assert.strictEqual(P.bucketOf(dates, 0, "1W", 0).label, "2025.01.06");
  assert.strictEqual(P.bucketOf(dates, 0, "1M", 0).label, "2025.01");
  assert.strictEqual(P.bucketOf(dates, 1, "3M", 0).label, "2025.04");
  assert.strictEqual(P.bucketOf(dates, 2, "1D", 0).label, "1999.12.31");
});

test("each bucket's q is the parse tree of what the page computes, its literal of the column's type", () => {
  assert.strictEqual(P.bucketTree(12, "5m", "`t"), "(xbar;0D00:05:00;`t)");
  assert.strictEqual(P.bucketTree(16, "4h", "`t"), "(xbar;0D04:00:00;`t)");
  assert.strictEqual(P.bucketTree(16, "1D", "`t"), "(xbar;1D;`t)");
  assert.strictEqual(P.bucketTree(19, "5m", "`t"), "(xbar;300000;`t)");
  assert.strictEqual(P.bucketTree(18, "15s", "`t"), "(xbar;15;`t)");
  assert.strictEqual(P.bucketTree(17, "1h", "`t"), "(xbar;60;`t)");
  assert.strictEqual(P.bucketTree(12, "1D", "`t"), "($;enlist`date;`t)");
  assert.strictEqual(P.bucketTree(14, "1W", "`d"), "(+;2000.01.03;(xbar;7;(-;`d;2000.01.03)))");
  assert.strictEqual(P.bucketTree(13, "1Y", "`m"), "(xbar;12;`m)");
  assert.strictEqual(P.bucketTree(15, "3M", "`z"), "(xbar;3;($;enlist`month;`z))");
  // Offered only where a bucket holds more than one value.
  assert.deepStrictEqual(P.bucketsFor(17), ["5m", "15m", "30m", "1h", "4h"]);
  assert.deepStrictEqual(P.bucketsFor(13), ["3M", "1Y"]);
  assert.deepStrictEqual(P.bucketsFor(11), []);
});

test("a time column added picks the finest bucket that makes at most 200 rows", () => {
  // A second apart for an hour: 3,600 values, 60 minutes, 12 five-minute buckets.
  const cells = Array.from({ length: 3600 }, (_, i) => `2025.01.02D10:${String(Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}.000000000`);
  const g = grid([["t", 12, cells]]);
  assert.strictEqual(P.autoBucket(g, 0, all(g)), "1m");
  assert.strictEqual(P.autoBucket(g, 0, all(g), 20), "5m");
  // Few values already: each value.
  assert.strictEqual(P.autoBucket(g, 0, [0, 1, 2]), "");
  assert.deepStrictEqual(P.defaultPivot(g, all(g)).rows, [{ column: 0, bucket: "1m" }]);
});

/// Trades: two syms, two sides, five-minute times, sizes and prices.
const TRADES = grid([
  ["sym", 11, ["b", "a", "b", "a", "a", "b"]],
  ["side", 11, ["buy", "sell", "sell", "buy", "buy", "buy"]],
  ["time", 12, ["2025.01.02D10:01:00.000000000", "2025.01.02D10:02:00.000000000", "2025.01.02D10:06:00.000000000", "2025.01.02D10:07:00.000000000", "2025.01.02D10:03:00.000000000", "2025.01.02D10:09:00.000000000"]],
  ["size", 7, ["10", "20", "30", "", "50", "60"]],
  ["px", 9, ["1", "2", "3", "4", "5", "9"]],
]);

test("rows by several columns, a time one by its bucket, sorted by their keys as q's by sorts", () => {
  const spec = { rows: [{ column: 0, bucket: "" }, { column: 2, bucket: "5m" }], pivot: null, values: [{ agg: "count", column: -1 }, { agg: "sum", column: 3 }], totals: false, sort: null };
  const t = P.pivotTable(TRADES, all(TRADES), spec);
  assert.deepStrictEqual(t.keys, ["sym", "time"]);
  assert.deepStrictEqual(t.columns, ["count", "sum_size"]);
  assert.deepStrictEqual(t.rows, [["a", "2025.01.02D10:00:00.000000000"], ["a", "2025.01.02D10:05:00.000000000"], ["b", "2025.01.02D10:00:00.000000000"], ["b", "2025.01.02D10:05:00.000000000"]]);
  // a's 10:05 group holds a null size only: q's sum of it is 0.
  assert.deepStrictEqual(t.cells, [["2", "70"], ["1", "0"], ["1", "10"], ["2", "90"]]);
  assert.strictEqual(t.total, null);
});

test("a total is of the rows, not of the cells: an average's, a median's and a deviation's are right", () => {
  const spec = { rows: [{ column: 0, bucket: "" }], pivot: { column: 1, bucket: "" }, values: [{ agg: "avg", column: 4 }], totals: true, sort: null };
  const t = P.pivotTable(TRADES, all(TRADES), spec);
  // a: buy 4,5 sell 2; b: buy 1,9 sell 3.
  assert.deepStrictEqual(t.columns, ["buy", "sell", "total"]);
  assert.deepStrictEqual(t.cells, [["4.5", "2", "3.66666666667"], ["5", "3", "4.33333333333"]]);
  // buy over 1 4 5 9 is 4.75, not the mean of 4.5 and 5; every row's is 4.
  assert.deepStrictEqual(t.total, ["4.75", "2.5", "4"]);
  const med = P.pivotTable(TRADES, all(TRADES), { ...spec, values: [{ agg: "med", column: 4 }, { agg: "dev", column: 4 }] });
  assert.deepStrictEqual(med.columns, ["buy_med_px", "sell_med_px", "buy_dev_px", "sell_dev_px", "total_med_px", "total_dev_px"]);
  assert.deepStrictEqual(med.total, ["4.5", "2.5", "2.86138078556", "0.5", "3.5", "2.58198889747"]);
});

test("count, count distinct, first and last: first and last in the result's order, whatever the grid's sort", () => {
  const spec = { rows: [{ column: 0, bucket: "" }], pivot: null, values: [{ agg: "count", column: 3 }, { agg: "countDistinct", column: 1 }, { agg: "first", column: 4 }, { agg: "last", column: 1 }], totals: true, sort: null };
  const t = P.pivotTable(TRADES, [5, 4, 3, 2, 1, 0], spec);
  assert.deepStrictEqual(t.columns, ["count_size", "count_distinct_side", "first_px", "last_side"]);
  assert.deepStrictEqual(t.cells, [["2", "2", "2", "buy"], ["3", "2", "1", "buy"]]);
  assert.deepStrictEqual(t.total, ["5", "2", "1", "buy"]);
  // A numeric aggregation of a symbol is refused, with why.
  assert.match(P.pivotTable(TRADES, all(TRADES), { ...spec, values: [{ agg: "sum", column: 1 }] }).error, /numeric column/);
  assert.strictEqual(P.canAggregate(TRADES, "med", 1), false);
  assert.strictEqual(P.canAggregate(TRADES, "first", 1), true);
});

test("a cell's rows, for the grid to show: a pivot cell's, a total column's, the total row's", () => {
  const spec = { rows: [{ column: 0, bucket: "" }], pivot: { column: 1, bucket: "" }, values: [{ agg: "count", column: -1 }], totals: true, sort: null };
  const t = P.pivotTable(TRADES, all(TRADES), spec);
  assert.deepStrictEqual(t.members(0, 0), [3, 4]);
  assert.deepStrictEqual(t.members(0, 2), [1, 3, 4]);
  assert.deepStrictEqual(t.members(-1, 1), [1, 2]);
  assert.deepStrictEqual(t.members(-1, 2), [0, 1, 2, 3, 4, 5]);
});

test("at most PIVOT_COLUMNS values become columns, and the note says how many were left out", () => {
  const n = 105;
  const g = grid([["k", 11, Array(n).fill("a")], ["v", 11, Array.from({ length: n }, (_, i) => `v${String(i).padStart(3, "0")}`)]]);
  const t = P.pivotTable(g, all(g), { rows: [{ column: 0, bucket: "" }], pivot: { column: 1, bucket: "" }, values: [{ agg: "count", column: -1 }], totals: true, sort: null });
  assert.strictEqual(t.columns.length, P.PIVOT_COLUMNS + 1);
  assert.match(t.note, /first 100 of 105 values of v/);
  // The total column still counts every row.
  assert.strictEqual(t.cells[0].at(-1), "105");
});

test("sorted by a key or a value, the total row staying last and a blank last either way", () => {
  const table = { keys: ["s"], columns: ["n"], rows: [["b"], ["a"], ["c"]], ranks: [[1], [0], [2]], cells: [["2"], [""], ["-0w"]], total: ["1"] };
  assert.deepStrictEqual(P.pivotOrder(table, { column: 0, descending: false }), [1, 0, 2]);
  assert.deepStrictEqual(P.pivotOrder(table, { column: 0, descending: true }), [2, 0, 1]);
  assert.deepStrictEqual(P.pivotOrder(table, { column: 1, descending: false }), [2, 0, 1]);
  assert.deepStrictEqual(P.pivotOrder(table, { column: 1, descending: true }), [0, 2, 1]);
  assert.deepStrictEqual(P.pivotOrder(table, null), [0, 1, 2]);
});

test("a saved #925 pivot is read as this one's, and a column or bucket that does not fit is dropped", () => {
  assert.deepStrictEqual(P.pivotSpec(TRADES, { row: 0, column: 1, value: 3, agg: "sum" }), { rows: [{ column: 0, bucket: "" }], pivot: { column: 1, bucket: "" }, values: [{ agg: "sum", column: 3 }], totals: false, sort: null });
  const s = P.pivotSpec(TRADES, { rows: [{ column: 2, bucket: "1h" }, { column: 0, bucket: "5m" }, { column: 9 }], pivot: { column: 2 }, values: [{ agg: "count", column: -1 }, { agg: "count", column: -1 }, { agg: "nope", column: 1 }], totals: true });
  assert.deepStrictEqual(s, { rows: [{ column: 2, bucket: "1h" }, { column: 0, bucket: "" }], pivot: null, values: [{ agg: "count", column: -1 }, { agg: "count", column: 1 }], totals: true, sort: null });
  assert.strictEqual(P.pivotSpec(TRADES, { rows: [] }), null);
});

test("the q: a functional select wrapping the result's query, pivoted as code.kx.com's pivoting-tables does", () => {
  const spec = { rows: [{ column: 0, bucket: "" }, { column: 2, bucket: "5m" }], pivot: { column: 1, bucket: "" }, values: [{ agg: "sum", column: 3 }, { agg: "count", column: -1 }], totals: true, sort: null };
  assert.strictEqual(
    P.pivotQuery(TRADES, spec, "select from trade where date=.z.d / today").query,
    [
      "{[t]",
      " t:0!t;",
      " g:`g0`g1!(`sym;(xbar;0D00:05:00;`time));",
      " a:`a0`a1!((sum;`size);(count;`i));",
      " r:0!?[t;();g,(enlist`p)!enlist `side;a];",
      " P:100 sublist asc distinct r`p;",
      ' x:exec (((`$(string P),\\:"_sum_size")!(p!a0)P),((`$(string P),\\:"_count")!(p!a1)P)) by g0:g0,g1:g1 from r;',
      " x:0!x lj `g0`g1`total_sum_size`total_count xcol ?[t;();g;a];",
      ' w:exec (((`$(string P),\\:"_sum_size")!(p!a0)P),((`$(string P),\\:"_count")!(p!a1)P)) from 0!?[t;();(enlist`p)!enlist `side;a];',
      " x:x,enlist ({first 0#x} each `g0`g1#flip x),w,`total_sum_size`total_count!value first 0!?[t;();0b;a];",
      " `sym`time xcol x}[(",
      " select from trade where date=.z.d / today",
      " )]",
    ].join("\n"),
  );
  // A name no symbol literal writes is cast from its string; one name is enlisted.
  const odd = grid([["my sym", 11, ["a"]], ["a\"b", 9, ["1"]]]);
  const q = P.pivotQuery(odd, { rows: [{ column: 0, bucket: "" }], pivot: null, values: [{ agg: "med", column: 1 }, { agg: "countDistinct", column: 0 }, { agg: "count", column: 0 }], totals: false, sort: null }, "t").query;
  assert.match(q, / g:\(enlist`g0\)!enlist \(`\$"my sym"\);/);
  assert.match(q, / a:`a0`a1`a2!\(\(med;\(`\$"a\\"b"\)\);\(count;\(distinct;\(`\$"my sym"\)\)\);\(count;\(where;\(not;\(null;\(`\$"my sym"\)\)\)\)\)\);/);
  assert.match(q, / \(`\$\("my sym";"med_a\\"b";"count_distinct_my sym";"count_my sym"\)\) xcol x\}\[\(/);
  assert.match(P.pivotQuery(TRADES, { ...spec, values: [{ agg: "avg", column: 1 }] }).error, /numeric column/);
});

/// The page's pivot of TRADES, with the parts `pivotFeatures` turns on.
function pivotPage(pivotFeatures, code = "select from trade") {
  const page = loadPage(undefined);
  page.send({ type: "result", id: "s.1", run: 1, view: "pivot", process: "dev", code, millis: 1, limit: 10000, grid: TRADES, ...(pivotFeatures ? { pivotFeatures } : {}) });
  return page;
}
const ON = { buckets: true, totals: true, drilldown: true, sort: true, query: true, server: true, wrappable: true };
const OFF = { buckets: false, totals: false, drilldown: false, sort: false, query: false, server: false, wrappable: true };
const pivotView = (page) => page.body.all((e) => e.className === "pivot-view")[0];
const selects = (page) => pivotView(page).all((e) => e.tagName === "SELECT");

test("the page: a row group added, a time column by its bucket, totals, sorting and the q (#3173)", () => {
  const page = pivotPage(ON);
  // By sym (two values, as side, and first), counting the rows and summing
  // size, with totals.
  assert.deepStrictEqual(page.rendered().pivot.columns, ["sym", "count", "sum_size"]);
  assert.deepStrictEqual(page.rendered().pivot.total, ["6", "170"]);
  // + row: time, which picks no bucket for six values; then 5m.
  const add = selects(page)[1];
  add.value = "2";
  add.fire("change");
  assert.deepStrictEqual(page.state.pivot.rows, [{ column: 0, bucket: "" }, { column: 2, bucket: "" }]);
  const bucket = selects(page)[2];
  assert.deepStrictEqual(bucket.children.map((o) => o.value), ["", ...P.bucketsFor(12)]);
  bucket.value = "5m";
  bucket.fire("change");
  assert.deepStrictEqual(page.rendered().pivot.first, ["a", "2025.01.02D10:00:00.000000000", "2", "70"]);
  assert.strictEqual(page.rendered().pivot.rows, 4);
  // Sorted by sum_size, descending on a second click.
  const header = () => pivotView(page).all((e) => e.tagName === "TH" && e.textContent === "sum_size")[0];
  header().fire("click");
  header().fire("click");
  assert.strictEqual(header().getAttribute("aria-sort"), "descending");
  assert.deepStrictEqual(page.rendered().pivot.first, ["b", "2025.01.02D10:05:00.000000000", "2", "90"]);
  // The q, and Copy Query.
  assert.match(page.rendered().pivot.query, /\(xbar;0D00:05:00;`time\)/);
  page.button("Copy Query").fire("click");
  assert.deepStrictEqual(page.posted.at(-1), { type: "copyText", id: "s.1", text: page.rendered().pivot.query });
  // Totals off.
  const totals = pivotView(page).all((e) => e.tagName === "INPUT" && e.type === "checkbox")[0];
  totals.checked = false;
  totals.fire("change");
  assert.strictEqual(page.rendered().pivot.total, undefined);
});

test("the page: a cell clicked shows its rows in the grid, until Drill-down clears them (#3173)", () => {
  const page = pivotPage(ON);
  // a's count: rows 1, 3 and 4.
  const a = pivotView(page).all((e) => e.tagName === "TR").find((tr) => tr.children[0].textContent === "a");
  a.children[1].fire("click");
  assert.strictEqual(page.state.view, "grid");
  assert.deepStrictEqual(page.posted.filter((m) => m.type === "rendered").at(-1).rows, [1, 3, 4]);
  const clear = page.button("Drill-down \u00d7");
  assert.match(clear.title, /sym = a/);
  clear.fire("click");
  assert.deepStrictEqual(page.posted.filter((m) => m.type === "rendered").at(-1).rows, [0, 1, 2, 3, 4, 5]);
  assert.strictEqual(page.button("Drill-down \u00d7"), undefined);
});

test("the page: Run on process asks for the spec, and draws the table the process answers (#3173)", () => {
  const page = pivotPage(ON);
  page.button("Run on process").fire("click");
  const asked = () => page.posted.filter((m) => m.type === "pivotRun").at(-1);
  const ask = asked();
  assert.deepStrictEqual([ask.type, ask.id, ask.spec.rows], ["pivotRun", "s.1", [{ column: 0, bucket: "" }]]);
  assert.match(pivotView(page).all((e) => e.className === "note")[0].textContent, /Running on dev/);
  // The process's table: sym, count, sum_size and its total row.
  const answer = grid([["sym", 11, ["a", "b", ""]], ["count", 7, ["400", "200", "600"]], ["sum_size", 7, ["4000", "2000", "6000"]]]);
  page.send({ type: "pivotResult", id: "s.1", key: "stale", grid: answer });
  assert.notStrictEqual(page.rendered().pivot.server, "dev", "an answer not asked for is dropped");
  page.send({ type: "pivotResult", id: "s.1", key: ask.key, grid: answer });
  const drawn = page.rendered().pivot;
  assert.deepStrictEqual([drawn.server, drawn.first, drawn.total], ["dev", ["a", "400", "4000"], ["600", "6000"]]);
  assert.match(pivotView(page).all((e) => e.className === "note")[0].textContent, /Computed on dev over the whole result/);
  // Its cells are not drilled into: the page holds none of their rows.
  assert.strictEqual(pivotView(page).all((e) => e.className === "num drill").length, 0);
  // An error says why.
  page.button("Use held rows").fire("click");
  page.button("Run on process").fire("click");
  page.send({ type: "pivotResult", id: "s.1", key: asked().key, error: "dev is a production process" });
  assert.match(pivotView(page).all((e) => e.className === "note")[0].textContent, /Run on process: dev is a production process/);
});

test("the page: each part turned off is gone, and a query it cannot wrap has no q (#3173)", () => {
  const page = pivotPage(OFF);
  const add = selects(page)[1];
  add.value = "2";
  add.fire("change");
  // No bucket menu for the time column added, and no bucket picked.
  assert.deepStrictEqual(page.state.pivot.rows, [{ column: 0, bucket: "" }, { column: 2, bucket: "" }]);
  assert.strictEqual(selects(page).filter((s) => s.children.some((o) => o.value === "5m")).length, 0);
  assert.strictEqual(pivotView(page).all((e) => e.tagName === "INPUT" && e.type === "checkbox").length, 0);
  assert.strictEqual(page.rendered().pivot.total, undefined);
  assert.strictEqual(page.button("Copy Query"), undefined);
  assert.strictEqual(page.button("Run on process"), undefined);
  assert.strictEqual(page.rendered().pivot.query, undefined);
  assert.strictEqual(pivotView(page).all((e) => e.className === "num drill").length, 0);
  assert.strictEqual(pivotView(page).all((e) => e.tagName === "TH" && e.tabIndex === 0).length, 0);
  // On, but the query is no one statement: neither the q nor Run on process.
  const two = pivotPage({ ...ON, wrappable: false }, "a:1\nselect from t");
  assert.strictEqual(two.button("Copy Query"), undefined);
  assert.strictEqual(two.button("Run on process"), undefined);
  // A result sent with no parts named: the page's own are on, no q and no Run.
  const bare = pivotPage(undefined);
  assert.deepStrictEqual(bare.rendered().pivot.total, ["6", "170"]);
  assert.strictEqual(bare.button("Run on process"), undefined);
});
