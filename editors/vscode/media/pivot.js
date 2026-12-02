// The result panel's pivot (#925, #3173), modeled on TimeStored's qStudio and
// Pulse Table Pivot: rows by one or more columns, a time column by a bucket,
// an optional column whose values become columns, several aggregations at
// once, and a total row and column.
//
// Two engines give the same table. `pivotTable` computes it over the rows the
// page holds; `pivotQuery` writes the q that computes it on the process, over
// the whole result, by wrapping the query the result came from. Each is the
// other's test: test/pivot_q.test.js runs the q on a real process and wants
// the table this file computes.
//
// Nothing here touches the DOM. result.js loads it first and test/pivot.test.js
// runs it under node. In a page it sets `qlintPivot` on the global object.
(function (root) {
  "use strict";

  /// Two texts in code point order, as q sorts them: grid.ts's
  /// codePointOrder (#1642).
  function textOrder(a, b) {
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) {
      const x = a.charCodeAt(i);
      const y = b.charCodeAt(i);
      if (x !== y) {
        const sx = x >= 0xd800 && x <= 0xdfff;
        const sy = y >= 0xd800 && y <= 0xdfff;
        return sx !== sy ? (sx ? 1 : -1) : x < y ? -1 : 1;
      }
    }
    return a.length < b.length ? -1 : a.length > b.length ? 1 : 0;
  }

  const NULL_GUID = "00000000-0000-0000-0000-000000000000";

  /// Whether a cell shows a null: blank, as grid.ts writes every null but
  /// a guid's and a char's.
  function isNull(type, text) {
    return text === "" || (type === 2 && text === NULL_GUID) || (type === 10 && text === " ");
  }

  /// A mean, or a pivot's sum, min or max, as shown: twelve significant
  /// digits at most, but every digit of its whole part, so
  /// 123456789012345 is not 123456789012000 (#1487).
  function meanText(x) {
    if (Number.isNaN(x)) {
      return "";
    }
    if (!Number.isFinite(x)) {
      // A sum past the largest float, as q's `sum` gives it (#1492).
      return x < 0 ? "-0w" : "0w";
    }
    return Math.abs(x) >= 1e12 ? String(x) : String(Number(x.toPrecision(12)));
  }

  /// A mean as q's avg gives it, the sum over the count: the running mean
  /// gathers an ulp of error that shows at 1e12 and more (#1735). The
  /// running mean only when the sum is past the largest float.
  function average(sum, running, n) {
    return Number.isFinite(sum) ? sum / n : running;
  }

  // --- time buckets (#3173)

  /// The buckets a time column groups by, as q's `xbar` floors: the
  /// intra-day ones by their seconds, which each divide a day, so a
  /// timestamp's bucket is its date's and its time of day's.
  const INTRADAY = [["1s", 1], ["5s", 5], ["15s", 15], ["1m", 60], ["5m", 300], ["15m", 900], ["30m", 1800], ["1h", 3600], ["4h", 14400]];
  /// The calendar ones: a day, a week from Monday, a month, a quarter, a year.
  const CALENDAR = ["1D", "1W", "1M", "3M", "1Y"];
  const SECONDS = {};
  INTRADAY.forEach(function (b) { SECONDS[b[0]] = b[1]; });

  /// The buckets offered for a column of q type `type`: none but where a
  /// bucket holds more than one value. A datetime groups by its date and
  /// coarser only: its float days are no exact time of day.
  function bucketsFor(type) {
    const intraday = function (from) { return INTRADAY.filter(function (b) { return b[1] >= from; }).map(function (b) { return b[0]; }); };
    switch (type) {
      case 12: return intraday(1).concat(CALENDAR);
      case 16: return intraday(1).concat(["1D"]);
      case 19: return intraday(1);
      case 18: return intraday(5);
      case 17: return intraday(300);
      case 14: return ["1W", "1M", "3M", "1Y"];
      case 13: return ["3M", "1Y"];
      case 15: return CALENDAR.slice();
      default: return [];
    }
  }

  const DAY_NS = 86400000000000n;

  /// `a` divided by `b`, rounded down, as q's `div`: BigInt's `/` rounds
  /// towards zero.
  function floorDiv(a, b) {
    const q = a / b;
    return (a % b !== 0n && (a < 0n) !== (b < 0n)) ? q - 1n : q;
  }

  /// Days from 2000.01.01 to the date y.m.d of the proleptic Gregorian
  /// calendar, as q counts a date.
  function daysOf(y, m, d) {
    y -= m <= 2 ? 1 : 0;
    const era = Math.floor(y / 400);
    const yoe = y - era * 400;
    const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
    const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
    return era * 146097 + doe - 730425;
  }

  /// The [y, m, d] `days` from 2000.01.01.
  function civil(days) {
    const z = days + 730425;
    const era = Math.floor(z / 146097);
    const doe = z - era * 146097;
    const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
    const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
    const mp = Math.floor((5 * doy + 2) / 153);
    const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
    const m = mp < 10 ? mp + 3 : mp - 9;
    return [yoe + era * 400 + (m <= 2 ? 1 : 0), m, d];
  }

  function pad(n, width) {
    let s = String(n);
    while (s.length < width) {
      s = "0" + s;
    }
    return s;
  }

  /// q's `string` of each temporal type, from its own units since 2000.01.01.
  function dateText(days) {
    const c = civil(days);
    return pad(c[0], 4) + "." + pad(c[1], 2) + "." + pad(c[2], 2);
  }
  function monthText(months) {
    return pad(2000 + Math.floor(months / 12), 4) + "." + pad(((months % 12) + 12) % 12 + 1, 2);
  }
  /// h:m:s of `units` of `per` a second, `digits` of them after the point.
  function clock(units, per, digits) {
    const s = units / per;
    const text = pad(s / 3600n, 2) + ":" + pad((s / 60n) % 60n, 2) + ":" + pad(s % 60n, 2);
    return digits > 0 ? text + "." + pad(units % per, digits) : text;
  }
  function timestampText(ns) {
    const days = floorDiv(ns, DAY_NS);
    return dateText(Number(days)) + "D" + clock(ns - days * DAY_NS, 1000000000n, 9);
  }
  function timespanText(ns) {
    const a = ns < 0n ? -ns : ns;
    return (ns < 0n ? "-" : "") + String(a / DAY_NS) + "D" + clock(a % DAY_NS, 1000000000n, 9);
  }
  function timeText(ms) {
    const a = BigInt(Math.abs(ms));
    return (ms < 0 ? "-" : "") + clock(a, 1000n, 3);
  }
  function secondText(s) {
    return (s < 0 ? "-" : "") + clock(BigInt(Math.abs(s)), 1n, 0);
  }
  function minuteText(m) {
    const a = Math.abs(m);
    return (m < 0 ? "-" : "") + pad(Math.floor(a / 60), 2) + ":" + pad(a % 60, 2);
  }

  /// A timestamp's or a timespan's nanoseconds from its text, exactly: its
  /// number is past 2^53 and rounded. Undefined for any other text.
  function nanos(type, text) {
    if (type === 12) {
      const m = /^(\d{4})\.(\d{2})\.(\d{2})D(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?$/.exec(text);
      if (!m) {
        return undefined;
      }
      const day = BigInt(daysOf(Number(m[1]), Number(m[2]), Number(m[3])));
      return day * DAY_NS + ((BigInt(m[4]) * 60n + BigInt(m[5])) * 60n + BigInt(m[6])) * 1000000000n + BigInt((m[7] || "").padEnd(9, "0") || "0");
    }
    const m = /^(-?)(\d+)D(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?$/.exec(text);
    if (!m) {
      return undefined;
    }
    const v = BigInt(m[2]) * DAY_NS + ((BigInt(m[3]) * 60n + BigInt(m[4])) * 60n + BigInt(m[5])) * 1000000000n + BigInt((m[6] || "").padEnd(9, "0") || "0");
    return m[1] === "-" ? -v : v;
  }

  /// The day a timestamp's or a datetime's text falls on, from 2000.01.01.
  function dayOfText(text) {
    const m = /^(\d{4})\.(\d{2})\.(\d{2})[DT]/.exec(text);
    return m ? daysOf(Number(m[1]), Number(m[2]), Number(m[3])) : undefined;
  }

  /// A row's bucket of column `c` by `bucket`, as `xbar` (or a cast to a
  /// date or a month) gives it: {key, label}, key a number or a BigInt to
  /// sort by and label q's text of the bucket. A null's key is null; a cell
  /// that is no time (an infinity) is its own text, sorted last.
  function bucketOf(grid, c, bucket, r) {
    const type = grid.columns[c].type;
    const text = grid.cells[c][r];
    if (text === "") {
      return { key: null, label: "" };
    }
    const odd = { key: "~" + text, label: text };
    const value = grid.values[c] ? grid.values[c][r] : null;
    const seconds = SECONDS[bucket];
    if (seconds !== undefined) {
      if (type === 12 || type === 16) {
        const ns = nanos(type, text);
        if (ns === undefined) {
          return odd;
        }
        const b = BigInt(seconds) * 1000000000n;
        const k = floorDiv(ns, b) * b;
        return { key: k, label: type === 12 ? timestampText(k) : timespanText(k) };
      }
      if (value === null || !Number.isFinite(value)) {
        return odd;
      }
      const per = type === 19 ? seconds * 1000 : type === 18 ? seconds : seconds / 60;
      const k = Math.floor(value / per) * per;
      return { key: k, label: type === 19 ? timeText(k) : type === 18 ? secondText(k) : minuteText(k) };
    }
    if (type === 16 && bucket === "1D") {
      const ns = nanos(type, text);
      if (ns === undefined) {
        return odd;
      }
      const k = floorDiv(ns, DAY_NS) * DAY_NS;
      return { key: k, label: timespanText(k) };
    }
    // The calendar buckets: of a date, from a timestamp's or a datetime's.
    let months = type === 13 && value !== null ? value : undefined;
    let days = type === 14 ? value : type === 12 || type === 15 ? dayOfText(text) : undefined;
    if (months === undefined && (days === undefined || days === null || !Number.isFinite(days))) {
      return odd;
    }
    if (bucket === "1D") {
      return { key: days, label: dateText(days) };
    }
    if (bucket === "1W") {
      // From a Monday: 2000.01.03 is day 2.
      const k = 2 + Math.floor((days - 2) / 7) * 7;
      return { key: k, label: dateText(k) };
    }
    if (months === undefined) {
      const c3 = civil(days);
      months = (c3[0] - 2000) * 12 + c3[1] - 1;
    }
    const step = bucket === "3M" ? 3 : bucket === "1Y" ? 12 : 1;
    const k = Math.floor(months / step) * step;
    return { key: k, label: monthText(k) };
  }

  /// The q expression of column `ref`, of q type `type`, by `bucket`: what
  /// `bucketOf` computes, as a parse tree.
  function bucketTree(type, bucket, ref) {
    const seconds = SECONDS[bucket];
    if (seconds !== undefined) {
      if (type === 12 || type === 16) {
        return "(xbar;0D" + clock(BigInt(seconds), 1n, 0) + ";" + ref + ")";
      }
      return "(xbar;" + (type === 19 ? seconds * 1000 : type === 18 ? seconds : seconds / 60) + ";" + ref + ")";
    }
    if (type === 16) {
      return "(xbar;1D;" + ref + ")";
    }
    const date = type === 14 ? ref : "($;enlist`date;" + ref + ")";
    const month = type === 13 ? ref : "($;enlist`month;" + ref + ")";
    switch (bucket) {
      case "1D": return date;
      case "1W": return "(+;2000.01.03;(xbar;7;(-;" + date + ";2000.01.03)))";
      case "1M": return month;
      case "3M": return "(xbar;3;" + month + ")";
      default: return "(xbar;12;" + month + ")";
    }
  }

  /// How many groups `bucket` makes of column `c` over `rows`, counting no
  /// further than `most` + 1.
  function bucketCount(grid, c, bucket, rows, most) {
    const seen = new Set();
    for (let i = 0; i < rows.length && seen.size <= most; i++) {
      const b = bucket ? bucketOf(grid, c, bucket, rows[i]) : { key: grid.rank[c] ? grid.rank[c][rows[i]] : grid.cells[c][rows[i]] };
      seen.add(typeof b.key === "bigint" ? "n" + b.key : String(b.key));
    }
    return seen.size;
  }

  /// The most rows a bucket is chosen to make by itself.
  const AUTO_ROWS = 200;

  /// The bucket a time column starts with: none when its values are at most
  /// `most` (AUTO_ROWS) already, else the finest that makes at most `most`
  /// groups, else the coarsest.
  function autoBucket(grid, c, rows, most) {
    const limit = most || AUTO_ROWS;
    const offered = bucketsFor(grid.columns[c].type);
    if (offered.length === 0 || bucketCount(grid, c, "", rows, limit) <= limit) {
      return "";
    }
    for (let i = 0; i < offered.length; i++) {
      if (bucketCount(grid, c, offered[i], rows, limit) <= limit) {
        return offered[i];
      }
    }
    return offered[offered.length - 1];
  }

  // --- aggregations

  /// The aggregations, by id: their name in q, whether they take a numeric
  /// column only, and what the column a value is called starts with.
  const AGGREGATIONS = ["count", "sum", "avg", "min", "max", "first", "last", "med", "dev", "countDistinct"];
  const AGG_INFO = {
    count: { label: "count", numeric: false },
    sum: { label: "sum", numeric: true },
    avg: { label: "avg", numeric: true },
    min: { label: "min", numeric: true },
    max: { label: "max", numeric: true },
    first: { label: "first", numeric: false },
    last: { label: "last", numeric: false },
    med: { label: "med", numeric: true },
    dev: { label: "dev", numeric: true },
    countDistinct: { label: "count distinct", numeric: false },
  };

  /// Whether column `c` is a general one: a list of strings or of anything,
  /// which q's `null` does not test an item of.
  function general(column) {
    return column.type === 0 || column.type >= 77;
  }

  /// The name a value's column has: `count` for the rows, else the
  /// aggregation and the column (`sum_px`, `count_distinct_sym`).
  function valueName(grid, v) {
    if (v.agg === "count" && v.column < 0) {
      return "count";
    }
    return (v.agg === "countDistinct" ? "count_distinct" : v.agg) + "_" + grid.columns[v.column].name;
  }

  /// `agg` of column `c` over `list`, rows in their order in the result, as
  /// q's aggregate of the column gives it, as text:
  /// - count: the rows (`c` -1), or the values not null; a general column's
  ///   rows, as q counts its items.
  /// - count distinct: the values, a null one of them, by the ranks q gave,
  ///   so floats q keeps apart are apart (#3070).
  /// - first, last: the cell, as the grid shows it.
  /// - sum, avg, min, max, med, dev: of a numeric column. An infinity is a
  ///   value, as q's aggregates take it (#3077): a float's is 0w, so a sum
  ///   holding one is 0w and one holding both is a null; a whole number's is
  ///   the largest its type holds, and its sum wraps as q's does (a long's
  ///   is a long, a short's or an int's an int). Of nulls only, q's: a sum
  ///   of 0, a min of 0W, a max of -0W, an avg, med and dev null.
  /// - med: q's, which sorts the nulls first and averages the middle two
  ///   leaving a null out.
  function aggregate(grid, agg, c, list) {
    if (agg === "count") {
      if (c < 0 || general(grid.columns[c])) {
        return String(list.length);
      }
      const type = grid.columns[c].type;
      const cells = grid.cells[c];
      return String(list.filter(function (r) { return !isNull(type, cells[r]); }).length);
    }
    if (agg === "countDistinct") {
      const rank = grid.rank[c] && grid.rank[c].length === grid.cells[c].length ? grid.rank[c] : null;
      const cells = grid.cells[c];
      const seen = new Set();
      list.forEach(function (r) { seen.add(rank ? rank[r] : cells[r]); });
      return String(seen.size);
    }
    if (agg === "first" || agg === "last") {
      return list.length === 0 ? "" : grid.cells[c][list[agg === "first" ? 0 : list.length - 1]];
    }
    const column = grid.columns[c];
    const numbers = grid.values[c];
    const whole = [5, 6, 7].indexOf(column.type) >= 0;
    // A whole column's bits, and its infinity.
    const bits = !whole ? 0 : column.type === 7 ? 64 : column.type === 6 ? 32 : 16;
    const top = whole ? (1n << BigInt(bits - 1)) - 1n : 0n;
    const cells = grid.cells[c];
    // `values` holds an infinity as a null: the cell tells them apart.
    const infinity = function (r) {
      return numbers[r] === null && /^-?0w$/i.test(cells[r]) ? (cells[r].charAt(0) === "-" ? -1 : 1) : 0;
    };
    if (agg === "med") {
      // q's: {avg x(<x)@_.5*-1 0+#x}, a null the least of all.
      const xs = list.map(function (r) {
        const inf = infinity(r);
        return inf === 0 ? numbers[r] : whole ? inf * Number(top) : inf * Infinity;
      });
      xs.sort(function (a, b) { return a === null ? (b === null ? 0 : -1) : b === null ? 1 : a - b; });
      if (xs.length === 0) {
        return "";
      }
      const pair = [xs[Math.floor((xs.length - 1) / 2)], xs[Math.floor(xs.length / 2)]].filter(function (x) { return x !== null; });
      return pair.length === 0 ? "" : meanText(pair.length === 1 ? pair[0] : (pair[0] + pair[1]) / 2);
    }
    if (agg === "dev") {
      const xs = [];
      list.forEach(function (r) {
        const inf = infinity(r);
        if (inf !== 0) {
          xs.push(whole ? inf * Number(top) : inf * Infinity);
        } else if (numbers[r] !== null) {
          xs.push(numbers[r]);
        }
      });
      if (xs.length === 0) {
        return "";
      }
      const mean = xs.reduce(function (s, x) { return s + x; }, 0) / xs.length;
      const sq = xs.reduce(function (s, x) { return s + (x - mean) * (x - mean); }, 0) / xs.length;
      return meanText(Math.sqrt(sq));
    }
    const a = { n: 0, sum: 0, mean: 0, min: Infinity, max: -Infinity };
    list.forEach(function (r) {
      const cell = cells[r];
      const inf = infinity(r);
      if (inf !== 0 && !whole) {
        a.n++;
        a[inf > 0 ? "up" : "down"] = true;
        return;
      }
      const v = inf !== 0 ? inf * Number(top) : numbers[r];
      if (v !== null) {
        a.n++;
        a.sum += v;
        a.mean += v / a.n - a.mean / a.n;
        a.min = Math.min(a.min, v);
        a.max = Math.max(a.max, v);
        // A short, int or long by its digits: a double past 2^53 is a
        // number no cell holds (#2451).
        if (whole && (inf !== 0 || /^-?\d+$/.test(cell)) && a.exact !== false) {
          const b = inf !== 0 ? BigInt(inf) * top : BigInt(cell);
          a.exact = { sum: (a.exact ? a.exact.sum : 0n) + b, min: a.exact && a.exact.min < b ? a.exact.min : b, max: a.exact && a.exact.max > b ? a.exact.max : b };
        } else {
          a.exact = false;
        }
      }
    });
    // A whole number of `width` bits as q writes it: wrapped to them, its
    // infinities 0W and -0W, its null blank.
    const wholeText = function (b, width) {
      const most = (1n << BigInt(width - 1)) - 1n;
      const w = BigInt.asIntN(width, b);
      return w === most ? "0W" : w === -most ? "-0W" : w === -most - 1n ? "" : String(w);
    };
    if (a.n === 0) {
      // Nulls only, as q aggregates them.
      return agg === "sum" ? "0" : agg === "min" ? (whole ? "0W" : "0w") : agg === "max" ? (whole ? "-0W" : "-0w") : "";
    }
    if (a.up || a.down) {
      if (agg === "min" || agg === "max") {
        return (agg === "min" ? a.down : a.up) ? (agg === "min" ? "-0w" : "0w") : meanText(agg === "min" ? a.min : a.max);
      }
      return a.up && a.down ? "" : a.up ? "0w" : "-0w";
    }
    if (a.exact && agg !== "avg") {
      return wholeText(a.exact[agg], agg === "sum" ? Math.max(bits, 32) : bits);
    }
    if (a.exact && bits === 64) {
      // A long's avg is of its sum, which wraps: of 1 and 0W, a null.
      const sum = BigInt.asIntN(64, a.exact.sum);
      return sum === -top - 1n ? "" : meanText(Number(sum) / a.n);
    }
    return meanText(agg === "sum" ? a.sum : agg === "avg" ? average(a.sum, a.mean, a.n) : agg === "min" ? a.min : a.max);
  }

  // --- the spec

  /// Whether column `c` can be pivoted on: its values become column names,
  /// which a general column's lists do not.
  function canPivotOn(grid, c) {
    return c >= 0 && c < grid.columns.length && !general(grid.columns[c]);
  }

  /// Whether aggregation `agg` can take column `c` (-1: the rows).
  function canAggregate(grid, agg, c) {
    const info = AGG_INFO[agg];
    if (!info) {
      return false;
    }
    if (c < 0) {
      return agg === "count";
    }
    return c < grid.columns.length && (!info.numeric || grid.columns[c].numeric === true);
  }

  /// A spec as this version keeps it, from one the page saved: #925's
  /// single row, column and value made lists, any column not in the grid
  /// and any bucket not offered for its column dropped, and a value twice
  /// kept once. Null when no row group is left.
  ///
  /// {rows: [{column, bucket}], pivot: {column, bucket} | null,
  ///  values: [{agg, column}], totals, sort: {column, descending} | null}
  function pivotSpec(grid, saved) {
    if (!saved || typeof saved !== "object") {
      return null;
    }
    const s = Array.isArray(saved.rows) ? saved : {
      rows: [{ column: saved.row, bucket: "" }],
      pivot: Number.isInteger(saved.column) && saved.column >= 0 ? { column: saved.column, bucket: "" } : null,
      values: [{ agg: saved.agg, column: Number.isInteger(saved.value) ? saved.value : -1 }],
      totals: false,
      sort: null,
    };
    const n = grid.columns.length;
    const group = function (g) {
      if (!g || !Number.isInteger(g.column) || g.column < 0 || g.column >= n) {
        return null;
      }
      const bucket = typeof g.bucket === "string" && bucketsFor(grid.columns[g.column].type).indexOf(g.bucket) >= 0 ? g.bucket : "";
      return { column: g.column, bucket: bucket };
    };
    const rows = [];
    (s.rows || []).forEach(function (g) {
      const k = group(g);
      if (k && !rows.some(function (r) { return r.column === k.column; })) {
        rows.push(k);
      }
    });
    if (rows.length === 0) {
      return null;
    }
    const pivotOn = group(s.pivot);
    const values = [];
    (s.values || []).forEach(function (v) {
      const agg = v && AGGREGATIONS.indexOf(v.agg) >= 0 ? v.agg : "count";
      const column = v && Number.isInteger(v.column) && v.column >= 0 && v.column < n ? v.column : -1;
      // One whose column is not numeric is kept, for the pivot to say why
      // it cannot take it; one with no column is a count of the rows.
      const one = column >= 0 || agg === "count" ? { agg: agg, column: column } : null;
      if (one && !values.some(function (w) { return w.agg === one.agg && w.column === one.column; })) {
        values.push(one);
      }
    });
    if (values.length === 0) {
      values.push({ agg: "count", column: -1 });
    }
    const sort = s.sort && Number.isInteger(s.sort.column) && s.sort.column >= 0 ? { column: s.sort.column, descending: s.sort.descending === true } : null;
    return {
      rows: rows,
      pivot: pivotOn && canPivotOn(grid, pivotOn.column) && !rows.some(function (r) { return r.column === pivotOn.column; }) ? pivotOn : null,
      values: values,
      totals: s.totals === true,
      sort: sort,
    };
  }

  /// Each column's distinct values over `rows`, by the ranks q gave (by text
  /// where it gave none), counting no further than `most` + 1.
  function cardinality(grid, rows, most) {
    return grid.columns.map(function (c, i) { return bucketCount(grid, i, "", rows, most || 100000); });
  }

  /// The columns to offer as row groups, best first: the fewest distinct
  /// values first, as TimeStored offers them; a time column by its bucket's.
  function groupCandidates(grid, rows) {
    const counts = cardinality(grid, rows, 100000);
    return grid.columns.map(function (c, i) { return i; }).sort(function (a, b) { return counts[a] - counts[b] || a - b; }).map(function (i) { return { column: i, distinct: counts[i] }; });
  }

  /// The pivot a result starts with: rows by its column of the fewest
  /// distinct values that is not numeric and holds more than one (a time
  /// column by the bucket `autoBucket` picks; the first column when none
  /// fits), and the count of rows and the sum of its first numeric column
  /// other than that.
  function defaultPivot(grid, rows) {
    const held = rows || Array.from({ length: grid.cells.length ? grid.cells[0].length : 0 }, function (_, i) { return i; });
    const counts = cardinality(grid, held, 100000);
    let row = -1;
    grid.columns.forEach(function (c, i) {
      if (!c.numeric && !general(c) && counts[i] > 1 && (row < 0 || (counts[i] < counts[row] && !c.temporal) || (grid.columns[row].temporal && !c.temporal))) {
        row = i;
      }
    });
    if (row < 0) {
      row = grid.columns.findIndex(function (c) { return !c.numeric; });
    }
    row = row < 0 ? 0 : row;
    const value = grid.columns.findIndex(function (c, i) { return c.numeric && i !== row; });
    return {
      rows: [{ column: row, bucket: grid.columns[row] ? autoBucket(grid, row, held) : "" }],
      pivot: null,
      values: value >= 0 ? [{ agg: "count", column: -1 }, { agg: "sum", column: value }] : [{ agg: "count", column: -1 }],
      totals: true,
      sort: null,
    };
  }

  // --- the client engine

  /// The most values of the pivot-on column made columns.
  const PIVOT_COLUMNS = 100;

  /// A group column's key of each row: {of(r): id, order: [id] sorted as q
  /// sorts the key, label(id)}. Unbucketed, by the ranks q gave (by text
  /// where it gave none), labelled by its first row's text; bucketed, by the
  /// bucket, labelled with q's text of it, a null first.
  function keyer(grid, g, rows) {
    const cells = grid.cells[g.column];
    if (g.bucket) {
      const keys = new Map();
      const ids = rows.map(function (r) {
        const b = bucketOf(grid, g.column, g.bucket, r);
        const id = b.key === null ? "" : typeof b.key === "bigint" ? "n" + b.key : typeof b.key === "number" ? "x" + b.key : b.key;
        if (!keys.has(id)) {
          keys.set(id, b);
        }
        return id;
      });
      const at = new Map();
      rows.forEach(function (r, i) { at.set(r, ids[i]); });
      const order = Array.from(keys.keys());
      const rankOf = function (id) {
        const k = keys.get(id).key;
        return k === null ? 0 : typeof k === "string" ? 2 : 1;
      };
      order.sort(function (a, b) {
        const x = keys.get(a).key;
        const y = keys.get(b).key;
        return rankOf(a) - rankOf(b) || (typeof x === "string" ? textOrder(x, y) : x < y ? -1 : x > y ? 1 : 0);
      });
      return { of: function (r) { return at.get(r); }, order: order, label: function (id) { return keys.get(id).label; } };
    }
    const rank = grid.rank[g.column] && grid.rank[g.column].length === cells.length ? grid.rank[g.column] : null;
    const of = rank ? function (r) { return rank[r]; } : function (r) { return cells[r]; };
    const first = new Map();
    rows.forEach(function (r) {
      if (!first.has(of(r))) {
        first.set(of(r), r);
      }
    });
    const order = Array.from(first.keys());
    order.sort(rank ? function (a, b) { return a - b; } : textOrder);
    return { of: of, order: order, label: function (k) { return cells[first.get(k)]; } };
  }

  /// The pivot of `rows` by `spec` (pivotSpec's), as q's
  /// `select aggs by rows from t`, pivoted on spec.pivot as code.kx.com's
  /// pivoting-tables does it (pivotQuery writes that q):
  ///
  ///   {keys: [name], columns: [name], rows: [[label]], cells: [[text]],
  ///    total: [text] | null, ranks: [[n]], members(i, j), note?, error?}
  ///
  /// One row per group, sorted by its keys; one column per value, or, on a
  /// pivot, per value and pivot-on value - all of the first value's, then
  /// the next's - named by the pivot-on value (by it and the value's name
  /// when there are several), then a total column per value. A cell with no
  /// rows is blank, as q's pivot leaves it null. `total` is the total row:
  /// each aggregate of every row, by pivot-on value - a total of the rows,
  /// not of the cells, so an average's or a median's is right. `members(i,
  /// j)` is the rows behind a cell, -1 for the total row. `ranks` are each
  /// row's keys' places, for sorting by a key. At most `maxColumns`
  /// (PIVOT_COLUMNS) pivot-on values; the note says how many more there
  /// were.
  function pivotTable(grid, rows, spec, maxColumns) {
    const most = maxColumns || PIVOT_COLUMNS;
    const list = rows.slice().sort(function (a, b) { return a - b; });
    const empty = { keys: spec.rows.map(function (g) { return grid.columns[g.column].name; }), columns: [], rows: [], cells: [], total: null, ranks: [], members: function () { return []; } };
    const bad = spec.values.find(function (v) { return !canAggregate(grid, v.agg, v.column); });
    if (bad) {
      return Object.assign(empty, { error: "Choose a numeric column to take the " + AGG_INFO[bad.agg].label + " of, or count." });
    }
    const keyers = spec.rows.map(function (g) { return keyer(grid, g, list); });
    // Each key's place in its column's order, then each row's group.
    const places = keyers.map(function (k) {
      const m = new Map();
      k.order.forEach(function (id, i) { m.set(id, i); });
      return m;
    });
    const groups = new Map();
    const groupOf = new Map();
    list.forEach(function (r) {
      const tuple = keyers.map(function (k, i) { return places[i].get(k.of(r)); });
      const id = tuple.join(",");
      if (!groups.has(id)) {
        groups.set(id, { tuple: tuple, rows: [], ids: keyers.map(function (k) { return k.of(r); }) });
      }
      groups.get(id).rows.push(r);
      groupOf.set(r, id);
    });
    const ordered = Array.from(groups.values()).sort(function (a, b) {
      for (let i = 0; i < a.tuple.length; i++) {
        if (a.tuple[i] !== b.tuple[i]) {
          return a.tuple[i] - b.tuple[i];
        }
      }
      return 0;
    });
    const names = spec.values.map(function (v) { return valueName(grid, v); });
    const out = {
      keys: empty.keys,
      columns: [],
      rows: ordered.map(function (g) { return g.ids.map(function (id, i) { return keyers[i].label(id); }); }),
      ranks: ordered.map(function (g) { return g.tuple; }),
      cells: [],
      total: null,
    };
    if (!spec.pivot) {
      out.columns = names;
      out.cells = ordered.map(function (g) { return spec.values.map(function (v) { return aggregate(grid, v.agg, v.column, g.rows); }); });
      if (spec.totals) {
        out.total = spec.values.map(function (v) { return aggregate(grid, v.agg, v.column, list); });
      }
      out.members = function (i, j) { return j < 0 || j >= names.length ? [] : i < 0 ? list : ordered[i] ? ordered[i].rows : []; };
      return out;
    }
    const across = keyer(grid, spec.pivot, list);
    const shown = across.order.slice(0, most);
    const at = new Map();
    shown.forEach(function (k, j) { at.set(k, j); });
    const labels = shown.map(across.label);
    out.pivotLabels = labels;
    // The rows of each group and pivot-on value, and of each value alone.
    const cellRows = ordered.map(function () { return shown.map(function () { return null; }); });
    const columnRows = shown.map(function () { return []; });
    const index = new Map();
    ordered.forEach(function (g, i) { index.set(g, i); });
    list.forEach(function (r) {
      const j = at.get(across.of(r));
      if (j === undefined) {
        return;
      }
      const i = index.get(groups.get(groupOf.get(r)));
      (cellRows[i][j] = cellRows[i][j] || []).push(r);
      columnRows[j].push(r);
    });
    const several = spec.values.length > 1;
    spec.values.forEach(function (v, a) {
      labels.forEach(function (label) { out.columns.push(several ? label + "_" + names[a] : label); });
    });
    if (spec.totals) {
      names.forEach(function (n) { out.columns.push(several ? "total_" + n : "total"); });
    }
    const p = shown.length;
    out.cells = ordered.map(function (g, i) {
      const line = [];
      spec.values.forEach(function (v) {
        cellRows[i].forEach(function (rs) { line.push(rs ? aggregate(grid, v.agg, v.column, rs) : ""); });
      });
      if (spec.totals) {
        spec.values.forEach(function (v) { line.push(aggregate(grid, v.agg, v.column, g.rows)); });
      }
      return line;
    });
    if (spec.totals) {
      out.total = [];
      spec.values.forEach(function (v) {
        columnRows.forEach(function (rs) { out.total.push(rs.length ? aggregate(grid, v.agg, v.column, rs) : ""); });
      });
      spec.values.forEach(function (v) { out.total.push(aggregate(grid, v.agg, v.column, list)); });
    }
    out.members = function (i, j) {
      if (j < 0 || j >= out.columns.length) {
        return [];
      }
      const pivoted = j < spec.values.length * p;
      if (i < 0) {
        return pivoted ? columnRows[j % p] : list;
      }
      if (!ordered[i]) {
        return [];
      }
      return pivoted ? cellRows[i][j % p] || [] : ordered[i].rows;
    };
    if (across.order.length > shown.length) {
      out.note = "The first " + shown.length + " of " + across.order.length + " values of " + grid.columns[spec.pivot.column].name + " are shown as columns.";
    }
    return out;
  }

  /// A pivot from the table the process sent for pivotQuery's q (`grid`, a
  /// grid.ts Grid), in pivotTable's shape: its first `keys` columns are the
  /// keys, and with `totals` its last row is the total row.
  function serverTable(grid, keys, totals) {
    const n = grid.cells.length === 0 ? 0 : grid.cells[0].length;
    const body = totals && n > 0 ? n - 1 : n;
    const out = {
      keys: grid.columns.slice(0, keys).map(function (c) { return c.name; }),
      columns: grid.columns.slice(keys).map(function (c) { return c.name; }),
      rows: [],
      cells: [],
      ranks: [],
      total: totals && n > 0 ? grid.cells.slice(keys).map(function (col) { return col[n - 1]; }) : null,
      members: function () { return []; },
    };
    for (let r = 0; r < body; r++) {
      out.rows.push(grid.cells.slice(0, keys).map(function (col) { return col[r]; }));
      out.cells.push(grid.cells.slice(keys).map(function (col) { return col[r]; }));
      out.ranks.push(grid.rank.slice(0, keys).map(function (rank, k) { return rank ? rank[r] : out.rows[r][k]; }));
    }
    return out;
  }

  /// The order to draw a pivot's rows in by `sort` ({column, descending}):
  /// a key column (0 to keys-1) by its places, a value column by its
  /// numbers, then text, a blank last either way. Null `sort`: as they are.
  function pivotOrder(table, sort) {
    const order = table.rows.map(function (_, i) { return i; });
    const k = table.keys.length;
    if (!sort || sort.column >= k + table.columns.length) {
      return order;
    }
    const down = sort.descending ? -1 : 1;
    const by = sort.column < k
      ? function (a, b) {
          const x = table.ranks[a][sort.column];
          const y = table.ranks[b][sort.column];
          return down * (typeof x === "number" && typeof y === "number" ? x - y : textOrder(String(x), String(y)));
        }
      : function (a, b) {
          const x = table.cells[a][sort.column - k];
          const y = table.cells[b][sort.column - k];
          if (x === "" || y === "") {
            return x === y ? 0 : x === "" ? 1 : -1;
          }
          const nx = numberOf(x);
          const ny = numberOf(y);
          if (nx !== null && ny !== null) {
            return down * (nx - ny);
          }
          return down * textOrder(x, y);
        };
    return order.sort(function (a, b) { return by(a, b) || a - b; });
  }

  /// The number a cell of a pivot shows, infinities included; null for none.
  function numberOf(text) {
    if (/^-?0[wW]$/.test(text)) {
      return text.charAt(0) === "-" ? -Infinity : Infinity;
    }
    return /^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(text) ? Number(text) : null;
  }

  // --- the q

  /// q's text of string `s`: a char escaped as q reads it back.
  function qString(s) {
    let out = "";
    for (let i = 0; i < s.length; i++) {
      const ch = s.charAt(i);
      const code = s.charCodeAt(i);
      if (ch === '"' || ch === "\\") {
        out += "\\" + ch;
      } else if (ch === "\n") {
        out += "\\n";
      } else if (ch === "\r") {
        out += "\\r";
      } else if (ch === "\t") {
        out += "\\t";
      } else if (code < 32 || code === 127) {
        out += "\\" + pad(code.toString(8), 3);
      } else {
        out += ch;
      }
    }
    return '"' + out + '"';
  }

  /// Whether `name` is written as a symbol as it is: `name.
  function plainSymbol(name) {
    return /^[A-Za-z][A-Za-z0-9_]*$/.test(name);
  }

  /// A symbol atom of `name`, in parentheses where it is cast from a string.
  function qSymbol(name) {
    return plainSymbol(name) ? "`" + name : '(`$' + qString(name) + ")";
  }

  /// A symbol list of `names`, one name enlisted: `a`b, (enlist`a) or
  /// (`$("a b";"c")) - in parentheses where it is a function's value, which
  /// q would otherwise apply to all that follows it.
  function qSymbols(names) {
    if (names.every(plainSymbol)) {
      return names.length === 1 ? "(enlist`" + names[0] + ")" : names.map(function (n) { return "`" + n; }).join("");
    }
    return names.length === 1 ? "(enlist`$" + qString(names[0]) + ")" : "(`$(" + names.map(qString).join(";") + "))";
  }

  /// A dictionary of `keys` (plain names) to parse trees `trees`.
  function qDict(keys, trees) {
    return keys.length === 1 ? "(enlist`" + keys[0] + ")!enlist " + trees[0] : keys.map(function (k) { return "`" + k; }).join("") + "!(" + trees.join(";") + ")";
  }

  /// The parse tree of a value: q's aggregate of its column.
  function aggTree(grid, v) {
    if (v.agg === "count" && v.column < 0) {
      return "(count;`i)";
    }
    const ref = qSymbol(grid.columns[v.column].name);
    switch (v.agg) {
      case "count": return general(grid.columns[v.column]) ? "(count;" + ref + ")" : "(count;(where;(not;(null;" + ref + "))))";
      case "countDistinct": return "(count;(distinct;" + ref + "))";
      default: return "(" + v.agg + ";" + ref + ")";
    }
  }

  /// The parse tree of a group: its column, by its bucket.
  function groupTree(grid, g) {
    const ref = qSymbol(grid.columns[g.column].name);
    return g.bucket ? bucketTree(grid.columns[g.column].type, g.bucket, ref) : ref;
  }

  /// The q that computes `pivotTable(grid, rows, spec)` on the process, over
  /// the whole value of `original`, the query the result came from: {query}
  /// or {error}. The caller says whether `original` is one statement it can
  /// wrap (resultpanel.ts's pivotWrappable).
  ///
  /// A lambda applied to the value: a functional select (`?[t;();g;a]`), so
  /// a column of any name is read, by groups `g0`.. and to values `a0`..;
  /// on a pivot, `exec` of a dictionary of each pivot-on value per group, the
  /// pattern of code.kx.com's pivoting-tables; the totals are each aggregate
  /// again by group alone, by pivot-on value alone and of every row; and the
  /// groups' names put back with `xcol`. The original is on lines of its
  /// own, indented, so its lines continue the statement and a comment at
  /// its end ends before the `)`.
  function pivotQuery(grid, spec, original) {
    if (!spec || spec.rows.length === 0) {
      return { error: "The pivot has no rows to group by." };
    }
    const bad = spec.values.find(function (v) { return !canAggregate(grid, v.agg, v.column); });
    if (bad) {
      return { error: "Choose a numeric column to take the " + AGG_INFO[bad.agg].label + " of, or count." };
    }
    const gk = spec.rows.map(function (_, i) { return "g" + i; });
    const ak = spec.values.map(function (_, i) { return "a" + i; });
    const names = spec.values.map(function (v) { return valueName(grid, v); });
    const groupNames = spec.rows.map(function (g) { return grid.columns[g.column].name; });
    const several = spec.values.length > 1;
    const totalNames = names.map(function (n) { return several ? "total_" + n : "total"; });
    const lines = [
      "{[t]",
      " t:0!t;",
      " g:" + qDict(gk, spec.rows.map(function (g) { return groupTree(grid, g); })) + ";",
      " a:" + qDict(ak, spec.values.map(function (v) { return aggTree(grid, v); })) + ";",
    ];
    // The total row's keys: each key column's null.
    const nulls = "({first 0#x} each " + qSymbols(gk) + "#flip x)";
    if (!spec.pivot) {
      lines.push(" x:0!?[t;();g;a];");
      if (spec.totals) {
        lines.push(" x:x," + "enlist " + nulls + ",first 0!?[t;();0b;a];");
      }
      lines.push(" " + qSymbols(groupNames.concat(names)) + " xcol x}[(");
    } else {
      const p = "(enlist`p)!enlist " + groupTree(grid, spec.pivot);
      // One dictionary per group: each value's pivot-on values to its
      // aggregate, named by the value (and the aggregate, of several).
      const dict = ak.map(function (a, i) {
        return "((`$" + (several ? "(string P),\\:" + qString("_" + names[i]) : "string P") + ")!(p!" + a + ")P)";
      }).join(",");
      lines.push(" r:0!?[t;();g," + p + ";a];");
      lines.push(" P:" + PIVOT_COLUMNS + " sublist asc distinct r`p;");
      lines.push(" x:exec (" + dict + ") by " + gk.map(function (k) { return k + ":" + k; }).join(",") + " from r;");
      if (spec.totals) {
        lines.push(" x:0!x lj " + qSymbols(gk.concat(totalNames)) + " xcol ?[t;();g;a];");
        lines.push(" w:exec (" + dict + ") from 0!?[t;();" + p + ";a];");
        lines.push(" x:x,enlist " + nulls + ",w," + qSymbols(totalNames) + "!value first 0!?[t;();0b;a];");
      } else {
        lines.push(" x:0!x;");
      }
      lines.push(" " + qSymbols(groupNames) + " xcol x}[(");
    }
    String(original).split("\n").forEach(function (line) { lines.push(" " + line); });
    lines.push(" )]");
    return { query: lines.join("\n") };
  }

  /// The pivot `table` as CSV, each line ending in \n, its total row
  /// last, named Total. Its names and a symbol's or string's keys go
  /// through `csvCell`; a numeric or temporal column's keys, and its values
  /// made names, and the aggregates are q's text or the page's own numbers,
  /// written as they are (#3075).
  function pivotCsv(grid, spec, table, csvCell) {
    const own = function (c) { const col = grid.columns[c]; return !!col && (col.numeric || col.temporal); };
    const keyOwn = spec.rows.map(function (g) { return own(g.column); });
    // Pivot-on values as they are, where one value names its columns.
    const pivoted = spec.pivot && spec.values.length === 1 && own(spec.pivot.column) ? table.columns.length - (table.total ? 1 : 0) : 0;
    const head = table.keys.map(function (k) { return csvCell(k); }).concat(table.columns.map(function (c, j) { return csvCell(c, j < pivoted); }));
    const line = function (keys, cells) {
      return keys.map(function (k, i) { return csvCell(k, keyOwn[i]); }).concat(cells.map(function (t) { return csvCell(t, true); })).join(",");
    };
    const lines = [head.join(",")].concat(table.rows.map(function (k, i) { return line(k, table.cells[i]); }));
    if (table.total) {
      lines.push(line(table.keys.map(function (_, i) { return i === 0 ? "Total" : ""; }), table.total));
    }
    return lines.join("\n") + "\n";
  }

  const helpers = {
    textOrder: textOrder,
    isNull: isNull,
    meanText: meanText,
    average: average,
    INTRADAY: INTRADAY,
    CALENDAR: CALENDAR,
    bucketsFor: bucketsFor,
    bucketOf: bucketOf,
    bucketTree: bucketTree,
    autoBucket: autoBucket,
    AUTO_ROWS: AUTO_ROWS,
    AGGREGATIONS: AGGREGATIONS,
    AGG_INFO: AGG_INFO,
    aggregate: aggregate,
    canAggregate: canAggregate,
    canPivotOn: canPivotOn,
    valueName: valueName,
    pivotSpec: pivotSpec,
    groupCandidates: groupCandidates,
    defaultPivot: defaultPivot,
    PIVOT_COLUMNS: PIVOT_COLUMNS,
    pivotTable: pivotTable,
    serverTable: serverTable,
    pivotOrder: pivotOrder,
    pivotQuery: pivotQuery,
    pivotCsv: pivotCsv,
    qString: qString,
    dateText: dateText,
    monthText: monthText,
    timestampText: timestampText,
    timespanText: timespanText,
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = helpers;
  } else {
    root.qlintPivot = helpers;
  }
})(typeof self !== "undefined" ? self : this);
