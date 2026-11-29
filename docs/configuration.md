# Configuration

## Where it is found

For each file, qlinter walks up from the file's directory and uses the first
of `.qlinter.toml`, `qlinter.toml`, or a `pyproject.toml` with a
`[tool.qlinter]` table (the older `[tool.q-lint]` still works). A
`pyproject.toml` without the table is passed over, so a Python package's own
one does not hide the repository's. Put one file at the repository root and
it governs everything beneath it, wherever qlinter is run from; a
sub-project can carry its own, and the nearest wins. Where no directory has
one, `~/.config/qlinter/qlinter.toml` (or `$XDG_CONFIG_HOME/qlinter/`)
applies, with its patterns relative to the directory qlinter runs in, as in
Ruff.

`--config FILE` uses one file for everything, `--isolated` ignores them
all, and `--show-settings PATH` prints which file governs a path, the
`target-version` in force and the rules that report there. The language server finds each document's configuration
the same way and re-reads it when it changes.

## Keys

| key | value |
|---|---|
| `profile` | `general`, `style`, `styleq` or `uqf` |
| `select` | codes or prefixes; replaces the profile's set |
| `extend-select` | codes or prefixes added to what is selected |
| `ignore` | codes or prefixes dropped |
| `per-file-ignores` | `{ "glob" = ["CODE", ...] }` |
| `exclude` | globs of files a directory walk skips; replaces the default list |
| `extend-exclude` | globs added to `exclude` |
| `extend` | another configuration file to inherit and override |
| `target-version` | `3.6`, `4.0`, `4.1` or `kdbx` ([version check](cli.md#the-q-version-check)) |
| `baseline` | a baseline file, relative to this one ([baselines](cli.md#baselines)) |
| `required-version` | the qlinter releases allowed, e.g. `">=0.40, <0.41"` |
| `[severity]` | code or prefix to `error`, `warning`, `information` or `hint` |
| `[rules.CODE]` | a rule's own options |

The rule keys (`select`, `extend-select`, `ignore`, `per-file-ignores`) and
the two tables may also go under `[lint]`. In `pyproject.toml` everything
goes under `[tool.qlinter]` and `[tool.qlinter.lint]`.

An unknown key, a value of the wrong kind, or a selector that names no rule
is an error (exit 2), so a typo cannot quietly do nothing. The language
server uses the defaults instead and shows the error once.
[`editors/vscode/schemas/qlinter.schema.json`](../editors/vscode/schemas/qlinter.schema.json)
is the same set of keys as a JSON Schema, and a test keeps the two equal.

### Selecting rules

The command line wins over the file: `--profile`, then `--select`,
`--extend-select` and `--ignore` applied after it. As in Ruff, the most
specific selector wins, so `ignore = ["QS"]` with
`extend-select = ["QS001"]` keeps QS001 alone. `ALL` names every rule.

Under `uqf`, QP002, QP003 and QP005 - and QP007 where it is selected - pass
over a file in a `tests` directory below the configuration's directory - or
the current one without a configuration; in the language server, the
workspace folder holding the file, wherever the editor started it - since a
test may build a datetime or read the local clock on purpose. A `tests`
above that directory exempts nothing, and `--select` or `--extend-select`
naming one of them by its own code reports it regardless; a prefix such as
`QP`, like `ALL`, leaves the exemption standing.

QP007 and QP008 are in no profile, so they report only where a selector
names them. QP005 reports the precedence trap (`mid:0.5*bid+ask`, where q
adds first); QP007 the mix that is no trap (`stamp:start+step*til n`), for a
tree that wants every mix parenthesised. QP008 is the opposite convention,
for a tree that wants the bare spelling: it reports parentheses that only
restate q's order (`mid:0.5*(bid+ask)` becomes `mid:0.5*bid+ask`), and its
fix undoes QP005's and QP007's. So a prefix or `ALL` does not select it,
and a run where it and QP005 or QP007 would both report on a file is refused
(exit 2) rather than let `--fix` undo itself; under `uqf`, select it with
`--ignore QP005`. The language server keeps QP005 there and says so on
standard error.

### Severity

```toml
[severity]
QS = "information"   # every style rule, reported but not failing the run
QS006 = "warning"    # except this one
```

The longest matching code or prefix wins; the levels are `error`,
`warning`, `information` (or `info`) and `hint`. Every report spells the
third `information`, as qls and the language server protocol do, however
the configuration wrote it. The text, `json`, `sarif` and `github` reports
and the language server all show it, and only an `error` or a `warning`
fails the run (exit 1). Severity changes how a finding is reported, never
whether: that is `select` and `ignore`. An editor's own `lint.severity`
overrides it again, for that user. `QLS001` sets every qls finding, whatever
severity qls gave it.

### Rule options

| rule | option | default |
|---|---|---|
| QS006 | `max-lines`: lines of code a lambda may have | 25 |
| QL001 | `markers`: words reported in a comment | `TODO`, `FIXME`, `XXX`, `HACK` |
| QX002 | `name-pattern`: case-insensitive regex on a name's last part | `(?:password\|passwd\|pwd\|secret\|token\|api_?key\|credentials?)$` |

```toml
[rules.QS006]
max-lines = 40
```

An option a rule does not have, a rule with none, or a value of the wrong
kind is a configuration error (exit 2), so a typo cannot quietly leave the
default in force. The language server, which must keep linting, uses the
defaults where such a file governs and says so in a `window/showMessage`,
once per error.

### Required version

`required-version` takes comma-separated clauses of `==`, `!=`, `>=`, `<=`,
`>`, `<` or `~=` (`~=0.33.1` is `>=0.33.1, <0.34`), or a bare version that
must match exactly. Any other qlinter refuses to run (exit 2), so CI and
every checkout agree on the findings.

### Inheriting

`extend = "../qlinter.toml"` reads another file first. A key the extending
file sets replaces the base's, `exclude` and `per-file-ignores` included;
only `extend-exclude` adds. `[severity]` and `[rules.CODE]` are overridden
one entry at a time.

## Exclude patterns

`exclude`, `extend-exclude`, `--exclude` and the keys of `per-file-ignores`
are globs read the way Ruff reads them, and with the crate Ruff reads them
with: `*` and `?` match any text and any one character, a `/` included;
`[ab]` and `[a-z]` match one character of those and `[!a]` or `[^a]` one that
is not; `{gen,vendor}` matches either name; and a `\` before any of these
makes it a literal character (except on Windows, where `\` separates
directories - write `[*]` there). A pattern that does not parse - `[bad`,
`{gen,vendor` - is a configuration error. A pattern with a `/` anywhere in it -
`lib/`, `./lib`, `src/gen/*.q`, a trailing slash included - is anchored at the
configuration's directory (the current directory for `--exclude` and the
user-level file), so `lib/` excludes the root's `lib` and not `tests/lib`. A
pattern with no `/` at all - `lib`, `*_gen.q` - matches a file or directory of
that name at any depth. A pattern that names a directory covers everything
under it. This is gitignore's anchoring rule except for the trailing slash,
which gitignore alone treats as "directories only" rather than as an anchor;
write `**/lib` for a `lib` at any depth.

Until a configuration sets `exclude`, a walk skips directories named `.git`,
`.venv`, `node_modules`, `__pycache__`, `build`, `dist` and `target` at any
depth. As in Ruff, that list is `exclude`'s default: a configuration's own
`exclude` replaces it (`exclude = []` walks them all), and `extend-exclude`
adds to it.

The root is the directory the pattern is written relative to, never the path
being linted: a configuration file's own directory for its patterns, and the
directory qlinter runs in for `--exclude` (and for a `--config FILE` or the
user-level file - in the language server, the user-level file's patterns are
rooted at the workspace folder holding the file instead). So `qlinter .. --exclude src/`, run from `proj/tests`,
names `proj/tests/src`; a leading `../` climbs from the root, as Ruff resolves
it, and `qlinter .. --exclude ../src` is the one that names `proj/src`.

Exclusions decide which files a directory walk visits. A file named on the
command line is linted anyway unless `--force-exclude` is given, which
pre-commit hooks and scripts that pass every changed file want. The
language server lints every document the editor opens: an editor asking for
diagnostics on a file it has open has already decided the file is
interesting, and an exclude list there would show a file with no findings
and no explanation.

## Suppressing a finding

One finding on one line is accepted with a trailing comment naming its code:
`endofday:{[dt;data] dt} / noqa: QF016 TorQ's fixed signature`. Several codes
are separated by commas or spaces, and text after them is a reason. It drops
only findings reported on that line, from the output, `--fix` and the
language server alike; a bare `/ noqa` names nothing and suppresses nothing.
A comment line at the left margin, `/ qlinter: noqa: QS001, QF016 reason`,
accepts those codes on every line of its file, as Ruff's `# ruff: noqa:` does;
inside a block comment or after the line that ends the script it is not read.
The built-in rules honour both; findings from qls do not.

A `noqa` code that suppresses nothing - no finding of it on its line - is
QL003, Ruff's RUF100, in `style` and above; its Quick Fix (`--unsafe-fixes`
on the command line, since whether a rule fires can turn on the files around
it) takes the code out, or the whole directive when none is left. Only codes
whose rule ran are judged: another tool's code, qls's, and a rule the profile
leaves out are not. Every rule runs before a configuration selects, so a
`noqa` for a rule `ignore` or `select` turns off still counts as used while
the rule would fire on its line - it is there for whoever turns the rule back
on - and is reported only when the rule finds nothing there. File directives
are not checked.

`qlinter --add-noqa src/` accepts every finding of the run where it is - the
editor's Quick Fix, made for each: `/ noqa: CODE` appended to its line, or the
code added to the `noqa` already there - so a tree can adopt a rule and keep
new findings out, a second run reports nothing, and a third changes nothing.
A line no comment can follow is left alone: one inside a string or a block
comment, a block comment's own `/`, a system command, or any line of a file
whose brackets do not close. A `noqa` that suppresses nothing (QL003) is not
accepted either - naming QL003 in it would only hide it - but counted, for
`--fix --unsafe-fixes` to remove. It says how many it added, and exits 1 if any
such finding is left. A file that is not valid UTF-8 is linted but never
rewritten, by `--add-noqa` or `--fix`, and what each leaves in one is counted
apart, as left for that reason.
