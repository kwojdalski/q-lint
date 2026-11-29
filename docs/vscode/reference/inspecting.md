# Inspecting processes and editor helpers: reference

The Process Explorer, monitor, drift detection, hot reload and the helpers that read a process. The short version is [queries.md](../queries.md#inspecting-a-process).

**Process Explorer** shows what the connected process holds: its
namespaces, the root first, less those in
`q-lint.processExplorer.excludedNamespaces`; under each, its tables with
their row counts and columns (key columns marked), its functions with their
parameters - a typed or pattern one as the lambda writes it, `b:`s` or
`(u;v)`, where KDB-X names it `1` or `0` - and its variables with their
type and count. A partitioned table
is not loaded to count it: its count is each partition's, from `.Q.cn`, and
the row says so; one it cannot count (a partition missing its directory) is
shown not counted. It is read in one call that defines nothing on the process,
on connect, on **Refresh Process Explorer**, and after each query when
**Toggle Process Explorer Auto Refresh** has turned
`q-lint.processExplorer.autoRefresh` on - never as you type. On a process
with thousands of names it reads 100 namespaces at most, the first 500
names of each in sorted order, and a table's first 500 columns, and says how
many it left out. **Preview**,
on a table or a variable, runs its first `q-lint.processExplorer.previewLimit`
rows, or the variable, as a query. The explorer shares the query connection:
while a query runs it waits and refreshes after, and a query sent while it
reads waits for it.

**Table details.** Hovering a table in the Process Explorer shows its
columns with their types, attributes (`s`orted, `u`nique, `p`arted,
`g`rouped) and foreign keys, from `meta`, its rows, and for a table in
memory the bytes it takes (`-22!`). A partitioned table is counted by
`.Q.cn` and its `meta` read from the last partition; neither it nor a
splayed table is loaded or measured, and the hover says so. With
`q-lint.processExplorer.editorTableHover.enable` on (it is off by default,
since it asks the process whenever the mouse rests on a name), hovering a
table's name in a q editor shows the same, shorter, beside the language
server's hover. Details are read once per refresh of the explorer.

**Table templates.** **Table Templates...**, on a table's right-click menu
in the Process Explorer, reads the table's `meta` and offers:
- **Select first 100**: `select[100] from trade`, or for a partitioned
  table the last partition's first rows, `select from quote where
  date=last date, i<100`;
- **meta**: `meta trade`;
- **Count by date**: rows per partition, `select count i by date from
  quote`, or per date of the first date or timestamp column, `select count
  i by date:time.date from trade`;
- **Insert template**: `` `trade insert ( `` with a typed null for each
  column, enlisted, one per line with its name and type (and the table a
  foreign key needs a key of), for an in-memory table.

A read picked runs as a query, as **Preview** does; the insert template
opens in an editor to fill in, and is never sent.

**Schema diagram.** **Show Schema Diagram**, on the Process Explorer's title
bar or in the palette, draws the connected process's tables - the root
namespace's and those of the namespaces the explorer shows, up to 80 - as
boxes with their columns and types (keys underlined, the first 40 columns),
and an arrow from each foreign key column (enumerated over a keyed table)
and each link column (dashed) to the table it points into, all read from
`meta` in one call that defines nothing. The panel runs no script. **Save
Schema Diagram as SVG** and **Copy Schema as Mermaid** (an `erDiagram` for
Markdown) are on its title bar.

Each has its own setting, `q-lint.processExplorer.tableTemplates.enable` and
`q-lint.processExplorer.schemaDiagram.enable`, on by default; off, its
commands are hidden and refuse, an open diagram closes, and nothing is
read.

**Live values.** With `q-lint.liveValueHover.enable` on (off by default,
since it asks the process whenever the mouse rests on a global), hovering a
global in a q editor shows its value on the connected process beside the
language server's hover: its kind and count, then the value as the console
prints it - within `\c`'s rows and columns - cut at 2,000 characters. The
language server says which global the mouse is on, under the `\d` in force,
so a local or a word of q's asks nothing. The name is found by its
namespace's `key`, never by evaluating it; a view is named and not run, a
partitioned table is not printed, and a process tagged `prod`, `prd` or
`production` is not asked. The read waits up to a second for a query to
finish, and shows nothing if it does not.

**Process names in symbol search.** With `q-lint.processSymbols.enable`
on (off by default, since a search then asks the process), **Go to Symbol
in Workspace** (Ctrl/Cmd+T) also lists the functions, variables, tables
and views the connected process defines and no workspace file does, each
marked with the process it is on. They are read only while you search, by
one fixed lambda that lists the root's and each namespace's names with
`\f`, `\v`, `\a` and `\b` (no value is evaluated, so a view is never run),
through the same free-connection path as the Process Explorer, so a busy
process adds nothing; the names are kept five seconds between keystrokes.
One-letter namespaces (`.q`, `.z`, ...) are left out, and a process tagged
`prod`, `prd` or `production` is not asked. Choosing one opens a short note
on what it is; **Open Function Source** reads a function's text.

**Undefined names.** With `q-lint.undefinedNames.enable` on (off by
default, since it asks the process on its own), a q file gets a warning on
each global it reads that neither the workspace nor the connected process
defines - a name defined only on the process, by a script outside the
workspace or by hand, is no longer a mystery. The language server lists the
names no workspace file defines (not q's words, nor a name in a one-letter
namespace such as `.z.pc`, nor a name in a qSQL phrase that may be a
column), and the process is asked which of them its namespaces hold, by
`key`, evaluating nothing. The active file is checked when it is opened,
saved or brought to the front, on connect and after each query, only while
the connection is free; a disconnect clears the warnings. A production
process is asked only by **q-lint: Check Undefined Names on Process**,
after a confirmation.

**Function source.** **Open Function Source**, on a function in the Process
Explorer or the name under the cursor in a q editor, shows the function as
the process has it (`last value f`) in a read-only editor, headed by the
namespace it was defined in; a projection or composition is shown as q
prints it. **Edit and Redefine**, in that editor's title bar, copies a
lambda into a new q editor, and **Redefine on Process** in its title bar
sends the edit back. It asks first, in a modal that warns when the process
is tagged `prod`, `prd` or `production`; it goes only to the process the
function came from, and is refused if the function there has changed since
it was opened. The new text is parsed in the namespace the function was
defined in, so its globals mean what they meant, and the process's own
`\d` is left as it was. Nothing is written to a file: a restart of the
process brings back the old definition.

**Drift detection.** **Check Drift Against Process**, in the Process
Explorer's title bar or the palette, compares the functions the workspace's
q files define with what the connected process holds. A definition is a
top-level `name:{...}`, in the context `\d .ns` gives it, as loading the
file would define it; a KDB-X module's - a file assigning `export` - are
in the context `use` runs it in, `.m.mymod.f` for mymod/init.q (`.m.pkg.0sub.k`
for pkg/sub/init.q), named by the file's path in its workspace folder.
Texts are compared without trailing blanks. It reads
each name's `last value` from the process, and changes nothing there. The
list shows the functions that differ, are not defined on the process or
are not a lambda there; picking one that differs opens a diff of the
process's text and the file's, and picking another opens the file at its
definition. An open file is read as the editor has it. It reads up to 5000
files and 20,000 definitions, and its summary says so when the workspace
has more than it compared. Off by default
(`q-lint.processExplorer.driftDetection.enable`), since it reads every
function the workspace defines from the process.

**Hot reload on save.** With `q-lint.hotReload.enable` on (it is off by
default), saving a q file sends the function definitions the save changed
to its process: the process the file is bound to by **Choose Connection
for File**, which must be the connected one, or the active connection when
it has no binding. It never connects. Each goes as **Redefine on Process**
sends an edit: after the same modal, with the same warning for a process
tagged `prod`, `prd` or `production`, parsed in the namespace the function
was defined in, and refused if the process no longer holds the text it was
read with. A function is replaced only while the process holds the text
the file had before the edit - when the file was opened, or last reloaded
- so a process that has drifted is never overwritten: such a function, a
new one, or one the process does not hold as a lambda is listed as not
sent. You are asked on every save that sends something, until you pick
**Reload on Every Save** for that file and process, which lasts until the
window closes or the setting is turned off; a production process is never
offered it. A KDB-X module's function (`.m.<module>.<name>`) is replaced
in what the module exports too: in its `export`, which the next `use`
answers, and in every global holding what it exported - `` m:use`mymod ``
keeps the functions themselves, so `m.f` would otherwise run the old one.
A handle kept in a local or a projection keeps what it has. **Redefine on
Process** does the same.

**Find Callers in Process**, on a function in the explorer or the name
under the cursor, lists the loaded functions that call it, read from what q
parsed rather than from text: each lambda's globals, resolved in its
namespace (a lambda defined in `.ns` that calls `f` calls `.ns.f`), and
those of the lambdas nested in it. A local, a parameter, a string or a
comment that spells the name is not a call. A lambda whose text holds the
name as a symbol (`` value(`f;x) ``) is listed as naming it. Picking one
opens its source at the call. Namespaces in
`q-lint.processExplorer.excludedNamespaces` are not read.

