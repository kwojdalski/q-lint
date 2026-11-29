# Running queries: reference

Running code, tests, coverage, snapshots, cells, the REPL pane, profiling, placeholders, history, controls and debugging. The short version is [queries.md](../queries.md).

**Querying.** With a q file open:
- **Query Current Line**, `ctrl+q`.
- **Query Current Selection**, `ctrl+r`: the current line when nothing is
  selected.
- **Query Current Block**, `ctrl+e`: the statement the cursor is in, with
  its indented continuation lines.
- **Execute Entire File**, `ctrl+f10`, also in the editor's run menu: the
  whole file as one query, cut into statements as a block is. `ctrl+f10` is
  in none of VS Code's default keybindings on macOS, Windows or Linux; the
  keys KX's extension uses, `ctrl+d` and `ctrl+shift+d`, are VS Code's "add
  next occurrence" and Run and Debug view, and a `ctrl+alt` key is AltGr on
  Windows, which types `ę`, `€` or `@` on many layouts.

- **Run** and **Run test**, code lenses: **Run** above each function a
  statement at column 0 defines sends that statement, continuation lines
  and all; **Run test**, above a function named `test_*` (or qUnit's
  `testName`), sends it and then calls it with no argument. A definition
  under `\d .ns` is sent between `\d .ns` and `\d .`, so its body reads
  names as it does in the file, and a test there is called by its full
  name, `.ns.test_x[]` - which leaves the process at the root context
  afterwards. Either goes to the process the file is bound to, as the
  commands above do, and lands in the history. `q-lint.codeLens.enable`
  turns them off.

**Testing view.** The tests a **Run test** lens is drawn over - a
`test_*` or qUnit `testName` function a statement at column 0 defines,
`.qt.*` suites included - are listed in VS Code's Testing view, by file,
from the language server's reading of the workspace; so are k4unit suites,
CSV files with k4unit's `action,ms,bytes,lang,code,...` header, one test
per `true`, `fail` or `run` row. The list follows saves and files created
or deleted, and the view's refresh reads it again. **Run** runs the chosen
tests on the active connection, or asks which process to connect to when
there is none; **Run on q Process...** (the run button's menu) always asks.
A process tagged `prod`, `prd` or `production` is confirmed first. A
function test runs as its lens does - its definition under its `\d`, then
the call - and passes when nothing signals and it does not answer false
(`0b`, or a boolean list with a `0b`); the rest of its file is not loaded
first, so load what it needs (**Execute Entire File**) before. A k4unit
`true` row passes on `1b`, a `fail` row on an error, a `run` row on
anything but one; the file's `before` rows run once before its first test
and its `after` rows once after its last, and `k` rows go through `k)`.
The process's `\d` is put back after each test. A failure shows q's error
or the value at the test. `q-lint.testExplorer.enable` turns the
integration off: the tests leave the view and nothing is read or sent.

**Coverage.** The Testing view's **Coverage** profile (the run button's
menu, or **Run Tests with Coverage**) runs the tests with line coverage.
Before the first test, each function a workspace q file defines that the
process holds with the same text (trailing blanks aside) is replaced there
by a copy that counts each statement of its body, defined in its own
namespace as Redefine defines it; after the last test, every one is put
back and the counts show in the editor's gutter and the Test Coverage view.
A function changed on the process since it was loaded, or not loaded, is
left alone, and the run's output names those; one redefined while the tests
ran is left as it is then. A call made where q refuses a global write
(under `reval`, in a secondary thread of `peach`) answers as before and is
not counted. Only the name is replaced: a call made through a reference
taken before the run - a dictionary of handlers, `.z.ts`, a timer's
projection - runs the function as it was, and is not counted; the run's
output names the functions counted as never run, and says so. `.qlint.cov`
holds the counts and the originals
meanwhile, and is deleted after; `.qlint` itself stays, empty when nothing
else of q-lint's is in it, as q cannot remove a namespace. When the
functions cannot be put back over the active connection - another process
became active, the query timed out, the connection was lost - they are put
back over a connection of its own to the process the run instrumented,
waited for for 10 seconds; failing that, a warning names the functions that
may still be instrumented and the process, and the next coverage run there
puts them right first thing. The replacing and the putting back go through
the read-only guard; declined there, nothing more is sent. A statement is
counted, not each line inside it: an `if[...]` or a nested lambda counts
as part of the statement it is in. The first 500 q files found in the
workspace are measured; with more, the run's output says so.
`q-lint.testExplorer.coverage.enable`
removes the profile.

