# Agents, the local q, requirements, troubleshooting and development: reference

The short version is [extension.md](../extension.md).

**Agents.** The **Run q Query** language-model tool (`q-lint_runQuery`,
`#qQuery` in a chat prompt) lets Copilot and other agents run a q query and
get the result as JSON. It takes `{"query", "process"?}`: without `process`
it runs on the active connection, and with none answers that nothing is
connected; with a process's label it connects to that process first, which
becomes the active connection, and an unknown label answers with the labels
there are. Before each call VS Code asks you to confirm, naming the process
and showing the query; for a process tagged `prod`, `prd` or `production`
it warns that the query runs on production. The query runs as **Query
Current Block** would, with the same lambda as grid mode, so nothing is
defined on the process but what the query defines. The agent gets:
- a table, keyed table, dictionary or list: `{columns, types, rowCount,
  data}`, `data` being the first 200 rows as arrays of values, with
  `truncated: true` when there were more and `keyColumns` for a keyed
  table; a table of more than 100 columns gives its first 100, with
  `columnCount` and `truncated: true`. Booleans and numbers are JSON values and nulls `null`; a
  temporal, a symbol, a guid or a nested value is q's text, and so are a
  long above 2^53 and an infinity, so a timestamp keeps its nanoseconds;
- any other value: `{output}`, the process's text of it at
  `q-lint.output.consoleSize`;
- a failure: `{error, trace?}`, the backtrace cut at 40 lines.

A query running longer than `q-lint.agent.queryTimeout` seconds, or one the
agent cancels, is aborted as **Abort Current Query** aborts one, and the
agent is told so. Each agent query goes into **Query History**, marked
`agent`. The tool needs VS Code 1.95 or later; before it, only the command
is there.