**Process Monitor** shows the connected process's memory (`.Q.w[]`), its
open handles (`.z.W`) with the bytes queued on each and which is this
connection, its timer (`\t`, `.z.ts`, and TorQ's `.timer.timer` when there
is one), its `\` settings and its version, pid and host. It reads them in
one call when shown, on connect and on **Refresh Process Monitor**, and
every `q-lint.processMonitor.refreshInterval` seconds while shown, if set.
It never reads the command line (`.z.x`), which can hold a password.

**HDB Browser**, for a process that has loaded a partitioned database,
shows its partition field, root, segments (`par.txt`) and sym file size;
its partitions, newest first, with the rows of each table in each; and its
tables with their rows in all, splayed ones too. No data is read: the
partitions are `.Q.pv`, the rows `.Q.cn`, which reads each partition's count
from a column file and caches it in `.Q.pn` as the explorer does, and the
sym file's size `hcount`. The newest 1000 partitions are listed.

**Connected Clients** shows the connected process's open handles
(`.z.W`): each handle, what is queued on it, the kind of socket (TCP or a
Unix socket, TLS, a WebSocket, where `-38!` tells) and, where TorQ's
`.clients` records them, the user and host - q itself keeps no address for
another client's handle, and the view says so. The handles include those
the process opened itself; this extension's own is marked. **Close Client
Handle**, on a row, asks first and sends `hclose`; on a process the
read-only guard guards it is refused outright, not asked about. **Timers** shows the
process's `\t` interval and `.z.ts`, and TorQ's `.timer.timer` jobs - each
with its period, next and last run - the first 200. **Turn Timer On/Off**,
on a job, sets its `active` flag; **Set Timer Interval (\t)** sends
`system "t N"` (0 turns the timer off); both go through the read-only
guard. Each view is read by a fixed read-only lambda when shown, on
connect and on Refresh, sharing the query connection as the Monitor does,
and has its own switch: `q-lint.connectedClients.enable` and
`q-lint.timers.enable`.

The Monitor, the HDB Browser, Open Function Source and Find Callers share
the query connection as the explorer does: they never interrupt a query,
and wait a moment for one to finish. Each of these features has its own
`enable` setting (below); turned off, its commands are hidden and refuse,
its view or hover is gone, and it sends nothing.

**Help and Feedback** links to the extension README, the
[rule reference](https://github.com/kwojdalski/q-lint/blob/master/docs/rules.md),
**Report a Bug** and **Suggest a Feature** (a new GitHub issue, labelled
`bug` or `enhancement`) and the
[release notes](https://github.com/kwojdalski/q-lint/releases). Each opens in
your browser.

**Live completion**, when turned on with
`q-lint.processExplorer.liveCompletion.enable` (off by default, as VS Code
then stops offering the words already in the file). While connected, completion in a q file adds the process's global
names, as read by the explorer, to the language server's, and inside a qSQL
statement - `select`, `exec`, `update` or `delete` ... `from
t` - the columns of `t` first. It adds nothing inside a string or a comment.
A name q cannot parse (`café`, `a b`, made with `set`) goes in as Preview
reads it, by its symbol: ``get`$"café"``.