**Failed tests.** A failed assertion with two sides shows them as an
expected-against-actual diff in the Testing view: a k4unit `true` row
`a~b`, whose left side is one term (a name, literal, string, symbols or
a bracketed group, with any indexes), is sent as `(a;b)` - evaluated in the
same order, right first - and judged by `~`; a qUnit `assertEquals` or
`assertThat` that signals `assertThatFAIL` is read from `.qunit.ar`. The
right side is the expected value. **Re-run Failed q Tests** runs again
those the last run failed or could not run. `q-lint.testExplorer.failedTests.enable`
turns both off: a `true` row is sent as written.

**Snapshot tests.** **Record Query Snapshot** (a q editor's context menu)
runs the query at the cursor and writes its result, as the process prints
it, to `__snapshots__/<name>.qsnap` beside the file - after showing what
it will write and asking, a replacement included. The result is printed at
a 2000 by 2000 console (`\c` is set for the query and put back), so `\P`
still matters. Each `.qsnap` file is a test in the Testing view: its query
runs again and passes when the result is the same line for line, trailing
blanks aside, and a failure is shown as a diff. **Update Snapshot**, on a
snapshot in the Testing view or an open `.qsnap` file, records the new
result after asking. The file is plain text: `// q-lint snapshot`, `//
query`, the query, `// result`, the result. `q-lint.snapshotTests.enable`
turns them off: the files leave the view and the commands are hidden.

**Generate Test Stub.** On a function's definition, the light bulb (and
**Generate Test Stub**, in the context menu) writes a test for it in its
test file's style: `test_<name>.q` or `<name>_test.q` in the workspace, or
else a new `tests/test_<name>.q` (beside the file when there is no `tests`
folder). In a file of `.qt` suites the test joins the first suite
(`.qt.<suite>.test_<name>`); in a qUnit file it is `test<Name>`; otherwise
`test_<name>`. It asserts with `.qunit.assertEquals` where the file does,
and otherwise answers `actual~expected`. The arguments and the expected
value are `(::)` with a TODO, so the test fails until they are filled in.
It shows the stub and the file and asks first, adds to an existing file's
end as an edit that can be undone, and never writes over a file.
`q-lint.testStub.enable` removes the action and the command.

The code is cut into statements by q's own script rules: a line starting
with a space or tab continues the one above, `/` lines and block comments
are skipped, as is a first line starting `#!`, and a `\` line is a system
command. A closing `}` at column 0
starts a new statement, which q refuses, here as when it loads the file.
The statements run in order on the process, in its current `\d`, as its
console would run them, and nothing is defined on the process but what
your code defines. The result is formatted by the process at
`q-lint.output.consoleSize` and shown in the **q-lint: query** output with
the process and the time taken. An error shows q's message and, on kdb+ 3.5
and later, its backtrace. With no connection, a query asks which process to
connect to first. The output is coloured from the editor's theme: each
answer's `# process (n ms)` header, the error and its backtrace (each frame,
where it is and the caret under it), a table's rule and a keyed table's `|`,
numbers, symbols, temporal literals and strings, and an included query as q.

**Backtrace links.** Each frame of a backtrace (`[n]  file:line: code`) is
a link to the line that failed: in the **q-lint: query** output, in other
output channels such as a launched process's, and in a terminal running q
under `\e 1`. KDB-X prints the line that failed and PeachQ the line the
function starts on, followed by its whole text; the link reads the file and
opens whichever line holds the code above the `^`, at its column. A path
the process printed that is not on this machine opens the workspace file
sharing the most trailing folders with it. A frame with no file - a
function defined over IPC - links to where the workspace defines its name.
In a terminal, only the frame's header line is seen, so the link opens the
line the header names. `q-lint.backtraceLinks.enable` turns the links off.

**Abort Current Query** stops waiting at once. q has no message that cancels
a query, so the connection is closed and opened again; the process goes on
running the query, and the new connection is made once it is free, however
long that takes. **Disconnect**, or connecting to another process, stops
it waiting.
Escape in a q editor aborts too, while a query runs: the context key
`q-lint.queryRunning` is set then, and only then. What Escape already does
comes first - closing a suggestion list, parameter hints, a snippet, the
find widget, a selection, a notification, the dirty diff, a breakpoint's
widget, a message, accessibility help or a rename - and in a notebook it is left alone.
`q-lint.query.escapeAborts.enable` turns it off.

