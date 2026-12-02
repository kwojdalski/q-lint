# Results: reference

The grid, charts, exports, pivots, drill-downs, formats and the other views of a result. The short version is [results.md](../results.md).

**Query modes.** **Switch Query Mode** (or the mode in the status bar) picks
where a result goes; it sets `q-lint.query.mode`, and takes `console`,
`grid` or `chart` as an argument for a keybinding.
- **Console**, the default: every result in the **q-lint: query** output, as
  above.
- **Grid**: a table, a keyed table (unkeyed, its key columns shaded), a
  dictionary (as `key` and `value` columns; one keyed by a table as its
  key columns and a `value` column) or a list (as one `value` column) opens in the **q-lint: result** panel. Click a header (or Tab to it and press Enter) to sort,
  type under it to filter (by the text shown, ignoring case). **Copy as
  CSV** copies the rows shown, in the order shown, and **Export to CSV**
  saves them to a file you pick; the command **Export Results to CSV** does
  the same, and takes the file's `Uri` as an argument to skip the dialog.
  In the CSV, a cell or name a spreadsheet would run as a formula (`=`,
  `+`, `-` or `@` first, but not a number) starts with `'`: a symbol or a
  string, and a `-0W` or a negative timespan too.
  Each cell is what q
  prints in a table: a timestamp keeps its nanoseconds, a long above 2^53
  every digit, a null is blank and an infinity is `0W` or `0w`. Sorting is
  q's own order (`iasc` on the process), nulls first, and either way keeps
  equal values in their order, as `xasc` and `xdesc` do.
- **Chart**: the same results as a line, bar, scatter or histogram chart of
  the numeric columns against the first (a list against its row numbers),
  chosen in the panel; the panel's
  **Grid** and **Chart** buttons switch between the two for one result.

The panel has two more views of the same rows. **Stats** (or **Show Column
Statistics**) gives each column's count, nulls, distinct values, min, max
and mean, over the rows shown, so the grid's filters apply: min and max in
q's own order, nulls left out, and the mean of a numeric column without its
nulls or infinities. **Tree** (or **Show Result as Tree**), for a dictionary
or a general list, shows the value as a tree that opens a level at a time:
a dictionary's entries, a list's items, and a simple list's atoms. The
process sends at most 2,000 nodes of it, shared out level by level, and a
node says how many of its items were not sent.

**Heatmap** in the grid (or **Toggle Result Heatmap**, which sets
`q-lint.query.gridHeatmap`) colours the numeric columns by value in the
theme's chart colours: blue from the least to the greatest, or, for a column
either side of zero, blue above it and red below, stronger further out. A
key column is left as it is.

The panel keeps the last `q-lint.query.resultHistory` results (10) as tabs
above it; choosing one shows it again with its own view, sort and filters,
and **Show Result from History** picks one from a list. When a query has run
before in this window, **Compare** (or **Compare Result with Previous Run**)
marks what changed since: a changed cell is shaded and underlined, its
tooltip says what it was, a new row or column is shaded, and the rows that
went are listed under the grid. Rows are matched by their key when both
results are keyed by the same columns, and by their place otherwise; cells
are compared by the text the grid shows, so `q-lint.query.gridDecimals`
applies. The previous run can be on another process, which the bar names.

**Export as...** in the bar (or **Export Results As...**) saves the rows
shown, in the order shown, as Excel (`.xlsx`), Parquet, JSON, a Markdown
table, q or an HTML page; **Copy Results As...** puts JSON, Markdown, q or
HTML on the clipboard. Both take the format (`xlsx`, `parquet`, `json`,
`markdown`, `q`, `html`) as an argument, and Export the file's `Uri` too. Markdown shows the
cells as the grid does. The others write what the process sent rather than
what the grid shows: a float's every digit, a long past 2^53 exactly, a null
as a null.
- **Excel**: one sheet, its header bold and frozen. Numbers and booleans are
  Excel's own, and so are temporals: a date, month, timestamp or datetime
  as a date, a timespan, minute, second or time as a duration, so a sheet
  computes with them. What Excel cannot show - a date before 1900-03-01, a
  negative duration, an infinity, a long it would round - is q's text. Cut
  at Excel's 1,048,576 rows, and the message says so.
