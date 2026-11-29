# Command line

```text
qlinter [OPTIONS] [PATHS]...
qlinter analyze graph [OPTIONS] [PATHS]...
```

A directory is walked for `.q` files. `qlinter --help` has the exact text
of every option; this page groups them and says what `--help` has no room
for.

## Options

What runs:

- `--profile` `general|style|styleq|uqf` picks the rule set
  ([rules](rules.md#profiles)). `--select` replaces it with codes or
  prefixes, `--extend-select` adds to it, `--ignore` drops from it; each
  is comma-separated or repeated, and applied after the configuration.
- `--target-version` `3.6|4.0|4.1|kdbx` turns on the version check
  ([below](#the-q-version-check)).
- `--backend` `builtin|qls|all` chooses the rule engine. `qls` is KX's
  language server, installed separately and found by `--qls-executable`;
  `--qls-timeout` bounds a batch in seconds. `builtin`, the default, needs
  no other program.

Which files and which configuration:

- `--exclude` adds a glob to the configuration's `exclude`. A file named on
  the command line is linted anyway unless `--force-exclude` is given, as in
  Ruff; pre-commit hooks pass it.
- `--config` uses one file for everything; `--isolated` ignores every
  configuration file. `--show-settings` prints which file governs each path,
  the `target-version` in force and the rules that report there (as JSON
  with `--format json`, [output.md](output.md#--show-settings)).
- `-` reads standard input. `--stdin-filename` gives it a path, for
  configuration and messages, and implies reading standard input.

Output:

- `--format` `text|json|sarif|github` ([below](#output)).
- `--statistics` prints a count per rule instead of the findings.
- `--output-file` writes the report to a file instead of standard output.
- `--color` `auto|always|never`; `auto` colours a terminal unless `NO_COLOR`
  is set.

Changing files:

- `--diff` prints the fixes as a unified diff; `--fix` applies them and
  reports what is left. `--unsafe-fixes` adds the fixes otherwise only
  offered in an editor ([below](#fixes)).
- `--add-noqa` appends `/ noqa: CODE` to the line of every finding.

Baselines:

- `--write-baseline` writes every finding to a file and reports none;
  `--baseline` then reports only findings not in it ([below](#baselines)).

Other:

- `--rules` lists the rules, `--explain` describes one.
- `--lsp` runs the language server on stdin and stdout
  ([lsp.md](lsp.md)). Flags that only shape a command-line run are refused
  beside it. `--stdio` is accepted and ignored, for clients that append it.
- `--version` (`-v`) and `--help` (`-h`).

Details `--help` has no room for. Text output is coloured on a terminal and
plain in a pipe, a file, or wherever `NO_COLOR` is set to a nonempty value;
`--color always|never` overrides the guess, and JSON never carries colour.
`--stdin-filename` alone reads standard input too, as in Ruff; either form
refuses other paths beside it, and a name that is not a `.q` file is refused
as that file named outright is. `--qls-timeout` bounds a batch, plus at most
one second for cleanup, and qls may itself need Python; the builtin backend
does not.

The exit code is 0 when nothing at `error` or `warning` severity is
reported, 1 when something is, and 2 when an input, the configuration or
qls failed. A file that cannot be read is reported and the rest are still
linted.

## Output

A finding prints as `path:line:column`. Columns are 1-based and count
UTF-16 code units, as the LSP and VS Code do, so after an emoji the column
is one more than a count of characters.

`--format json` prints the findings as a list of objects, each field of
which [output.md](output.md) describes.

`--format sarif` prints SARIF 2.1.0, which GitHub code scanning and other
SARIF readers take: one result per finding, its region, and the rules the
results name, each with its summary and a link to its row in
[rules.md](rules.md). A result's fingerprint
(`partialFingerprints."qlinterBaseline/v1"`) is the baseline's key for it -
its file, code and line text - so a finding keeps its identity when lines are
added above it and gets a new one when its own line is edited. Paths are
relative to the directory qlinter runs in, against the base `%SRCROOT%`
that the run's `originalUriBaseIds` says is that directory; run it from the
repository root. A file outside it is named by its absolute `file:` URI.

`--format github` prints one GitHub Actions workflow command per finding -
`::error`, `::warning` or `::notice` with its file, line, columns and the
rule's code as the title - which a workflow run shows as annotations on the
lines they name. `%`, CR and LF are escaped in the message, and `:` and `,` as
well in the properties.

```text
::error file=demo.q,line=1,col=12,endColumn=14,title=QE004::q has no `==`; the spelling here is `=`
```

`--statistics` prints, instead of the findings, how many each rule has - its
count, code and summary, the most frequent first - and under `--format json`
the same as a list of `{"code", "count", "summary"}`. The exit code is the
one the findings would give.

`--output-file PATH` writes the report - in any format - to that file,
replacing it, instead of standard output, which stays empty; the exit code is
the one the run would give without it, and messages still go to standard
error. Text written to a file is never coloured. A file the run reads is
never the one it writes: one reached through a symlink or a hard link, or by
another case of its name on a disk that ignores case, and the file
`--stdin-filename` names, are refused with exit 2 and left as they were, and
so are the configuration the run reads, a file that one extends and the
baseline in force. So is a name that ends `.q`, `.k` or `.qnb`, read or not:
`--output-file a.q b.q` is a path to lint taken for the flag's value far more
often than a report meant for `a.q`.

## Fixes

To preview mechanical edits, run `qlinter --diff path/to/file.q` - a unified
diff with paths relative to the current directory, which `patch -p1` takes as
it is, and `git apply` too for files under the current directory: a file
outside it is named through `..`, and git applies no patch to a path outside
the directory it runs in, so run it from one that holds the files. To write
the edits, run `qlinter --fix path/to/file.q`.
`--fix` re-lints the changed files and reports any remaining findings, and
says on standard error how many of them have a fix that only
`--unsafe-fixes` applies. `--fix` takes file paths, not standard input; use
`--diff` to preview that, and both use the builtin backend (or `--backend all`).

Batch fixing handles `==`, `!=`, `+=`, `-=`,
`*=` (QE004), a leading UTF-8 BOM (QE005), an invalid string escape (`"C:\data"` →
`"C:\\data"`, QE002), `true`/`false`/`None`/`return x` → `1b`/`0b`/`(::)`/`:x` (QF015),
a table literal of scalars, each column enlisted (QT005), a symbol used as a `like`
pattern (`` `a* `` → `"a*"`, QB007), `f . ()` → `f[]` for a lambda that takes no argument (QA004), `til 5.0` → `til 5` (QT008,
and `2.0 rotate` QT014, `3.0 mavg` QT017), a number signalled → a string (QT025),
`where a:1` → `where a=1` (QT028), what q 5 refuses and q 4 read another way →
the q 5 spelling of that reading (`-x` → `neg x` QE008, `+/x` → `(+/)x` QE009,
`cor each x` → `(cor) each x` QE011), a no-break space, dash or curly quote pasted
from a document → its ASCII (QE012),
redundant parentheses around one token (QS004, styleq), and - under `--profile uqf` -
parentheses showing the order q already evaluates `a*b+c` in (QP005, and
QP007 for `a+b*c` where that is selected) or removing them where QP008 is
selected, and the
brackets QP006 asks for, rewriting `f x` as `f[x]` with whatever the
application swallowed. Each was checked in q 5 to leave the program alone, or
to replace code that could only fail.

Some rewrites change behaviour or guess at intent, so they remain editor Quick
Fixes that you choose individually: `&&` → `&`, `||` → `|` (QE004), `reverse asc` →
`desc` (QR001: they differ on a dictionary's tied keys, and `asc` for `reverse desc`
marks its result as sorted, `` `s# ``, where `reverse desc` leaves it plain), `distinct asc distinct` →
`asc distinct` (QR003: the attribute differs on a table), a symbol given to
`ss`/`ssr` → a string (QT007), dropping a lambda's trailing `;` so it returns its last
value (QB012), `a -1` → `a - 1` (QB010), a string compared with `=` in a filter → `like`
(QB015: on a char column as long as the string, `=` is valid q), `=` against a
vector in a filter → `in` (QB008), `f(a;b)` →
`f[a;b]` (QA008), `` `int$"12" `` → `"I"$"12"` (QT004), `` `symbol$"abc" `` → `` `$"abc" `` (QT032),
removing a statement that never runs (QB020),
removing an unused local's name while keeping its expression (QF017),
`{x} each y` → `y` (QR002) and `{x+1} each a` → `a+1` (QR004) (they differ on an empty typed list, and
`{x} each` drops a `` `s# `` or `` `g# `` attribute), `abs each x` → `abs x` (QV002: they
differ on the empty list), `r:r,x` → `r,:x` in a loop (QV003: q refuses it with 'type
where the items joined do not fit `r`), parentheses
round each comparison an `and`/`or` swallows in a where phrase (QB006), `~` → `=` in
a filter (QB005), `x` → the one declared parameter (QF010), deleting a commented-out
definition (QL002), passing an outer local into a nested lambda that reads it
(`{a+x}` → `{[x;a] a+x}[;a]`, QF005), dropping the trailing `;` of `$[c;a;b;]` (QA007),
`$[c;a]` → `if[c;a]` where nothing takes its value (QA006), `10/2` → `10%2` (QB014),
removing `a:a` (QB017), `f . ()` → `f[]` for anything else (QA004: `count[]` is 1 and a
two-argument lambda's `[]` a projection, where `. ()` was 'type), renaming a parameter
that shadows a builtin (QF001), a column one typo from the table's (QF020),
`` hopen `host:5000 `` → `` hopen `:host:5000 `` (QT029), removing a `noqa` comment
that suppresses nothing (QL003), and (uqf)
`.z.P` → `.z.p` (QP003) and a datetime → a timestamp (QP002: a literal, or a cast of a
literal or the clock, where the instant is the same). Add
`--unsafe-fixes` - Ruff's flag of the same name - to have `--diff` and `--fix`
include them. Both CLI options use the builtin backend (or `--backend all`);
`--fix` requires file paths rather than stdin.

`--fix` and `--diff` repeat until nothing more applies, so where one
juxtaposed call is the argument of another, both are bracketed in one run.
Inside a qSQL phrase a call is bracketed up to the comma, `by`, `from` or
`where` that ends its column or constraint - q 5 reads `select v:g s by k from
t` as `g[s]`. A call in the table expression after `from` is left alone, as is
one whose argument holds a query of its own: after `from`, q reads up to
`where` as one expression (`select from g v,w` is `g[v,w]`), and this tool
does not parse. Each keeps its finding, so nothing is silently dropped.

QP005 and QP007 share one fix: parentheses round the right operand of the
operator before the change of family, which is where q groups already -
`2*3+4` and `2*(3+4)` are one parse tree. It reaches a mix on any line of a
statement - a lambda's body, a bracketed argument, an item of a list or a
column of a table literal - where the operand ends at the `;` or the bracket
that closes round it. In a qSQL phrase the operand ends where the phrase
does: at the comma, `by` or `from` of a column or grouping list, at the comma
of a `where` constraint, and after `from` at `where` or the template's end,
since the table is one expression and a comma in it is a join - as is a comma
inside parentheses anywhere. A dotted name is a name whatever it ends in:
`x:.a.from+0D01*1+til 5` becomes `x:.a.from+(0D01*(1+til 5))`. A nested mix
takes a pair for each change, in one run: under QP005 alone
`d:s*1+0.0005*-1+2*r` becomes `d:s*(1+(0.0005*(-1+2*r)))`, and with QP007
selected too the last `2*r` is parenthesised as well. The fix is refused,
and the finding kept, where the operand's end cannot be told: a right side
that ends in an operator or `::` and so is a composition, an operator applied
in brackets (`a*[b;c]+d`), and a template that opens inside the phrase of
another without parentheses of its own, whose table then takes the commas
after it.

## Baselines

A tree with hundreds of findings today can still keep new ones out.
`qlinter --write-baseline qlinter-baseline.json src/` writes every finding of
the run to that file (replacing it) and reports none; a later
`qlinter --baseline qlinter-baseline.json src/` reports only the findings that
are not in it, says on standard error how many it passed over, and exits 0
when nothing is new. Name the file in a configuration, `baseline =
"qlinter-baseline.json"`, and every run under it - the language server's
included - uses it without the flag; `--write-baseline` reads no baseline, so
it always writes everything. It never writes over a file the run lints or a
configuration it reads, nor to a name ending `.q`, `.k`, `.qnb` or `.toml`:
`qlinter --write-baseline o.q`, which lints the tree, is refused with exit 2
and leaves `o.q` as it was, and so is `--write-baseline pyproject.toml`. Nor
does a run that could not read one of its inputs write anything: it exits 2
and keeps the baseline there, which a partial one would replace.

A finding is matched on its file, its code and the text of its line with
the blanks at either end trimmed, never its line number: lines added above
it, or the line moved, leave it matched. Several findings of one code on
lines of the same text are counted, and one more than the baseline holds is
new. A line that is edited is new, which is the point. Paths are written
relative to the baseline file, so it means the same in every checkout. A
baseline that is missing or is not one is an error (exit 2), not a run that
silently reports everything; the language server says so once and shows
every finding. A finding from qls (`--backend qls` or `all`) is written and
passed over as a built-in rule's is.

A file whose brackets do not balance reports its first QE001 and nothing
else. A baseline that holds that QE001 accepts it as a `noqa` on its line
would: the file's next QE001 reports, and behind the last of them every other
rule, so what is new in the file is new. `--write-baseline` therefore writes
what stands behind such a file's QE001 as well, more than the run without it

## The q version check

`target-version = "4.0"` in a configuration (per folder, as every key is), or
`--target-version 4.0`, reports what does not run on that release: `3.6`,
`4.0`, `4.1` or `kdbx`. With neither, these rules report nothing.

| rule | construct | runs on |
|---|---|---|
| QK001 | a dictionary literal, `([a:1;b:2])` | 4.1 and later |
| QK002 | a pattern assignment, `(a;b):x`, `([k:v]):d` | 4.1 and later |
| QK003 | a typed or filtered parameter, `{[x:`j] ...}`, `{[(a;b)] ...}` | 4.1 and later |
| QK005 | `.Q.Xf` or `.Q.Cf` | before 4.1, which removed them |
| QK006 | a builtin only KDB-X has, `` use`mymod `` | KDB-X |

Each fact is from KX's release notes (ChangesIn3.6, 4.0 and 4.1 on
code.kx.com). Only the newest side was run here: KDB-X runs every 4.1
construct above and has neither `.Q.Xf` nor `.Q.Cf`. No 3.6, 4.0 or 4.1
binary was at hand, so the older side is the release notes' word, not a
test's. PeachQ runs the dictionary literal and `(a;b):`, and refuses
`([k:v]):` ('nyi) and a filtered parameter ('parse).

For a target before KDB-X, `use` is no builtin: a file may name a
parameter or a global `use`, which KDB-X refuses ('nyi, 'assign) and QF001,
QF003 and QF004 then report for KDB-X alone. The builtins only KDB-X has
are the ones `src/builtins.json` describes as KDB-X's.

A target before KDB-X also quiets the refusals that are q 5's alone:
QE008 (`-x`), QE009 (`+/x`, `count'x`) and QE011 (`cor each x`), which
KDB-X refuses and q 4 ran. That side is this project's own reading of q 4,
not a test's, and a shape it is unsure of goes unreported for such a target
too.

There is no QK004. It reported `-30!`, the deferred response, which q has
from 3.6 on - the oldest release a target can name - so it could never
report anything, and was withdrawn.

## The dependency graph: `qlinter analyze graph`

```sh
qlinter analyze graph src/                          # {file: [files it depends on]}
qlinter analyze graph --direction dependents src/   # {file: [files that depend on it]}
qlinter analyze graph --detail src/                 # {file: {dependencies, ambiguous, dynamic}}
```

Prints the file-to-file dependency graph of the q files under the paths, as
JSON in the shape `ruff analyze graph` prints: every file is a key, even one
with no edges, keys and lists are sorted so two runs print the same bytes,
and paths are relative to the current directory. It is built for test-impact
analysis - from the files that changed, which tests are worth running - and,
like the rest of qlinter, it reads the files and runs none of them.

A file depends on another when:

- it reads a global name the other defines. A bare name is qualified by the
  `\d` context in force and by nothing else, as q resolves it: `f` inside
  `\d .a` is `.a.f`, never the root's `f`, and a root `g` is not `.g`. A
  local or parameter of the same name is not a read, and neither is a name
  in a string or comment. A name no file defines is tried without its last
  segment, so `.cfg.opts.port` reaches the file defining `.cfg.opts`. A
  namespace no file assigns whole, `.cfg` read as a dictionary, reaches each
  file assigning a name in it. A
  symbol handed straight to `get` or `value`, `` get`.ns.x `` or
  `` get[`.ns.x] ``, is a read too, and so is a name on a `k)` line, which
  reads q's globals as k has its names;
- it loads the other by a literal path, `\l path` or `system "l path"`, or
  names it as a file symbol ending in `.q`, `` `:lib/x.q ``, whatever that is
  handed to - a project's own loader is invisible to reading otherwise. q
  resolves that path against the process's directory and nowhere else, which
  the source does not name, so it is tried against the current directory,
  then the loading file's directory and each directory above it. A
  directory loaded, `\l db`, leads to each script directly in it, which q
  runs - tried against the current directory only. A script loaded under `\d .a`
  runs in `.a`, so what it defines at its root is `.a.name` as well as
  `name`, and so is what the scripts it loads at its root define; a name it
  reads there is looked up in `.a` as well. A file symbol handed to
  `hcount`, `hdel`, `hopen`, `key`, `read0` or `read1` is an edge and no
  load - nothing of the file runs, so it is put in no context - unless the
  text read is evaluated, `` value each read0`:x.q ``;
- it loads the other as a KDB-X module, `` use`name ``: `name.q` or
  `name/init.q` (`` use`a.b `` is `a/b.q` or `a/b/init.q`) where a `\l` is
  tried, the module's search path not being in the source, and `` use`.b ``
  in a module beside it. A module is a file that assigns `export` at its top
  level and that some `use` reaches, and its names are where KDB-X puts
  them, `.m.name` (`.m.a.0b` for `` use`a.b ``), never at the root: a root
  `helper` reads nothing a module defines, `.m.mymod.helper` reads mymod's.
  A file no `use` reaches is a script whatever it assigns, its names at the
  root, where `q file.q` and `\l file.q` put them.

A name several files define gives an edge to each of them - which one wins is
load order, and load order is not in the source. With `--detail` each file's
entry is `{"dependencies" (or "dependents"): [...], "ambiguous": {name:
[every file defining it]}, "dynamic": [{"line", "kind"}]}`. `dynamic` lists
each line where a name is reached by a value computed at run time, which no
amount of reading resolves: `value` of a string, `get` of anything but a
literal, `eval` or `reval` of a parse tree, a name built with `` ` sv ``,
`set` into a computed name (an amend, `insert` or functional delete of one
too), a `system "d ",ns` switching to a context joined at run time, listed as
`namespace`, and a
concatenated `system "l ",path` or a `value "\\l lib.q"`, both listed as
`load`. `value` is the same function as `get` (q 5:
`get~value` is 1b), but it is listed only where the source shows its argument
is a symbol - `` value `$x ``, `value .Q.dd[...]`, or `value nm` where the
scope assigns `nm` nothing but a symbol atom - because `value` of a
dictionary, `value d`, reaches no name and reading alone cannot tell the two
apart. A parameter handed to `value` is not listed. So is `get`, `value` or `set` of an
unqualified symbol in a lambda written under `\d`: q looks the symbol up in
the `\d` current when the lambda is called, not where it is written. The
graph does not guess at those; a caller
that wants to be safe can treat such a file as depending on everything.

`--symbols` also counts a qualified symbol literal, `` `.ns.f ``, as a read
of that name, the way a callback is registered; it is off by default because
a symbol is often only data. `exclude` from a configuration file applies, and
`--exclude` adds to it; a file named outright is left out by them only with
`--force-exclude`, as when linting. The subcommand is recognised only as the first
argument: `qlinter path.q`, `--explain` and `--lsp` are unchanged, and a
directory named `analyze` is linted as `./analyze`.

What it cannot see: a name reached through a variable holding a symbol
(`@[nm;k;:;v]` amends whatever `nm` names, and is not listed), a qSQL column
read as a global when some file happens to define a global of that name, and
a `\l` whose path only exists relative to a directory q was started in
elsewhere.
