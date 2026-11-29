# The read-only guard, read-only evaluation and Restricted Mode: reference

The short version is [safety.md](../safety.md).

**Read-only guard.** Code sent to a process tagged `prod`, `prd` or
`production` (`q-lint.processes.readOnlyGuard.tags`, ignoring case) is read
first, and when it would change the process, a modal asks before anything
is sent; Escape sends nothing. A change is: assigning a global (`a:1`,
`a+:1`, `t[0]:5`, `a::b`, `(a;b):1 2` - and, inside a lambda, `a::`, a dotted
`.ns.v:`, or `a+:1` or `a[0]:1` to a name that is not its parameter or local, as q makes those global; a column named in `select a:x from t` or
`([] a:1 2)` is not one, but one in a column's expression, `([] c:(g:5)+1)`, is), `update` or `delete` from a table named by a
symbol (`` from `t `` or `` from (`t) ``), `xasc`, `xdesc` or `xkey` on a table named by a
symbol (`` `a xasc `t ``), extending an enumeration with `?` (`` `sym?`x ``), a string sent to handle 0 (`0"a:1"`), `set`, `upsert`, `insert`, `hdel`, `exit`, `hclose`,
`system`, `setenv`, `save`, `rsave`, `dsave`, `load`, `rload`, `.Q.dpft`, `.Q.dpfts`,
`.Q.dpt`, `.Q.dpts`, `.Q.hdpf`, `.Q.en`, `.Q.ens`, `.Q.enx`, `.Q.enxs`, `.Q.chk`, `.Q.dsftg`,
`.Q.view`, `.Q.l`, `.Q.lo`, `.Q.li`, `.Q.bv`, `.Q.Xf`, `.Q.opt` (each also by its `.q.` name,
`.q.set`, its symbol, `` `.q.set . (`a;1) ``, and indexed, `` .q[`set] ``; `system` of a string literal is read as that command, so
`system "c"` only reads), `hopen` of a file handle (`` hopen `:f ``, `` hopen hsym `f ``, `hopen ":f"`, which creates the
file to write through; opening a connection, `` hopen `:host:5000 ``, is
not a change, and what is sent over it is not read), `0:` or `1:` to a file
handle (`` `:f ``, or one made with `hsym` or `` `$":f" ``, also applied:
`` 0:[`:f;x] ``, `` .[0:;(`:f;x)] ``), `2:`, replaying a log with `-11!` (not `-11!(-1;..)` or `(-2;..)`,
which only count and check it), compressing a file with `-19!` (also spaced, `-19 !x`, or
in parentheses, `(-19)!x`), an amend in place (`` @[`t;i;:;v] ``, `` .[(`t);i;f;v] ``, `` @[`t;`c;`p#] ``,
`` @[`t;`a;neg] ``, `` @[;`a;:;1] `. ``, `` .[@;(`.;`a;:;1)] ``) or
a functional update or delete in place (`` ![`t;c;b;a] ``, `` .[!;(`t;c;b;a)] ``),
`value`, `get`, `eval` or `-6!` of a string, of `parse` or `-5!`, of an assignment tree
(`` eval(:;`t;()) ``, `` eval(+:;`a;1) ``), of a functional update or delete on a table by name
(`` eval(!;enlist`t;..) ``, `` value(!;`t;..) ``) or of a list headed by a writer's symbol
(`` value(`.q.set;`a;1) ``), however it is applied (`value@"a:1"`,
`(value)"a:1"`, through a trap: `@[value;"a:1";h]`), and a system command other than one that
reads a setting (`\c`, `\d`, `\P`, `\_`, `\r`, `\E` alone, `\w 0`, `\w 1`) - `\t` and `\ts` are read for their
expression, except `\t 500`, which sets the timer. It holds for every
path that sends code: a query (line, selection, block, file, a Run lens, a
rerun, Preview, a saved query, a watched one, asked once when it starts),
**Query a Tag** and **Compare Query** (asked once, for every guarded
process they reach), a notebook cell and **Run Notebook with Parameters**,
**Redefine on Process** and hot reload on save (whose confirmation says so,
since they always assign; hot reload asks at every save, with no
**Reload on Every Save**) and a connect script, asked at each connect, and skipped, with the
connection kept, when declined; also a result-grid drill-down query, a
Data Wrangler step, a cell edit, a data file opened in the grid and a CSV
load statement, a run from the Testing view (each test's definition), and a query to a TorQ
gateway, read as written - and a `.gw.syncexec` or `.gw.asyncexec` call,
such as one rerun from the history, is read inside its strings, in brackets
or applied (`` .gw.syncexec . ("a:1";`rdb) ``). A guarded
process holds no result for paging, since holding assigns `.qlint.held`;
**Profile Functions on Process** asks first whatever the query, as it
replaces the namespace's functions for the run; **Time Lines on Process**
reads its statements as a query's; and streaming its table asks first, since `.u.sub` adds a subscriber. An agent's query cannot be asked about, so
one that would change such a process is refused with why, and never offered
to you. q-lint's own reads - the Process Explorer, Monitor, HDB browser,
table templates' and the schema diagram's `meta`, hovers and the
heartbeat - define nothing and are not asked about. The
guard reads the code's text: a function defined earlier that writes, or a
string built at run time and evaluated, is not seen, so it guards against a
slip, not a person - a process that must not change needs its own `.z.pg`.
`q-lint.processes.readOnlyGuard.enable` off sends code unasked, as before.