Two more tools read and lint without running anything. **List q Tables**
(`q-lint_listTables`, `#qTables`) answers the connected process's tables -
each by the name a query uses, with its kind, rows and first 50 columns -
or, given `{"table"}`, that table's schema from `meta`: each column's type,
attribute and foreign key, its keys and rows. Given `{"table"}` while a
process is connected, it asks you to confirm the read first (**Read a
table's schema on** the process); declined, nothing is read, and if the
connection changed after you were asked, it reads nothing and tells the
agent to ask again. It reads as the Process Explorer reads, with the same
lambdas and limits, and only the connected process: to read another, an agent connects with Run q Query's `process`.
**Lint q Code** (`q-lint_lint`, `#qLint`) runs the qlinter the language
server runs, with the server's profile, configuration file and
`q-lint.serverArgs` (and `style` where nothing names a profile, as for the
server), on the code it is given, as the file `{"file"}` names (for its
configuration) or `snippet.q`, and answers its findings. Each has its own
setting, `q-lint.agent.schemaTool.enable` and `q-lint.agent.lintTool.enable`,
as Run q Query has `q-lint.agent.queryTool.enable`; turned off, the tool is
unregistered.

**@q in the chat.** `@q <code>`, or `@q` with q code selected in an editor,
explains the code, right to left. The model is the one picked in the chat,
through VS Code's language-model API: q-lint holds no key and calls no
service of its own. With the question go the language server's hovers on
the selection's names and its findings there, and what the connected
process holds for each name the code uses (a function's source, a table's
columns, a variable's type and first items), read without running the
code. `@q /error` explains the last failed query in Query History, with its
code, or the error typed after it. The model may call q-lint's tools: Run q
Query asks you first, as it always does. `q-lint.chat.participant.enable`
off removes `@q`.

**Draft qSQL from a Description**, in the palette or a q editor's context
menu, asks a language model for a query that does what you describe, given
the connected process's tables and columns, and opens the draft in a new q
editor. Nothing runs: the notification offers **Run**, which runs the
draft as it then stands, edited or not, as a query from an editor runs,
and **Insert at Cursor**, which puts it in the editor you started from,
shown again when its tab was switched away from or closed since.
Close the notification, and nothing happens. `q-lint.chat.englishToQsql.enable` off hides
the command. Both need a language model in VS Code, such as GitHub
Copilot's; without one they say so.

## The local q

**q interpreter.** **Select q Interpreter**, or the status bar item beside
a q editor, lists the q binaries on this machine: KDB-X's `~/.kx/bin/q`,
`$QHOME/<platform>/q` (`~/q` when `QHOME` is unset), each `q` on `PATH`,
and a PeachQ-style `q` (or `peachq`) at a workspace folder's root or in its
`bin/`. One file reached twice - `~/.kx/bin` on `PATH`, a link - is listed
once. Opening the picker starts each once with `-q`, to print its version
and exit, so each shows as `q 4.1 2024.10.16`; one that does not answer
says so. **Enter a q binary's path...** takes any other. The one picked
becomes the workspace's `q-lint.terminal.qBinary`: what the q terminals,
**Start Process** and the q tasks start. A binary inside a kdb+ install
(`<home>/m64/q` beside `<home>/q.k`) is started with `QHOME=<home>`, and one
inside a KDB-X install (`<home>/bin/q` with `<home>/q/` and a licence) with
`QHOME=<home>/q` and `QLIC=<home>`, so a `QHOME` your shell sets for another
q does not reach it; `q-lint.terminal.envPath` and the `.env` file still
win. The item shows the version once the picker has asked for it, and the
binary's name before.

**Licence expiry.** When the picker or **Check q Licence Expiry** starts a
q, it also prints the expiry date of its licence: the second item of
`.z.l`, as [code.kx.com documents it](https://code.kx.com/q/ref/dotz/#zl).
The licence files themselves (`kc.lic`, `k4.lic`) are not in a published
format, so they are only located - in `QLIC`, `QHOME`, the KDB-X install or
`~/q` - to notice one replaced, and never read. The date is kept on this
machine with the binary's path and version, and nothing else: no banner
text, no licensee, and it is sent nowhere. From then on, at start and when
the binary changes, a licence within `q-lint.licence.warningDays` of its
date is warned of once a day, without starting q. A q whose `.z.l` is empty
(PeachQ, a 32-bit kdb+) reports no date, and nothing is guessed; a licence
file changed since the date was learnt is not warned of until it is checked
again.

**`.env` files.** The variables of the workspace folder's `.env`
(`q-lint.env.file`) go to every q the extension starts here: the q
terminals and **Start q REPL**, **Start Process**, and the q tasks. The
file is read as `q-lint.terminal.envPath` reads its file - `NAME=value`
lines, `#` comments, quotes dropped, nothing expanded - each time one of
them starts. Its values may be secrets, so they go in the environment and
never on a command line, and no message or log ever shows one: a line that
is not `NAME=value` is named by its number, and the variables by their
names. In a terminal, q is started by your shell, after its startup files
run. `QHOME`, `QLIC` and `QINIT` from the `.env` file still win over theirs:
the command line sets each from a copy of its own in the environment
(`QHOME="$QLINT_DOTENV_QHOME" q ...`), so the value itself is not shown.
Any other variable your shell's startup files export wins over the `.env`
file's; put that one in `q-lint.terminal.envPath` instead, whose variables
go on the command line and win over both.
A launched process gets the `.env` file's variables under its definition's
own `env`. A missing file is no file.

**q tasks.** **Terminal > Run Task > q** offers **run current file** and,
for each test runner script in the workspace (`run_tests.q`, `runtests.q`,
`run_all_tests.q`, `run_test.q`, `test_runner.q`, `testrunner.q`), a
**test** task in the Test group. A `tasks.json` task can name any script:

```json
{ "type": "q", "script": "tests/run.q", "args": ["-quiet"], "label": "q tests" }
```

Each runs `q-lint.terminal.qBinary` on the script in the workspace folder,
with the variables above and nothing on its input, so q exits when the
script ends: 0 when it loaded, 1 at its first error. The `$q` problem
matcher puts that error in Problems at its file and line - the innermost
frame, so the loaded file of a `\l` - as KDB-X prints it
(`'2026.11.21T19:31:44.874 type` then ``[2]  /w/e.q:3: c:a+`x``) and as
PeachQ does (`'type`). An error inside a q keyword, a `.Q` function or
evaluated text (`til "a"`, ``value "1+`a"``) has frames of q's own first,
which name no file (`[3]  (.q.til)`): a `q` task writes the error line
again above the first frame that does, so it is in Problems at the
script's line. Add `"problemMatcher": "$q"` to a task of your own that runs
q to use it there; q's output is not rewritten for such a task, and that
kind of error is not matched in it.

**Dev container.** **Add q Dev Container Configuration** shows a
`.devcontainer/devcontainer.json` and `.devcontainer/install-kdbx.sh` for
Dev Containers and Codespaces in a preview, and writes them into the
workspace folder only when you choose **Write**. A file already there is
left as it is, and named in the preview; nothing is ever written over. The
container is Ubuntu with this extension in it and `q-lint.terminal.qBinary`
set to `~/.kx/bin/q`. KDB-X is installed after it is created by KX's own
installer, as [KX's install page](https://code.kx.com/get_started/kdb-x-install.html)
gives it, from two secrets the template names but never holds:
`KX_DOWNLOAD_TOKEN` (the bearer token of the Developer Center's install
command) and `KDB_LICENSE_B64` (its `--b64lic` value; `KDB_LICENSE_K4B64`
for a commercial `k4.lic`). In Codespaces they are Codespaces secrets; in a
local container, run `bash .devcontainer/install-kdbx.sh` in its terminal
and it asks for them without echoing them. Without them the container still
starts, and the script says what to set.

## Requirements

None on macOS (Apple Silicon and Intel), Linux x64 or Windows x64: the
matching `qlinter` binary is bundled. Elsewhere, take one from
[releases](https://github.com/kwojdalski/q-lint/releases) and put it on
`PATH` or in `q-lint.serverPath`.

## Troubleshooting

Open **Output → q-lint**: the first line names the server version and binary,
and the server's errors land there. After replacing the binary, run
**q-lint: Restart Server**. On macOS, apps started from the Dock do not see
your shell's `PATH`, so give `q-lint.serverPath` an absolute path.

**q-lint: List Affected Tests** runs `git` - VS Code's `git.path` when you
set one, else the one on `PATH` - in each workspace folder, so it needs the
folder to be in a repository with at least one commit, and a trusted
workspace. A git that has not answered in 30 seconds is stopped. What
changed inside a submodule is not listed: git names the submodule, not the
files in it. With `q-lint.workspaceIndex.enable` off, the dependencies and the
tests are only those among the files you have open.

`qlinter --rules` lists every rule; `qlinter --explain <CODE>` explains one.

## Development

`server/` is not committed, so a package never carries a server older than
the tree under the same version (#558). Packaging puts one there:
`python3 scripts/dist.py build` builds the release binary and copies it in
before `vsce package`, and the release workflow unpacks each platform's.
By hand: `cargo build --release && mkdir -p editors/vscode/server && install
-m 755 target/release/qlinter editors/vscode/server/qlinter`. Without one, the
extension falls back to `qlinter` on `PATH`. The q grammar is generated:
`python3 scripts/q_grammar.py > editors/vscode/syntaxes/q.tmLanguage.json`.
The `k`, `quke` (qcumber) and `q-console` (the query output) grammars beside
it are written by hand; `test/languages.test.js` pins what they colour.
