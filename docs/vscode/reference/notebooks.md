# q notebooks: reference

The short version is [notebooks.md](../notebooks.md).

A `.qnb` file opens as a notebook of q code cells and markdown cells;
**New q Notebook** opens an untitled one, to save as a `.qnb` file. Its
cells run on the active connection - with none, the first run asks which
process to connect to - one at a time, in order, each numbered and timed.
A cell is cut into statements as a query is, and runs as one, defining
nothing on the process but what its code defines. A run of several cells
stops at the first that fails. Interrupting a cell does what **Abort
Current Query** does: q-lint stops waiting, and reconnects once the process
is free. Cells are not linted.

A cell's first lines can choose how its result is shown:
- `/ @console`, the default: the result as the process formats it, at
  `q-lint.output.consoleSize`. A value of `::`, such as an assignment
  ending in `;`, shows nothing, as in q's console.
- `/ @grid`: a table as an HTML table, coloured from the editor's theme,
  with a key column marked. At most `q-lint.notebook.rowLimit` rows (1,000)
  are sent - the table's first, or with `q-lint.notebook.rowLimitFrom` set
  to `last` its last - and the output says when the table was cut and
  which rows it shows. Each value is sent as `string` writes it, so
  a timestamp keeps its nanoseconds.
- `/ @chart line`, `bar`, `scatter` or `histogram`: a table, a keyed
  table, a dictionary or a list as a chart, drawn as query **Chart** mode
  draws it - the numeric columns against the first (a list against its row
  numbers; a histogram bins every
  numeric column, in 20 bins), a temporal x axis written in q's notation,
  colours from the editor's theme - from the same rows: the first or the
  last `q-lint.notebook.rowLimit`.
  `/ @title <text>` puts a title above it and `/ @height <px>` makes it
  that many pixels tall (100 to 2000; 300 otherwise).

Two more directives say where a cell runs and what it is for:
- `/ @process <label>`: the cell runs on that process - a saved one, or a
  discovered one as `server/label` - connecting to it first as **Connect**
  does, with its password from VS Code's secret storage or asked for. The
  connection stays there, so the cells after it run there too, as they do
  after a file bound to a process switches it. Connecting to a process
  tagged `prod`, `prd` or `production` asks first; one a query is still
  running on is not left. A label that names no process fails the cell with
  the labels there are.