**Query a Tag**, on a tag row in Processes, in a q editor's context menu or
from the palette, runs one query on every saved and discovered process
carrying a tag (ignoring case; asked for when none is given), and shows the
answers as one table in the result panel - as a grid even in console mode -
with a `process` column first. The code is the selection, or the statement
at the cursor, placeholders filled in; it also takes a tag as the
argument of a keybinding. Each process is queried over a connection of
its own, eight at a time, opened for the query and closed after, so the
active connection is left as it was; its connect script runs first, and
the query controls apply (unlimited, unwrapped, the timeout). A
notification shows the progress, and cancelling it stops waiting. Tables
are kept as they came under the union of their columns, a column one lacks
left empty; a value that is not tabular is one row, its text in a `result`
column; a q error, or a process that could not be reached, one row, its
message in an `error` column. Each table is cut at `q-lint.query.gridLimit`
rows, as a grid query is. Every run lands in Query History under its
process. `q-lint.query.tagQuery.enable` off hides and refuses it.

**Compare Query Across Two Processes**, in a q editor's context menu or
from the palette, runs the selection, or the statement at the cursor, on
two processes you pick - the second pick says which the first was - each
over a connection of its own as **Query a Tag** does, and opens a panel
beside the editor showing the answers side by side: the first process's
columns, then the second's, each pair of rows on one line. Two tables are
lined up as **Compare with Previous Run** lines up two runs: by their key
when both are keyed by the same columns, otherwise by their place.
Columns are matched by name (one only a side has is struck through on the
other), and cells by their values, not by the digits the grid shows: two
floats that `q-lint.query.gridDecimals` or `\P` write alike still differ,
and are then drawn in full, and a column that is a float on one side and a
long on the other is named as such. A cell that differs is marked, a row
only one side has is marked on that side and hatched on the other, and a
line above says how many cells differ, how many rows only each side has,
or that the answers are the same. Anything that is not two tables - an
atom, a q error, a process not reached - is shown as the two texts side by
side; a float atom's text holds only the digits its process writes, so the
line then says the same to the digits shown (compare `enlist` of it for
every digit).
The first 5000 rows lined up are drawn; the counts are of all of them.
Both runs land in Query History. `q-lint.query.compare.enable` off hides
and refuses it.

**Watch Query** is off by default, as it sends code on its own: turn on
`q-lint.query.watch.enable`. In a q editor's context menu or from the
palette, it runs the selection, or the statement at the cursor, on the
active connection now (connecting first if there is none), and again every
few seconds - `q-lint.query.watch.interval` (5) is offered, 1 to 86400 - as
a query from the editor runs. A grid or chart is refreshed in place, under
the same tab, keeping its view, sort, filters and scroll, and **Compare
with Previous Run** compares it with the run before; in console mode each
run clears the output first. The status bar shows `watching rdb every 5s
(12)`; clicking it, or **Stop Watching Query**, stops it, and so do a
disconnect, a dropped connection, a connect elsewhere and turning the
setting off. A run due while a query is out is skipped. Only the first run
lands in Query History. On a process tagged `prod` (or carrying a tag the
read-only guard guards) it asks before it starts, and code that would
change a guarded process is asked about once, then. It also takes the code
and the seconds as arguments.