## Inspecting processes, and editor helpers

Each of these has its own setting, listed under
[Process tool settings](settings.md#process-tool-settings); off, its commands and views
are gone and it sends nothing. Each reads only when you run its command or
press its view's **Refresh**.

**Tickerplant Subscribers**, a view in the q-lint panel, shows the
connected tickerplant's subscriptions (`.u.w`) by table: each subscriber's
handle, its output queue (`.z.W`, marked when bytes are waiting), the
symbols it asked for, and its host where the process records one - TorQ's
`.clients.clients` does; plain q keeps no host for another handle, and the
view says so. It reads nothing until **Refresh** is pressed, then sends one
read-only lambda, as the Process Explorer reads, without interrupting a
query. A process without `.u.w` is said to be no tickerplant.
`q-lint.tickerplant.subscribers.enable` off removes the view.

**System Settings**, a view in the q-lint panel, shows the connected
process's `\c`, `\s`, `\P`, `\T`, `\g`, `\o`, `\z` and `\w`, each with a
note on what it does (hover the row), read when **Refresh** is pressed.
**Edit System Setting...** (the pencil on a row) asks for a new value,
checks it against what the setting takes - digits, a sign, `0N` and spaces
only ever reach `system` - and asks before sending `\x value`; on a process
the read-only guard guards, the guard asks instead, with its warning. `\w`
is shown, not edited: kdb+ changes the limit only for a process started
with `-w`, and PeachQ not at all. Nor is `\s`: q changes its secondary
threads from its own console only, never over a connection. `q-lint.processes.systemSettings.enable`
off removes the view and its commands.

**Process Files**, a view in the q-lint panel, browses the q host's
directories through the connected process, as qStudio's remote folder does,
for a host you reach only over q. **Browse Process Files...** (the view's
folder button, or the palette) starts at a path you type, or the process's
working directory; each directory is listed (`key` on its path, at most 1,000
entries) when it is expanded. A file opens read-only, its first 1 MB only
(`read1`), with a last line saying when it was cut; a binary file is not
shown. Every read is a fixed read-only lambda; nothing is written.
`q-lint.processes.fileBrowser.enable` off removes the view.

**Diff Function Across Processes...** (a q editor's context menu, or
the palette) reads a function's definition - the name under the cursor, or
one typed - on two processes you pick and opens VS Code's side-by-side diff
of them. **Diff Namespace Across Processes...** reads every function
directly in a namespace on both and lists the ones that differ or are on
one side only; the one picked opens the same diff. A side whose process
holds the name as something other than a function says what - "a table",
"a dictionary", "a view" - where one that does not hold it says it is not
defined. Each process is read
over a connection of its own, closed after, with a read-only lambda, so the
active connection is left as it is. `q-lint.processes.functionDiff.enable`
off hides both.

**Find in Processes...** (on a tag row in Processes, the view's title,
or the palette) searches the function definitions - and, when you ask,
the variable names - of every process with a tag, ignoring the case of
A to Z (q's `lower` changes no other letter), in the root and every namespace but q's own. The hits land in the **Find in
Processes** view: each process, its functions, each matching line; a line
opens the function's live source, read again from that process, at the
line. Each process is searched over a connection of its own, eight at a
time, with a read-only lambda, at most 500 hits each; one that cannot be
reached is shown as failed. `q-lint.processes.findInProcesses.enable` off
removes the view and the command.

**Inline results.** After **Query Current Line** or **Query Current
Selection** (Ctrl+Q, Ctrl+R; not a block, a file or the **Run** lens), the
result's short form - q's console text on one line, cut at 80 characters, or
the error - shows after the end of the line it came from (the selection's
last line), in the code lens colour, with the whole result and its time on
hover. It stays until that line is edited; **Clear Inline Results** clears
them all. It draws what the query answered and sends nothing more.
`q-lint.query.inlineResults.enable` off clears them and draws none.

**Benchmark Expression** (a q editor's context menu, or the palette)
times the selection, or the statement at the cursor, on the connected
process with `\ts:N`, repeated K times - and, when you give a second
expression, that one too, to compare. The panel shows a table (min,
median, mean and max time per run, the space, and the second against the
first) and a chart of each. It runs only when you run the command, and the
expressions go as a query does: the read-only guard reads them as
`\ts:N expression` and asks first when one would change a guarded process.
`q-lint.query.benchmark.enable` off hides the command and closes the
panel.

**Join Assistant...** (a q editor's context menu, or the palette) asks
for two tables - one of the connected process's, the query behind the
result on show, or an expression you type - reads their columns, types,
attributes and keys (`meta`, so a partitioned table is not read), and
offers the joins they allow: `lj` and `ij` on the right table's keys (or the
symbol columns both share, with the `xkey` written in), `aj` and `wj` on a
time column both have, with the `xasc` they need unless the right table is
already sorted or grouped, and `uj` for tables alike. Each comes with why;
the one you pick is inserted at the cursor - after the selection, never
over it - or in a new q editor. The two expressions are sent through the
read-only guard. `q-lint.query.joinAssistant.enable` off hides it.

**Explain aj Match...** (a q editor's context menu, or the palette)
finds the `aj` or `aj0` call in the selection or the statement at the
cursor, asks for a row of its left table, and re-runs the match for that row
on the connected process: the right table's rows with that row's keys, then
the last of them at or before its time, found by `bin` as `aj` finds it. It
shows the row matched, or why none was - no right row has that key, or the
earliest one is after the row's time - and warns when those right rows are
not in time order, as `aj` assumes. The call's arguments go through the
read-only guard. `q-lint.query.ajExplainer.enable` off hides it.

**Open Scratch Buffer** (a process's context menu in Processes, or the
palette) opens that process's own q file, kept in the extension's storage -
so it is there in the next session, in any workspace, and never in your
repository - and binds it to the process, as **Choose Connection for File**
does, so what you run from it goes there. It sends nothing itself, and
never writes over what you wrote. `q-lint.processes.scratchBuffer.enable`
off hides it.