- **Parquet**: one row group of typed columns - booleans, 8- to 64-bit
  integers, floats, dates, timestamps (to the nanosecond, not adjusted to
  UTC) - with q's nulls as Parquet's. A symbol, guid, char, month,
  timespan, minute, second, time or general list is a string, as q writes
  it. An infinite date or timestamp, which Parquet's types cannot hold, is
  a null, and the message counts them.
- **JSON**: an array of row objects; a number (a byte too) is a number, a
  boolean a boolean, a null `null`, and the rest - temporals, symbols, an
  infinity, which JSON has no number for - q's text.
- **HTML**: a page of one table, the cells as the grid shows them, each
  cell a conditional format matches coloured as in the grid.
- **q**: an expression that rebuilds the table, keyed as it was:
  `([sym:`a`b] px:(1.5f;0n))`, or `flip` of a dictionary when a column's
  name is one q reserves (`count`, a dictionary's `key` and `value`). A
  dictionary or a list is written as the table the grid shows; an
  enumeration as its symbols; a cell cut at 200 characters is not its
  whole value, and the message says how many were.

Both files are written by q-lint itself, with no library: the xlsx is a zip
of the XML parts Excel needs, the Parquet file one uncompressed page per
column with its footer in Thrift's compact protocol. The extension's tests
read them back with openpyxl, pyarrow and DuckDB when `QLINT_TEST_READBACK`
names a Python that has them.

**Pivot** (or **Show Result as Pivot**) turns the rows shown into a table,
as TimeStored's qStudio and Pulse pivot does. **Rows** groups by one or more
columns, in order, offered fewest values first; a time column groups by a
bucket - 1s to 4h, a day, a week from Monday, a month, a quarter, a year -
floored as q's `xbar` floors, and one added picks the finest bucket that
makes at most 200 rows. **Columns** makes each value of another column a
column (at most 100, with a note when there were more). **Values** takes any
number of aggregations, each of a column: count, sum, avg, min, max, first,
last, med, dev and count distinct, the numeric ones of a numeric column
only. Each is q's: a group of nulls only sums to 0, its min is 0W, its max
-0W; first and last are in the result's order; count counts the values that
are not null (or the rows). **Totals** adds a total row and, with columns, a
total column, each the aggregate of its rows, so an average's total is the
average of the rows, not of the cells. A header sorts by its key or value;
a cell clicked shows the rows behind it in the Grid view, until its
**Drill-down** button clears them. **Copy Pivot** copies the table as CSV.

For a result of one statement, the pivot also shows the q that computes it on
the process - a functional select wrapping the result's query, pivoted as
[code.kx.com's pivoting tables](https://code.kx.com/q/kb/pivoting-tables/)
does it - and **Copy Query** copies it. **Run on process**
(`q-lint.results.pivot.server.enable`, off by default) sends that q to the
process the result came from, which runs the result's query again, and shows
the table it answers: the aggregation covers the whole result, not only the
rows the panel holds. It runs only on the connected process, never on one
tagged `prod` or guarded by the read-only guard, and never in direct
evaluation. The two agree: the extension's tests run the q on a real process
and compare it, cell for cell, with the panel's own pivot.

The chart also draws an **area**, a **step** line and **candles**: open,
high, low and close columns found by name (`open` or `o`, and so on, any
case), or else the first four it can plot, a candle green when it closed at
or above its open and red below. With two series or more, **right axis**
puts one on a second y axis. **Save PNG** and **Save SVG** (or **Save
Result Chart as Image**, which takes `png` or `svg` and a `Uri`) save the
chart: the PNG as drawn, on the editor's background, and the SVG as vector
graphics drawn by q-lint from the same data, for a document or a slide.

**q Plots.** Every chart the panel draws is kept in the **q Plots** view,
beside q Results in the bottom panel (**q-lint: Show Plots**): one plot for
each result and chart kind - ticking a column redraws it rather than adding
another - with the query and process it came from, the newest 50. The
arrows, or **Previous Plot** and **Next Plot**, step through them; **Save
Plot As...** writes the one on show as SVG or as PNG on the editor's
background (it also takes `svg` or `png` and a `Uri`); **Remove Plot** and
**Clear Plots** forget them. Plots are kept for the window, not across a
reload, and a notebook's charts are not among them
(`q-lint.results.plots.enable`; off, the view goes and what it held is
dropped).

**Drill down.** `q-lint.results.drilldownTemplates` holds follow-up queries a
grid cell offers: double-click a cell, or right-click it and choose **Drill
Down from Cell**, pick one, and it runs on the process the result came
from, as a query from the editor would, its result shown as any other. In a
template's `query`, `{{value}}` is the cell's value as q - `` `AAPL ``,
`2024.01.02`, `0Nj` - `{{column}}` its column's name as a symbol, and
`{{row.name}}` the value of column `name` in the same row; `columns` limits
it to some columns.

```json
"q-lint.results.drilldownTemplates": [
  { "label": "Trades", "query": "select from trade where date={{row.date}}, sym={{value}}", "columns": ["sym"] }
]
```

The pick shows each query as it will run. A production process (tagged
`prod`) asks first.

**Paging**, off by default (`q-lint.results.paging.enable`): a result cut at
`q-lint.query.gridLimit` stays on the process, as `.qlint.held`, and the
grid asks it for the next `gridLimit` rows as it scrolls to the end (or on
**Load more**, or **Load More Result Rows**), up to 1,000,000. Sorting,
filters, Stats and the pivot apply to the rows fetched so far; the rows are
ranked again over all of them, so a sort is still q's order. The process
holds one result, replaced by the next grid query while paging is on
(emptied when that one is not cut). Nothing is held on a production process
or in unwrapped mode. Turning paging off stops holding new results; one
already held stays until the process restarts or `.qlint.held:()` frees it.

**Data Wrangler.** **Wrangle Result...** (in the palette and on the q
Results view's title bar), or **Wrangle Column...** on a column header's
right-click menu, filters, sorts, renames, casts or drops, one step at a
time, each recorded as q over the step before:

| Step | q |
| --- | --- |
| Filter rows | `select from x where px>1` (also `<>`, `like`, `in`, `null`, `not null`) |
| Sort | `` `px xasc x `` or `xdesc` |
| Rename column | `` (enlist[`px]!enlist `price) xcol x `` |
| Cast column | `update qty:"f"$qty from x`; a column of strings is parsed, `"J"$s`, or made symbols, `` `$s `` |
| Drop column | `delete note from x` |

After each step the steps, nested over the query the result came from, run
on its process and show in the grid, and the next step goes on from that
result. **Undo last step** and **Start over** run the query again without
it, or without any. **Show steps as q** opens them in an editor as one
statement to keep, a lambda run at once so it assigns nothing:

```q
{[]
  w:select from trade;
  w:select from w where px>1;
  w:`px xdesc w;
  w}[]
```

A step changes nothing on the process: each works on a value. So the query
must be one expression - a script of several statements, an assignment or
a system command is refused - and a column it names must be a plain q name.
A step on a production process asks first, as a drill-down query does.

**Edit Cell...**, on a grid cell's right-click menu, writes the update that
sets it in the table the result came from: it asks for the table (guessed
from a query like `select from trade where ...`) and the new value as q
(the cell's own to start), then shows the statement:

```q
update px:(9.5) from `trade where (time~\:(2026.01.02D11:00:00.000000000)),(sym=`b),(px~\:(2f))
```

It is sent only on **Run** (**Open in Editor** opens it to change and run
yourself), and the read-only guard reads it as any query, so a guarded
process asks again. The rows are found by the edited row's values - a keyed
result's keys, or else every column, compared with `~\:` so a null finds a
null, and a symbol or enumeration with `=` - and every row of the table with
those values is changed. It updates a table in memory; a splayed or
partitioned table on disk is not changed by `update`.

**Data files.** **Open Data File in Grid**, on a `.csv`, `.tsv`, `.psv`,
`.txt` or `.json` file in the Explorer (or from the palette), loads it
through the connected process and shows it in the grid, whatever the query
mode. A delimited file is read with `0:` and a type string guessed from its
first 1,000 rows (a long, a float, a date in `yyyy.mm.dd` or `yyyy-mm-dd`, a
timestamp, a time, else a symbol or a string), the first line its header:
`("SFJD";enlist ",")0:`:/data/trades.csv`. A JSON file is `.j.k` of its
text, so an array of objects is a table of floats and strings. A process on
this machine reads the file by its path; one on another host, or through an
SSH tunnel, is sent the file's lines with the query instead, up to 256 KB.
Parquet and Excel files are not read.

**Load CSV into q...**, on a delimited file or from the palette, is the
same guess as a wizard: a list of the columns with their types and a few
values; pick one to change its type (any `0:` letter, or a space to skip
it), or the delimiter, then **Done**, and name the table. The statement,
`trades:("SFF D";enlist ",")0:`:/data/trades.csv`, opens in an editor, and
is sent to the connected process only on **Run**, through the read-only
guard, as it assigns a global. The process reads the file by its path, so it
must run on this machine, or the path be changed in the editor first.

**Column formats.** A column whose name ends in one of these suffixes (in
upper case, after the last `_`) is shown formatted, so the query decides how
its result looks. A lower-case ending is no suffix: `order_num` and
`zip_code` are shown as q writes them. The header shows the name without the suffix, which stays in
its tooltip, and a cell's tooltip is q's own text:

| Suffix | Shown as |
| --- | --- |
| `_PCT` | a fraction as a percent: `0.0123` is `1.23%` |
| `_BPS` | a fraction in basis points: `0.0123` is `123.0 bp` |
| `_CCY` | an amount: thousands separated, two decimals |
| `_NUM` | thousands separated, the decimals as q wrote them |
| `_BG`, `_FG` | the value is a colour (`` `red ``, `"#ff8800"`): the background or the text of the column the rest of the name names (`px_BG` colours `px`), or of the whole row when there is none |
| `_CODE` | monospace |
| `_BAR` | a data bar scaled to the column's range |

A number format can end in a digit, its decimals: `ret_PCT1`, `pnl_CCY0`.
It applies to a numeric column only, and a null or an infinity is shown as
q writes it. A colour is a name or `#` and three, four, six or eight hex
digits; anything else colours nothing. Copied or exported as CSV,
Markdown or HTML, a formatted column is written as the grid shows it
(`1.23%`); as Excel, JSON, Parquet or q, as the values q sent. With column
formats off, every one writes q's values.

```q
select sym, ret_PCT:ret, spread_BPS:spread, pnl_CCY:pnl, sym_BG:?[pnl>0;`green;`red] from book
```

**Conditional formats.** **Add Conditional Format...** on a column header's
right-click menu asks for a comparison - greater than, at least, less than,
at most, equal, not equal, the top or bottom N, or containing some text (a
column that is not numeric is offered equal, not equal and contains) - its
value, and a background colour, a text colour or bold, and colours the
cells that match. Rules add up, the later's colour winning on a cell; top
and bottom N count the rows the grid holds, ties included, and a null
matches nothing. **Clear Conditional Formats** drops a column's rules. The
rules stay with the result's tab, go to the next run of the same query in
the window, and are kept with the saved query the result came from. The
Excel export writes them as Excel's own conditional formatting, so they stay
live in the sheet; the HTML export colours the cells; the other formats
cannot hold them.

**Sparklines and data bars.** A column of numeric lists (`1 2 3f` in each
cell) is drawn as a sparkline in each cell, the list in its tooltip;
**Toggle Sparkline** on its header's menu shows the text again. **Toggle
Data Bar**, on a numeric column's menu, draws each value as a bar scaled to
the column's range, from zero, so a negative value goes left of it. Both are
kept as the rules are.

**Column layout.** Drag a column's header to move it, or its right edge to
resize it; **Hide Column**, **Freeze Columns up to Here** (they stay at the
left as the grid scrolls across) and **Unfreeze Columns** are on the
header's menu. The bar says how many are hidden, and its button, or **Show
Hidden Result Columns**, shows them; **Reset Result Column Layout** puts
everything back. The layout is kept by column name with the result's tab,
the next run of the same query in the window, and the saved query the
result came from: run from **Saved Queries**, it opens as it was left.
Copy and the exports leave hidden columns out, and write the others in the
order shown.

**Depth chart.** An order book is drawn as its depth: the cumulative size at
each price either side of the mid, the bid side green and stepping down to
the best bid, the ask side red and stepping up from the best ask, with the
mid and the spread above. The book is read from bid and ask price and size
columns, one level a row (`bidPx`, `bidSize`, `askPx`, `askSize`; also
`bid`/`ask`, `bp`/`bs`/`ap`/`as`, `bidQty`, `offer`, ...); from columns of
lists in one row (`bids`, `bidSizes`, `asks`, `askSizes`: the first row
shown); or from `side`, `price` and `size` (or `qty`) columns, a side
`buy`/`bid`/`b` or `sell`/`ask`/`offer`/`a`. A result whose columns fit opens
as a depth chart by itself.

**Map.** A result with numeric `lat` (or `latitude`) and `lon` (`lng`,
`long`, `longitude`) columns can be drawn on a plain outline of the world:
each row a point, **size** by a numeric column (its square root) and
**colour** by any column, a numeric one from blue to red and any other one
colour per value. The outline is Natural Earth's 1:110m land, public
domain, bundled with the extension: nothing is fetched. A row with no
position, or one off the map, is left out, and the chart says how many.

**Linked panes.** Draws each series ticked in its own pane, stacked, on one
x axis (the first column, a time or a number, or the row). Move over any
pane and a crosshair follows in every pane while the line above reads each
series at that x, as the grid shows it; drag across a pane to zoom every
pane to that range, and double-click to show all again. Save SVG stacks the
panes in one image.

**Chart presets.** While a chart is drawn, **Save with Query** (or **Save
Result Chart with Query**) keeps it with the saved query the result came
from: its kind, series, right axis, bins, map columns and colours - each
series has a colour box beside its tick to choose its own. Running the
saved query again opens its chart as it was saved. A result of a query not
saved is offered **Save Query...** first. **Forget Result Chart Preset**
drops it.

**Correlation.** The **Correlation** view (or **Show Result Correlation
Matrix**) shows the Pearson correlation of every pair of numeric columns
over the rows shown, computed in the panel: a matrix coloured blue for a
positive correlation and red for a negative one, stronger the nearer to 1
or -1, then the pairs from the strongest. Each pair uses the rows where
both are not null, as q's `cor` over those rows; key columns are left out.
**Copy Matrix** copies it as CSV.

**Send to a notebook or a report.** **Send to...** in the bar (or **Send
Result to Notebook** and **Append Result to Markdown Report...**) writes the
result as Markdown: where and when it ran, its query in a fenced block,
the rows shown as a table (the first 500), and, if you choose **Table and
chart**, the chart as the Chart view draws it. Into a q notebook it goes as
a Markdown cell after the selected cell, the chart a PNG inside it. To a
report it is added after the file's last line - the last report is offered
first, or pick a file or start a new one - and the chart goes beside it as
a new SVG file in `<report>-images/`, never over one there. Before writing,
it shows what it will write and asks.

**With a screen reader.** The grid is a `grid` to assistive technology:
its whole row and column counts are given though only the rows in view are
drawn, each row says its index among them, and the column names are column
headers. It has one tab stop; the arrow keys move it a cell at a time, Home
and End to the row's ends, Ctrl+Home and Ctrl+End to the grid's first and
last cell, Page Up and Page Down a page, scrolling as they go. Enter or
Space on a header still sorts (`q-lint.results.accessibleGrid.enable`).
A result is also announced as it arrives, politely and without taking the
focus - `1,000 rows in 12 ms` - and so is each run in the Interactive
Window and the q REPL: how many lines it answered and how long it took, or
its error (`q-lint.results.announce.enable`).

Each of these - the history, Compare, Stats, the heatmap, the tree, export,
paging, the pivot, the new charts, drill-down, the Data Wrangler, cell edits,
the plots, column formats, conditional formats, sparklines and data bars,
the column layout, the depth chart, the map, linked panes, chart presets,
correlation, Send to..., the accessible grid and the announcements - has its own `q-lint.results.<feature>.enable`
setting, on by default but for paging; and so does each part of the pivot,
`q-lint.results.pivot.<part>.enable` (`buckets`, `totals`, `drilldown`,
`sort`, `query`, `server`), on by default but for `server`.
Turned off, its button and command are gone (the command, run anyway, says
which setting turns it back on), and a change applies at once, without a
reload.

The panel opens beside the editor. With `q-lint.query.resultsLocation` set
to `panel`, results go instead to the **q Results** view in the bottom
panel, beside the terminal and the output, and the editor keeps the focus.
It is the same page as the editor's - the same grid, chart and buttons -
and keeps its view, sort, filters and scroll when the panel is hidden and
shown again, as the editor's page does when its tab is.

The process sends at most `q-lint.query.gridLimit` rows, and the panel says
when a result was cut and how many rows it had. Anything that is not
tabular - an atom, a string, a function - and every error still goes to the
output. As in console mode, nothing is defined on the process: the rows are
shaped by the lambda sent with the query. Paging, when it is on, is the one
exception: it holds the result as `.qlint.held`. The panel loads only the
extension's own files, under a Content-Security-Policy that allows no
inline script and no network. Its charts are drawn by
[Chart.js](https://www.chartjs.org) 4.5.1 (MIT), shipped in
`media/vendor/` with its licence.