**Read-only evaluation.** So that a write the guard misses is not made,
code it reads as read-only goes to a guarded process to be evaluated under
`reval`, q's read-only evaluation (`q-lint.processes.readOnlyGuard.enforce`,
on by default): the process refuses anything that would assign a global
(`'noupdate`), write, delete or open a file (`'access`), run a system command
that sets something or runs a shell (`'sys`) or send to itself
(`'restricted`), and the query ends with that error, the process unchanged.
Reads run as before - `select`, `exec`, `update` and joins on a value,
functional forms, `\d` in one statement holding for the next - but some reads
change something on the way, and q refuses them too: a function that caches
into a global or counts its calls, the first `.Q.ind` on a partitioned table
(which sets `.Q.PN`), `system "pwd"`, `\cd`, a message to the process itself. Such
a refusal is asked about - "Refused by the read-only evaluation of rdb:
'noupdate: `. `c. Run it anyway?" - and sent again as it is only when you
confirm; an agent's query, or a scheduled or dashboard refresh, gets the
refusal as its error. Code the guard asked about and you confirmed is sent
as it is. It covers a query (console, grid, chart, unlimited), a notebook
cell and its live values, Query a Tag, Compare Query and the paths through
`Live.runOnActive`; not a TorQ gateway, whose `.gw.syncexec` changes the
gateway itself, direct evaluation, which sends nothing of ours, or a process
without `reval` (said once), where the guard alone holds. `reval` does not
stop a breakpoint (`.Q.bs`, `-104!`) patching a function in place - q refuses
the update of `.Q.BP` after the code is patched - so the guard asks about those.

## Restricted Mode

The linter reads q and never runs it, so linting, Quick Fixes, navigation
and colouring work in a folder VS Code has not been told to trust. What
could run a program the folder chooses is held back there:

- These settings are read from your user settings only, never the
  folder's: `q-lint.serverPath`, `q-lint.serverArgs`, `q-lint.profile` and
  `q-lint.configFile` (the server's command line), `q-lint.terminal.qBinary`
  and `q-lint.terminal.envPath`, `q-lint.env.enable` and `q-lint.env.file`,
  `q-lint.processes.launcher.enable` and
  `q-lint.connection.credentialCommand.enable`; and the read-only guard's
  `q-lint.processes.readOnlyGuard.enable` and
  `q-lint.processes.readOnlyGuard.tags`, so the folder cannot turn the
  guard off for a process it names; and
  `q-lint.testing.runAffectedOnSave.enable`, so it cannot send its tests to
  a process at every save - which, on in your settings, sends nothing in a
  folder that is not trusted either.
- The folder's `.env` is not given to any q the extension starts, and
  **Select q Interpreter** does not offer, or run to read its version, a q
  binary inside the folder.
- Git, which reads the repository's own configuration and can run what it
  names there, is not run: formatting changed lines on save, the problems
  dashboard's trend, **Lint Earlier Commits**, comparing a notebook with
  git and setting up its filter, and listing affected tests all say so
  instead.
- A shared `.qlint/processes.json` loses its connect scripts, SSH jump hosts,
  launch definitions and credential commands.

Queries still go to the processes you saved, as they would anywhere.