- `/ @parameters`: the cell holds the notebook's parameters, one
  `name:value` a line (papermill's convention). It runs as any cell does;
  **Run Notebook with Parameters** puts the values it is given in a cell
  right after it.

**Set Notebook Row Limit**, on the notebook's toolbar, picks the row limit
- 10, 100, 1,000, 10,000, 100,000 or all - and whether it takes the first
rows or the last, and sets the two settings. The process cuts the table, so
only the rows shown are sent. The limit is a setting, not a property of the
notebook: a `.qnb` file carries no row limit of its own, so it shows the
same for everyone who opens it with the same settings, and a workspace's
settings can set one for its notebooks.

They are q comments, so a cell runs the same as a query or in a script. A
directive q-lint does not know, a chart of no known kind, or a title or
height on a cell with no `/ @chart`, fails the cell with the directives it
does know. A qDoc line (`/ @param`, `/ @return`, `/ @eg` and the rest) is
documentation, not a directive: it ends the directives, so a cell that
opens with a documented function runs. An error shows q's message and, on kdb+
3.5 and later, its backtrace.

## Restart and run all

**Restart Notebook Process and Run All**, on the notebook's toolbar, is
Jupyter's Restart & Run All. The process is the one the notebook's cells
last ran on (the active connection before any has run). When q-lint
started it - **Start Process**, from its launch definition - it asks, then
stops it, starts it again from the same definition, waits until it
listens, connects to it, and runs every q cell in order. When q-lint did
not start it, it is never restarted: q-lint says so and asks you to
restart it yourself, or offers to run every cell on it as it is. Either
way the run is a fresh one: cells are numbered from 1, the run stops at the
first cell that fails, and the cells after it lose their old outputs, so
nothing stale passes for this run's. The cells run as any cell does, so the
read-only guard asks before one that would change a guarded process, and
`/ @process` cells switch the connection. It refuses while a query is still
running. `q-lint.notebook.restartRunAll.enable` turns it off.

## Live values in Markdown

`{{q: expr}}` in a Markdown cell shows the value of `expr` on the process:
``Total {{q: sum t`px}} over {{q: count t}} trades``. The values are read
when the code cell above the Markdown runs - for Markdown above every code
cell, when the first one runs - each on its own, so one that fails shows
its error and the rest still show. A string or a symbol shows as its
characters, anything else as `-3!` writes it, cut to 200 characters. They
run only when you run a cell, never on their own; nothing is defined on the
process but what an expression defines. The cell's source is not changed:
the values are kept in its metadata, saved with the notebook, and shown
escaped in place of their expressions. One not read yet shows as written,
and in a code span or a code block `{{q: ...}}` is text.
`q-lint.notebook.liveValues.enable` turns them off.

## Notebook Variables

The **Notebook Variables** view, in the q-lint sidebar while a q notebook
is the active editor, lists the globals in the root namespace of the
process the notebook's cells last ran on: each one's name, its type, its
count (a table's rows) and its size, the bytes `-22!` says it takes
serialized (none for a function or a partitioned table, which would read
every partition). It is read with one lambda that defines nothing, after a
cell runs and on **Refresh**, only while the view is open, and never in
front of a query. It lists what the cells defined and anything else defined
there; up to 1,000 names.

## Running a notebook with parameters

**Run Notebook with Parameters**, on the notebook's toolbar and a `.qnb`
file's context menu, runs the whole notebook without its editor: it asks
for each parameter of the `/ @parameters` cell, offering the notebook's
value, and writes the run - every cell's output, Markdown's live values -
to a new file: a `.qnb`, or an HTML page or a Jupyter notebook by the
name's extension. The given values go in a cell right after the parameters
cell, marked so a later run replaces it. Cells are numbered from 1; the run
stops at the first cell that fails and clears what the cells after it
showed, so nothing stale passes for this run's. Cells run on the active
connection, and `/ @process` cells as they do in the notebook.

The same run works from a shell, with Node.js, as the script the extension
ships in `out/qnbrun.js` (in an installed extension,
`~/.vscode/extensions/wojdalski.q-lint-<version>/out/qnbrun.js`):

```sh
node out/qnbrun.js report.qnb --process localhost:5001 \
  -p date 2024.01.02 -p syms '`EURUSD`GBPUSD' -o report-0102.html
```

A value is q text, so a string is `-p name '"text"'`. `--process` is
`host:port`, or a label in `--processes FILE`, a list as **Export
Processes** writes it, which also names the processes `/ @process` cells ask
for. A password is never an argument: it is read from `QLINT_Q_PASSWORD`
for `--process` only, or `QLINT_Q_PASSWORD_<LABEL>` for a listed process (its label in capitals,
anything but a letter or digit as `_`; two processes with users whose labels give one name, such as `rdb-1` and `rdb_1`, are refused), with `--user` for `host:port`. `--direct` sends a `host:port` only plain
strings, for a process that refuses q-lint's lambda; a listed process keeps
its own `evaluation`. A
listed process tagged `prod`, `prd` or `production` is refused unless
`--allow-production` is given. `--row-limit`, `--rows-from` and
`--console-size` stand in for the settings. It exits 0 when every cell ran,
1 when one failed (the file is written, run up to it), and 2 for a usage
error or a file it cannot read or write; `--help` says the rest. The script
does not read VS Code's settings.

## Export and import

**Export Notebook as HTML** writes one self-contained page: no script, its
style inline, a policy that fetches nothing, light and dark from the
system. Code, outputs and Markdown are escaped; Markdown is rendered
(headings, paragraphs, lists, quotes, code, emphasis, and links to http,
https and mailto only) with its live values. An output's `text/plain` view
is shown, never its `text/html`, which a notebook from elsewhere could fill
with script; a chart shows as its table; an image is kept.

**Export Notebook as Jupyter Notebook** writes nbformat 4.4, with q's
kernel spec: a q cell is a code cell, a cell in another language says so as
VS Code's Jupyter support does (`metadata.vscode.languageId`), outputs keep
their types, an error is Jupyter's error output.

**Import Jupyter Notebook as q Notebook**, on a `.ipynb` file's context
menu, writes it as a `.qnb` and opens it. A code cell is q when the cell or
the notebook says q - or says nothing - and keeps its language otherwise,
so a Python notebook's cells stay Python; a `%%q` cell (PyKX's magic) is q,
without the magic line. Markdown, outputs and run numbers are kept; a raw
cell is a code cell in `raw`.

**Export Notebook as q Script**, on the notebook's toolbar and a `.qnb`
file's context menu, writes the code cells as a `.q` script q can load,
each markdown cell as a `/` ... `\` block comment. A cell's code runs from
the script as it ran in the cell: an indented first line is unindented, a
block comment a cell leaves open is closed, and a lone `\`, which ends a
cell, comments out the rest of it instead of ending the script.

The file is JSON, format 1:

```json
{
 "qnb": 1,
 "cells": [
  {"kind": "markdown", "source": ["# Prices"]},
  {"kind": "code", "source": ["/ @grid", "select from t"],
   "execution": {"order": 1, "success": true, "start": 1700000000000, "end": 1700000000012},
   "outputs": [{"items": [{"mime": "text/html", "text": "<table>...</table>"},
                          {"mime": "text/plain", "text": "..."}]}]}
 ]
}
```

A chart's output is two items: an `application/vnd.q-lint.chart+json`
item, which q-lint's notebook renderer draws, and the table as `text/plain`,
which an editor without the renderer, or another tool reading the file,
shows instead. The JSON holds the chart's `kind`, its `title` and `height`
when given, a `note` when the table was cut, and the `grid` the result
panel gets: each column's `name`, `type` and whether it is a `key`,
`numeric` or `temporal`, its `cells` as q writes them, a numeric or temporal
column's `values` as numbers (a temporal in its own unit since
2000.01.01), and the table's `total` rows. The renderer loads Chart.js from
the extension's files, not the network, and redraws in the new colours when
the theme changes.

`qnb` is the format version; a newer one than this extension reads is
refused with that said. `source` is the cell's lines. A code cell is q
unless it has a `language`. Outputs are saved, so a notebook reopens with
its results: an item is `text` when it is UTF-8 and `base64` otherwise.
`execution` holds the run's number, outcome and start and end, in
milliseconds since the epoch. Fields with nothing in them are left out, a
field q-lint does not know - on the file, a cell, an output, an item or a run - is kept and saved
back, and saving a notebook that was opened unchanged writes the same file. A file
that is not a notebook does not open: the editor says what is wrong with
it, and the file is left as it was. An empty file is a new notebook.

## Notebooks in git

**Compare Notebook Cells...**, on the notebook's toolbar, a `.qnb` file's
context menu and a changed `.qnb` in Source Control, opens a diff of the
notebook's cells against the last commit (`HEAD`) or another notebook you
pick. Each side shows only the cells - a `%% markdown`, `%% code` or
`%% code <language>` line, then the source - so a run that changed every
output and run number shows no change, and an edited cell is the lines
that changed in it. An open notebook is compared as it is, unsaved edits
and all. A message says how many cells changed, were added, were removed
and stayed the same; cells are matched as a diff matches lines, so a cell
added at the top is one added cell. Nothing is sent to any process.
`q-lint.notebook.diff.enable` turns it off.

`git diff` and `git log -p` can show the same text, with the script the
extension ships in `out/qnbgit.js` as git's `textconv` for `*.qnb`:

```sh
git config diff.qnb.textconv "node ~/.vscode/extensions/wojdalski.q-lint-<version>/out/qnbgit.js --text"
echo '*.qnb diff=qnb' >> .gitattributes
```

The script needs only Node.js; a file that is not a notebook is shown as it
is.

Outputs need not be committed, as nbstripout arranges for Jupyter:

- **Clear Notebook Outputs in File**, on a `.qnb` file's context menu (several
  can be picked), asks, then removes each cell's outputs, run number and
  times and the live values of Markdown cells from the file, keeping the
  cells and everything else. A notebook open with unsaved edits is left
  alone. VS Code's own **Clear All Outputs** clears an open notebook.
- **Set Up Git to Strip Notebook Outputs...**, on the notebook's toolbar,
  installs `qnbgit.js --strip` as a git clean filter for `*.qnb` in the
  repository of the active notebook, or of the first workspace folder. It
  asks whether the `*.qnb filter=qnb-strip` line goes in this clone's
  `.git/info/attributes` or in `.gitattributes`, committed for everyone
  (each clone sets the filter up for itself; one that has not commits
  notebooks as they are), then shows what it will write - a copy of the
  script in `.git/q-lint/`, `git config --local filter.qnb-strip.clean`,
  and the attributes line, appended - and writes it only on **Write**. A
  `filter.qnb-strip.clean` set to anything else is never changed, a copy of
  the script from another version is replaced only on that **Write**, and
  no hook is written. From then on git commits notebooks without their
  outputs, the files keep them, and an output-only change does not show as
  a change. The filter needs `node` on `PATH`; without it git commits
  notebooks as they are. To undo it, remove the attributes line and run
  `git config --unset filter.qnb-strip.clean`.

`q-lint.notebook.stripOutputs.enable` turns both commands off; a filter set
up before keeps working, since git runs it, not VS Code.