**Code cells.** A line that starts `/ %%` (or `/%%`) at column 0 starts a
cell, as `# %%` does in a Python file; the text after `%%` names it. To q
it is a comment, so the file loads as it always did. q's rules decide what
is a marker: a `/ %%` line inside a block comment (`/` alone to `\` alone),
after a `\` that ends the script, indented, or between a statement and its
indented continuation lines (`f:{x+`, `/ %%`, `  y}` is one statement to
q) marks nothing. The lines above the first marker are a cell when a
statement starts there. **Run Cell** (Ctrl+Enter in a q file with cells, or
the editor's context menu) runs the cell at the cursor and **Run All
Cells** every cell, on the process the file is bound to (connecting first
if none is), into the **q Interactive** window beside the editor: each run
with its cell's name, its code without the marker, the process, the time
and q's answer or error. Cells run one at a time, in order, and a run of
several stops at the first that fails. **Open Interactive Window** and
**Clear Interactive Window** do what they say. Each run lands in Query
History, and the read-only guard asks before a cell that would change a
guarded process. `q-lint.cells.enable` off hides and refuses the commands
and closes the window.

**Run Cell, Run Above, Run Below**: code lenses over each `/ %%` line.
**Run Above** runs the cells before that one, and **Run Below** that one
and those after it, as Jupyter's do, into the Interactive Window. The
palette has them as **Run Cells Above** and **Run Cell and Below**, for the
cell at the cursor. `q-lint.cells.codeLens.enable` off removes the lenses
and hides and refuses the two commands.

**Smart Send** is off by default, as it takes Shift+Enter and sends code
on a keypress: turn on `q-lint.smartSend.enable`. Then Shift+Enter in a q
editor sends the statement the cursor is in, continuation lines and all,
and moves the cursor to the first line of the next statement, skipping
blank lines, comments and block comments; on a blank or comment line it
only moves. With a selection, it sends the selection and stays.
`q-lint.smartSend.target` says where: `query` (the default) as **Query
Current Block** does, placeholders and all; `interactiveWindow`; `repl`,
the q REPL pane; or `terminal`, as **Send Current Block to Terminal** does.

**q REPL pane.** **Open q REPL Pane** opens a console beside the editor on
the connected process. Enter runs what is typed when its brackets are
closed and no string is open, and otherwise starts a new line, as the
Julia REPL does; Shift+Enter always starts one. A line typed inside an
open bracket reaches q as a continuation line, so `f:{x+` then `y}` is one
statement, as in a script. Up and Down walk the history (the last 500
inputs, kept across sessions), and Ctrl+R searches it as a shell does:
type to find the newest input containing the text, Ctrl+R again for the
one before, Escape to leave it. Tab completes the name before the cursor
from the process's own names (read with the Process Explorer's read-only
call, once until the next run, and only when Tab asks), the language
server's workspace symbols and q's words. Each input lands in Query
History, and the read-only guard asks before one that would change a
guarded process. Unlike **Start q REPL**, which starts a q in a terminal,
it runs on the process you are connected to. `q-lint.repl.enable` off
hides and refuses the command and closes the pane; the history is kept.

**`.qlint.view` and `.qlint.plot`**, R's `View()` for q. **Define
.qlint.view and .qlint.plot on Process** defines them on the connected
process - q-lint defines nothing anywhere unasked, so only this command
does, or each connect while `q-lint.view.defineOnConnect` is on (off by
default; never on a process the read-only guard guards). Then, in code
run from the editor, a notebook, a cell or the REPL, `.qlint.view t` opens
t in the result grid and `.qlint.plot t` as a chart, whatever the query
mode, and each gives t back, so `n:count .qlint.view select from t` works.
A dictionary or a list opens as a grid does. The value is shaped on the
process by the grid's own query (at most `q-lint.query.gridLimit` rows,
as when it was defined) and sent back as an async message on the handle
that called it; called from the process's own console or a timer, where
there is no caller, it only gives the value back. It defines
`.qlint.grid`, `.qlint.show`, `.qlint.view` and `.qlint.plot`. In grid or
chart mode the query's own result follows it into the panel, as another
tab. `q-lint.view.enable` off stops listening, so a call opens nothing,
and hides and refuses the command.

**Time Lines on Process**, in a q editor's context menu or the palette, runs
the selection - or the whole file when nothing is selected - one statement
at a time on the active connection, as a query would (assignments are
global, a `\d` holds for the statements after it), and draws each
statement's time and memory after its last line: `⏱ 2.34 ms · 8.0 MB`.
Time is q's own clock, `.z.p` before and after; memory is what `\ts`
reports allocating (a system command has none). It stops at the first
statement that fails, marked `✗` with q's error. Nothing of q-lint's is
defined on the process: the statements go with one lambda. The timing costs
something itself, and is measured each run - `::` through the same path a
hundred times - and said in the message and the hover: about 0.9 µs a
statement on KDB-X and 1.8 µs on PeachQ here, and `.z.p` advances in
microseconds on macOS, so a statement faster than that reads 0. Editing the
file, or **Clear Line Timings**, clears them. The read-only guard reads the
statements as it reads a query (`q-lint.query.lineTimings.enable`).

**Profile Functions on Process**, in a q editor's context menu or the
palette, runs the selection, or the statement at the cursor, with every
function of a namespace you name (`.lib`; the first one the code names is
offered) timed, as cProfile times a Python program. Each lambda directly in
the namespace is replaced for the run by its own text with the timing
written into it - a note, by `.z.p`, where its body starts and wherever it
hands a value back or signals - and the very objects that were there are
put back after, whether the run succeeded or failed (a function the run
itself defines anew keeps its new definition, and the panel names it); a
second message follows to make sure of it, and the working state in
`.qlint.prof` is deleted. A function timed is still one function: a call adds no frame to
q's stack, so a recursion as deep as q allows still runs, one through
`.z.s` is counted call by call, and a reference the run takes to a function
- a callback it registers, `.z.ts` - goes on answering once the profile is
over, the timing in it doing nothing then. The panel shows the functions as
a table - calls, total, self (less the calls it made), per call, longest -
sortable by any column, and the calls as a flame chart, merged by their
path of callers. The timing costs time on every call: it is measured on
the process before each run (a thousand calls of `{x}` timed against a
thousand plain ones; about 1 µs a call on KDB-X here) and the panel says
how much it adds in all. Only functions called by name are seen: one stored
in a dictionary or set as a callback before the run keeps the original,
projections and compositions are not timed, nor is a function whose text is
not a q lambda's (one written in k), which the panel names; and at most the
first 100,000 calls are recorded. A call that an error of q's own ends
(`'type`, not a `'` the text writes) is not seen to end: it is closed when
a timed caller of it returns, or the run ends, and a call made in between
is drawn under it. Since a run
replaces the namespace's functions, the read-only guard asks first on a
guarded process, whatever the query (`q-lint.query.functionProfile.enable`).

**Placeholders.** A query from the editor (line, selection, block or entire
file) that holds `{{name}}` asks for each name's value in an input box, then
sends the code with the values put in place, as written - so a symbol is
typed `` `AAPL `` and a date `2024.01.01`:

```q
select from trade where date={{day}}, sym={{sym}}
```

Each box starts from the value you gave that name last, remembered across
sessions; Escape runs nothing. The history keeps the code as it was sent,
values in place. A placeholder is a q name (`day`, `.ns.v`, `start_date`)
found outside strings and comments; `{{x}}`, `{{y}}` and `{{z}}` are q
lambdas and never asked for. A lambda that reads a global as `{{a}}` is
taken for one too: `q-lint.query.placeholders.enable` turns them off.

**A long query.** While a query runs, the status bar spins and counts its
time (`q: rdb 1m 05s`). When one that ran at least `q-lint.query.notifyAfter`
seconds (10 by default; `0` never) ends while the VS Code window is not
focused, a notification says so: finished, failed with q's error, or timed
out. One you aborted is not announced. `q-lint.query.progress.enable` off
turns both off: the status bar only spins.

**Connection health.** Both are off by default, as each acts without being
asked. With `q-lint.connection.heartbeat.enable` on, q-lint sends `::` as a
plain string on the active connection every
`q-lint.connection.heartbeatInterval` seconds (30 by default), and the status
bar shows its round trip: `q: rdb 3 ms`. It defines nothing on the process,
and a q error back (a gateway that refuses the string) still counts as an
answer. It is skipped while a query or the Process Explorer's read is out,
and a query sent while one is out waits for it; one unanswered for 5 seconds
shows as `no answer 12s` - the process is busy, or gone. Which, q-lint asks
at every third heartbeat that finds one still out: its host is dialled, and
a host that takes no connection - a VPN down, a network gone without a
word - has the connection closed as dropped, where a busy process keeps
it. Every connection also has TCP keepalive on, so one idle on a dead
network closes without a heartbeat. A process that logs
its clients sees every heartbeat. With
`q-lint.connection.autoReconnect.enable` on, a connection the process or the
network drops is reconnected: the status bar shows `reconnecting to rdb (2
of 5)`, the tries wait 1, 2, 4... seconds (at most 30) up to
`q-lint.connection.reconnectAttempts`, failures are quiet until the last,
and the connect script runs again. **Disconnect**, connecting elsewhere or
turning the setting off stops it; a connection you closed, or one aborted,
is never reconnected this way.

**Query History** lists each query with its process, time, duration and
outcome; the buttons on a row run it again on the active connection and
**Copy Query** copies its code, and **Clear Query History** empties it.

**Filter Query History**, on the view's title bar, narrows it by process,
outcome (succeeded; failed, which is any of error, timed out and aborted; or
each of those) and text found in the code or q's error, ignoring case. It
asks for each in turn, starting from the current filter, and takes
`{"process", "outcome", "text"}` as an argument for a keybinding. The view's
title says what it is filtered by, and **Clear Query History Filter**, in
place of the filter button, shows every query again. The filter lasts for
the window. **Export Query History** writes the queries the view shows
(through the filter, if one is set) to a file: a `.q` file as a q script,
oldest first, each query after a `/` comment naming its process, time,
duration, outcome and error; any other name as JSON,
`{"queries": [{"process", "at", "millis", "outcome", "error"?, "code"}]}`,
newest first. `q-lint.queryHistory.search.enable` off hides the filter and
export, and clears a filter set.

**Saved Queries**, a view in the q-lint panel, keeps named queries for the
workspace. **Save Query** - on the view's title bar, in a q editor's
context menu, or on a Query History entry - saves the selection, or the
statement at the cursor, or that entry's code, as written, under a name you
give (the first line is offered); placeholders stay in it and are asked for
each time it runs. Saved from a file that names its TorQ gateway server
types, it keeps that `/ @servertypes` line above its code, and its runs,
scheduled exports and dashboard tiles go to them. On a saved query's row: **Run Saved Query** runs it on
the active connection as a query from the editor runs (connecting first if
there is none; the read-only guard applies, and it lands in Query History),
**Edit Saved Query** - also a click on the row - opens it as a q document of
its own (`q-lint-saved:/name.q`), linted as any q file, where saving saves
the query, and **Rename** and **Delete Saved Query**, which asks first.
Each takes a query's name as an argument for a keybinding. The list is kept
in the workspace's storage, not in a file, so each workspace has its own and
nothing is written into the folder. `q-lint.savedQueries.enable` off removes
the view and its documents and makes the commands refuse; the queries are
kept for when it is on again.

**Query controls.**
- **Toggle Unlimited Query**: while on, the console text is not cut at
  `q-lint.output.consoleSize`, and a grid or chart is sent every row, not
  `q-lint.query.gridLimit`. The status bar shows `unlimited`, and clicking
  it turns it off. It stays on until turned off, as q-pro's does, but only
  for the window: a reload turns it off, so a result sent whole is never
  left over from an earlier session. One cut q makes itself remains: KDB-X
  writes an atom or a list item with `-3!`, which stops at the process's own
  `\c` width, so a simple list (`til 100000`) or an enumerated one
  (`exec sym from trade` on an HDB) is sent as its values and written out
  by q-lint instead, and a general list's long items are still cut at `\c`.
- **Toggle Unwrapped Query**, or `q-lint.query.unwrapped`: for a gateway
  that refuses a lambda, the code is sent as plain strings, one per
  statement in order, stopping at the first error, as a client that sends
  strings sends them; q-lint runs nothing of its own there. The process
  evaluates each as it evaluates any string (its `.z.pg`), so a `\d` lasts
  only for its own statement. The answer is whatever the process returns,
  formatted by q-lint: tables, keyed tables, dictionaries, lists and atoms
  as q's console writes them, and a table, dictionary or list reaches the
  grid and chart too. A lambda is shown as its text; any other function
  (a primitive, a projection, a composition) is only said to be one, and a
  float is written at q's default `\P` of 7 digits, since q-lint asks the
  process nothing of its own. Errors still come back as q errors, without
  a trace. The status bar shows `unwrapped`.

  This is direct evaluation, and a process can set it for itself with
  **Set Process Evaluation** (`"evaluation": "direct"` or `"wrapped"`),
  which wins over the setting; the status bar shows `direct` and the
  connection's tooltip says which applies. The trade-off: wrapped runs your
  code inside q-lint's lambda, which gives a backtrace, q's own formatting,
  paging and `reval` on a guarded process; direct sends only your code, so
  it works where a lambda is refused, but has no backtrace, the result is
  formatted by q-lint, and nothing is read-only on the server - the
  read-only guard still reads the code first, and on a guarded process
  q-lint says once that the process does not enforce read-only. Run Query, the REPL, Interactive
  Window and Smart Send, notebook cells, Run with Parameters, `{{q: }}` live
  values, the connect script and the agent tool all evaluate directly;
  features that need q-lint's lambda (benchmark, line timings, snapshots,
  Explain aj, Run Query Asynchronously, logpoints...) refuse before sending
  anything, naming the mode. The Process Explorer reads a direct process
  only on Refresh, with plain requests (`tables[]`, `` key` ``, `\a`, `\f`,
  `\v` per namespace): names and kinds only, and a request the process
  refuses shows as unavailable.
- **Query timeout**, `q-lint.query.timeout` seconds (`0`, the default, is
  none): a query still running then is aborted exactly as **Abort Current
  Query** aborts it, and the history records it as timed out.
- **Choose Connection for File** binds the active file to a process, kept
  per workspace and kept when the file is renamed or moved (an untitled
  editor's only until it or the window closes, so the next `Untitled-1` is
  not bound to it), and takes a label as an
  argument for a keybinding. A query from that file (line, selection, block or entire file) switches the
  connection to its process first, connecting if nothing is connected -
  there is one connection at a time, so the file's process becomes the
  active one, and an unbound file then queries it too. The history, a
  rerun, Preview and notebooks use the active connection, never a binding.
  While the file's process is not the active connection, the status bar
  shows `file: <label>`. **Clear Connection for File** removes the binding.
  Renaming the process (**Edit Process**) carries its files along, and
  deleting it removes their bindings.
- **New Query for Process**, in the palette and on a process in the
  **Processes** view, opens an untitled q editor already bound to that
  process, as **Choose Connection for File** would bind it: what you run
  from it goes there, whatever is connected, with the read-only guard and
  the production confirmation as for any query. Nothing is sent until you
  run something. Saved as a file, the file keeps the binding, so its
  queries still go to that process; **Clear Connection for File** removes
  it.
  `q-lint.processes.newQuery.enable` off hides the command.
- **Reveal Process** selects the connected process in the **Processes**
  view, and shows the view. **Open q-lint Settings** opens Settings at
  q-lint's.

Unlimited and the timeout apply to queries from the editor, the history
and Preview; direct evaluation applies wherever your code is run.

**Parameter cache.** **Toggle Parameter Cache**, `ctrl+shift+'` (also in
the editor's context menu), is for running a lambda's body a line at a
time with real arguments. On the innermost lambda at the cursor it inserts
one statement, first in the body:

```q
f:{[a;b] a+b}   /  becomes
f:{[a;b].qlint.cache.p1a2b3c:(a;b);`a`b set'.qlint.cache.p1a2b3c; a+b}
g:{x*2}         /  becomes
g:{.qlint.cache.p4d5e6f:x;`x set .qlint.cache.p4d5e6f;x*2}
```

A typed or pattern parameter list, `{[x:`j;y]}` or `{[(a;b);c]}`, is one
q reads too: the statement goes after it, and keeps each name it binds
(`x` and `y`; `a`, `b` and `c`).

Run the definition (**Query Current Block**), call the function once, and
each parameter is then a global holding that call's value, so **Query
Current Line** or **Block** on a line of the body runs with them. The
parameters are the `[a;b]` list, or else `x`, `y` and `z` up to the highest
one the body reads. A lambda with none - `{[] ...}`, or a body that reads
no `x`, `y` or `z` - is left alone, and the command says so. When the `{`
line holds nothing after the parameters, the statement gets a line of its
own, indented as the body's next line so q still reads it as part of the
definition; otherwise it goes straight after the parameters. Toggling again
on the lambda removes exactly what was inserted, leaving the file as it was,
byte for byte. If the lambda names `.qlint.cache` in a form q-lint did not
insert, or one edited since (a parameter renamed, say), the command refuses
and leaves it for you to remove. While the active file holds a cached
lambda, the status bar shows `params cached`.

Inserting the statement changes only the file. Nothing happens on a process
until the instrumented code runs there - the definition loaded and the
function called - and only then does each call define globals on it: one
named after each parameter (`a`, `b`, `x`...), set with `set`, so in the
namespace current when the call runs, replacing any global of that name;
and `.qlint.cache.<id>`, holding the call's arguments, in the `.qlint.cache`
namespace. Toggling the statement off and loading the definition again stops
that, but does not delete the globals already defined. Do not leave it in
code that runs anywhere it matters.

**Logpoints.** **Add Logpoint** (a q editor's context menu) logs the calls
of the function under the cursor - or one named - on the active process
without editing its file: the function is replaced there by its own text
with one statement more at the start of its body, which prints
`(name; arguments)` with `0N!`, to the process's console or log (a launched
process's output channel), and keeps the last 1000 calls as text in
`.qlint.log.hits`; what the name held is kept in `.qlint.log.saved`. The
function is otherwise itself: a call uses no more of q's stack, so a deep
recursion runs as before, and a call it makes of itself through `.z.s` is
logged too. Where q refuses a global write - a call made under
`reval`, or in a secondary thread of `peach` - the call is printed but not
kept, and the function answers as before. A call q refuses on a typed or
pattern parameter list never starts, and is not logged. The editor marks the definition `logpoint on
<process>`. **Show Logpoint Hits** reads the calls kept, **Remove
Logpoint** puts one function back, and **Remove All Logpoints** all of
them; a function redefined while it had a logpoint is left as it is. What
reads or replaces a definition takes the function as it was before the
logpoint: **Check Drift**, **Diff Function** and **Open Function Source**
show it without the logging, a coverage run and **Capture Locals** work
over it and put the logpoint back, and hot reload and **Redefine on
Process** put the logpoint on the new definition. A backtrace names the
function as before. With
the last one removed, `.qlint.log` is deleted and `.qlint` is left empty: q
cannot remove a namespace. Only a lambda takes one, and a projection or
alias made of the function before keeps calling the original; a reference
taken while the logpoint is on - a handler, a timer - keeps answering,
unlogged, once it is removed. Adding and
removing go through the read-only guard; reading the
hits changes nothing. `q-lint.logpoints.enable` hides the commands.

**Locals at the error.** **Capture Locals at Last Error** looks into the
last query from the editor that failed. Pick a function its backtrace names
(the innermost first), confirm, and the query runs again with that
function replaced by a copy that keeps, as the parameter cache does, each
call's arguments, the statement it is on, and each local a statement at the
top of its body assigns (`a:`, `a+:`, `a[i]:`), once that statement has
run. The function is put back in the same call, error or not, and what was
kept opens as a document: the arguments, the statement that failed, and the
locals. It runs the query again as written, so it can change data again;
the replacing goes through the read-only guard. When the run again times
out or the connection closes, the function is put back over a connection of
its own to that process; when that fails too, a warning names the function
and the process it is still replaced on. A local assigned inside an
`if[...]` or a nested lambda is not seen. `q-lint.localsAtError.enable`
hides the command.

**q terminal.** With a q file open:
- **Run Code from Terminal**, in the editor's run menu: saves the file and
  starts `q-lint.terminal.qBinary` on it in a terminal named after the
  file, in the workspace folder. Running it again closes that terminal and
  starts a fresh q.
- **Run File with Arguments...**, in the editor's run menu and context
  menu: the same run, with words after the file and input for q. A quick
  pick lists the argument sets saved for the file, newest first, and **New
  arguments...** asks for the words (which q reads as `.z.x`; double quotes
  keep spaces together, and q takes its own options, such as `-p` or `-c`,
  from anywhere on the line and leaves them out of `.z.x`), then for lines
  to type into q's console once it starts, one at a time until an empty
  one. The set is saved for the file in the workspace, the last ten kept;
  **Forget saved arguments...** removes one. Nothing runs but on the pick,
  or on a set given as the command's argument by a keybinding:
  `{"args": "-p 5001", "input": ["show .z.x"]}`.
  `q-lint.terminal.runWithArguments.enable` off hides it.
- **Send Current Line to Terminal**, `ctrl+shift+q`.
- **Send Current Selection to Terminal**, `ctrl+shift+r`: the current line
  when nothing is selected.
- **Send Current Block to Terminal**, `ctrl+shift+e`.

**Start q REPL** starts `q-lint.terminal.qBinary` with no file in a new
terminal named `q`, with `q-lint.terminal.envPath`'s variables, in the
workspace folder; code is sent there from then on.

The code goes to the last q terminal q-lint started, and with none open a
new one starts `q-lint.terminal.qBinary` with no file. It is cut into
statements as a query is, and each statement is sent as one line, since q's
console reads one line per statement: its continuation lines are joined
with a space, as q joins them in a script, a trailing `/` comment is cut,
and a string that runs onto the next line keeps the newline as `\n`. A
`\d` line moves the console's namespace as it would a script's. The
terminal runs your shell, which starts q, so the code goes to whatever the
terminal is running: once q exits, it goes to the shell.
