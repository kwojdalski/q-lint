# Language server behaviour in detail

What [lsp.md](lsp.md) lists, with the rules each feature follows: when a
rename is refused, what a hover reads, how a global is resolved. Read it
when a server answer surprises you, or before changing one. The request
shapes are in [lsp.md](lsp.md#the-servers-own-requests); the options in
[its table](lsp.md#initializationoptions).

It implements `initialize`/`initialized`, `didOpen`/`didChange`/`didSave`/
`didClose`, `shutdown`/`exit`, and pushes `textDocument/publishDiagnostics`.
It also offers Quick Fixes through `textDocument/codeAction` for `==` → `=`,
`!=` → `<>`, `+=`/`-=`/`*=` → `+:`/`-:`/`*:`, and a leading UTF-8 BOM -
the BOM only where the editor sends one: VS Code decodes a UTF-8 file's BOM
away before the server sees the text and writes it back on save. QE005 is
still reported there, open or closed, while the file on disk starts with a
BOM, since that is what q loads; it has no Quick Fix and Format Document
leaves the BOM, which `qlinter --fix` - or saving with the encoding set to
UTF-8 - removes.
It also fixes `&&` → `&` and `||` → `|` when selected in the editor, and
`f x` → `f[x]` for QP006 under the uqf profile - where the edit covers the
whole application, not just the underlined name - along with every other
fix `--fix` and the [editor-only fixes](cli.md#fixes) describe.
Other findings remain diagnostic-only.

`textDocument/formatting` - "Format Document" - applies exactly the fixes
`qlinter --fix` applies by default, through the same loop and the same
configuration as the diagnostics: never an editor-only fix, whatever flags the
server was started with. It is not a whitespace or layout formatter, and there
is none. A document with nothing to fix, or whose brackets or strings do not
close, gets no edits; formatting twice changes nothing the second time. Range
formatting is not offered.

Around those:

- With `relatedInformation.enable: true`, and a client that takes it, a
  diagnostic that points at a second place carries it as
  `relatedInformation`: the first of two parameters of one name (QF008), of
  two columns of one name (QB019), and the result column a by group repeats
  (QB021), each with the repeat beside it.
- Each diagnostic links its code to that rule's row in
  [rules.md](rules.md) (`codeDescription`), so the code is clickable
  wherever an editor shows it.
- Every finding has a Quick Fix, "Suppress CODE on this line", that writes
  `/ noqa: CODE` after its line, or adds the code to the `noqa` already there.
  It is offered only where the linter would read that comment and q would
  still run the same line: not on a line that ends inside a string, a system
  command, a `k)` or `p)` line, a block comment or the bare `/` that opens
  one, nor in a file whose brackets or strings do not close. It is never the
  preferred fix. Beside it, "Suppress CODE in this file" adds the code to the
  file's `/ qlinter: noqa:` line, or writes one at the top of the file (after
  a `#!` line). `suppressions.enable: false` withdraws both.
- `textDocument/codeAction` answers the kind `source.fixAll.q-lint` - asked
  for by that name, or as `source.fixAll` or `source` - with the edit Format
  Document makes. That is how an editor applies the safe fixes on save where
  q-lint is not its formatter; a request that names no kind gets the Quick
  Fixes alone.
- `textDocument/foldingRange` folds the lambdas, parenthesised lists,
  bracketed blocks and block comments that span lines, found in the masked
  text so that a bracket in a string or a comment folds nothing. A statement
  continued over indented lines with no bracket open is not a range.
- `textDocument/selectionRange`, with `selectionRange.enable: true`, grows a
  selection by q's structure: the token (a whole string literal in a string),
  then each bracket around it from the inside out - the `;`-separated item,
  the contents, the bracket, and a call with the name before its `[` - then
  the top-level statement. A file whose brackets do not close gets the token
  and the statement only.
- While a bracket or a string is open - every keystroke of a call or a
  string being typed - a file reports only QE001, as the CLI does, placed at
  the bracket that is not closed rather than the closer it runs into. The
  rest of the file is not blanked meanwhile: the diagnostics and folds of the
  last version whose brackets all closed are kept on every line that has not
  changed since, moved up or down by the lines added or removed above them,
  except within the statement that does not close. They are the last good
  results, so a finding that an unchanged line owes to the statement being
  typed goes only once that statement closes. A file that has not closed
  since it was opened has only the QE001, and no folds.

The server answers one message at a time, in the order they arrive, and
reads ahead while it works. A change to a document that has another change
to the same document queued behind it is taken but not linted, so a burst of
keystrokes on a large file is linted once, at the last of them: twenty
one-character edits to a 1,948-line file publish diagnostics twice and the
final ones arrive about 0.1 s after the first edit, where each edit used to
be linted in turn and the last diagnostics took about a second. A request
still queued when its `$/cancelRequest` arrives is answered
`RequestCancelled` (-32800) and is not run. A request already running is not
interrupted. A request whose document changes behind it is still answered
on the text it was asked about, since LSP 3.17 tells a server not to answer
`ContentModified` for a change it has not yet handled.

**The reason it is a server rather than an editor plugin shelling out to the
CLI**: `didChange` carries the buffer, so what gets linted is what is on
screen, including edits that have not been saved yet. A CLI over paths cannot
do that, and `--stdin-filename` only gets you there one editor at a time. Only
a `.q` file is linted: an untitled scratch or a console buffer labelled q gets
no diagnostics, because nothing says it holds q source rather than a REPL
transcript.

**Navigation** is read from the same source the diagnostics are, without
running it: `textDocument/documentSymbol` (the outline; nested or flat, as
the client declares), `workspace/symbol`, `textDocument/definition`,
`textDocument/references`, `textDocument/documentHighlight` (a write told
from a read - an assignment, an amend, and a table changed in place by its
name, `` update .. from `t ``, `` `c xasc `t ``, `@[`t;..]` - and a symbol
that may be the name, which the references list too, marked as text), and
`textDocument/prepareRename`/`textDocument/rename`.

The nested outline puts each name under the namespace it is in, the whole of
the name before its last dot: `.qetl.io.read` is `read` under `.qetl.io`,
written with the dot or under `\d .qetl.io`. It is one level deep, a group per
context the file writes into, rather than one level per dot, which would put a
file that writes only into `.qetl.io` under a `.qetl` with a single child. A
namespace the file also assigns whole (`.cfg:()!()` beside `.cfg.port:5010`)
is that assignment, holding the names in it. A namespace written in two
places, with other names between them, is a group in each: a group spans
only its own names, so the symbol at a position is the one written there. A
client that does not declare
`hierarchicalDocumentSymbolSupport` gets the flat list.

Go to Definition on a name several files assign lists the current file's own
assignment first, then those in files it loads (directly or through another
file), then those in files that load it, then the rest. When the current file
assigns the name itself, the rest are left out: a script that neither loads
nor is loaded by this one, by any chain of `\l`, is a separate program that
happens to use the same name, and eight scripts that each start with
`opts:.Q.opt .z.x` should not all be offered from one of them. A file
connected by a load stays, because it may run in the same process and which
assignment ran last is not something reading can tell.

`workspace/symbol` ranks before it cuts to 512: the name itself, then a name
whose last segment is the query (`.u.st` for `st`), then names starting with
it, then names containing it, then names holding its letters in order. A query
of several words (`bounded fail`) matches names containing every word. Case is
ignored.

On the path of a load - `\l src/init.q`, `system "l src/init.q"`, or a file
symbol `` `:lib/x.q `` - Go to Definition opens the file and a hover names it.
The path is followed as the dependency graph follows it: against the
workspace folder the loading file is in (the first, for a file in none) -
each folder is the root of its own loads - then the loading file's own
directory and each one above it;
a directory loads the scripts directly in it. A load that reaches no file, or
a relative one written after the script changes directory - a `\cd`, or the
load of a directory, which q stays in - goes nowhere.
`textDocument/documentLink` makes each such path a link to the file it
reaches, found the same way, with the file under its workspace folder as the
tooltip; a load that reaches no file, or a directory (several files), has
none. `documentLinks.enable: false` leaves it unannounced.

A global is named as q would resolve it where it is written: under the `\d`
context in force, in each context a file is loaded in when it names none of
its own, in `.q` when nothing else defines the bare name, and at the
assignment of the nearest namespace when `.cfg.n` exists only because `.cfg`
was assigned whole. Every way of writing one that the linter already reads
counts as a definition - `name:`, `name::` in a lambda, `` `name set ``,
an amend of `` `. `` - and an open buffer is read as the editor has it. A
definition inside a lambda is still that global's definition. What only
running the code would tell is not found: a name built at run time, a
`value "..."` string, a definition another process sends. A column in a qSQL
phrase reads like a global of that name and is listed with it. A symbol is a
use of the global where q takes one by name and the symbol is the whole
operand: after `from` (`` update c:1 from `t ``, `` delete from `t where .. ``),
first in `@[`t;..]`, `.[`t;..]`, `![`t;..]` and `?[`t;..]`, right of `xkey`,
`xasc`, `xdesc` and a count's `!` (`` 1!`t ``), and handed to `get`, `value`,
`cols`, `meta` or `keys` - beside `` `t set ``, `` `t insert `` and
`` `t upsert ``, which are writes. Find All References also lists a symbol
of that name anywhere else (`` `t in tables[] ``), which may be the name or
only a symbol. A `k)` line reads and assigns q's globals, and the names on it
are followed as k has them: a k lambda's parameters and locals are its own,
and `_` ends a name, being k's drop.

Rename takes a lambda's parameter or local, within its lambda, and a global
across the workspace. A local is refused, with the reason in the error, when
it is an implicit `x`, `y` or `z`, when a qSQL phrase reads it (it may be a
column), and when the new name is a q builtin or one the lambda already uses.

A global is renamed in every place Find All References lists - each indexed
file that names it, under the `\d` in force and the context the file is
loaded in - and only its last part changes: `.lib.add` and `add` under
`\d .lib` both become `plus`, given as `plus` or as `.lib.plus`, and a name
in another namespace is refused. A dotted read through the global is one of
those places, and only the global's part of it changes: `ta.c` for a table
`ta` (q reads column `c` of the global), `.cfg.port` for a `.cfg` assigned
whole. A file loaded under two contexts defines the name in both with one
assignment, so both are renamed, and the uses of each with them.
`prepareRename` answers with the range of
that last part. `rename.enable: false` leaves renaming unannounced, and the
rest of navigation on. The rename is refused while `workspaceIndex.enable` is
`false`, since a file that is not open is then not read, for a name in a one-letter namespace
(`.z.pg`, `.q.f`, which q keeps for itself), a name no indexed file assigns
(q's own, or defined where the server cannot read), a new name that is not
one q takes, is reserved or is already assigned, one with a `_` where a
`k)` line names the global (k would read it as its drop), and one that is a
parameter or local of a lambda reading the global without its namespace,
where it would hide the renamed global. It is also refused, naming the line,
where a use cannot be told from something else or cannot be rewritten: `ta.c`
inside a qSQL phrase, which is the column `ta` followed through a foreign key
when the table has one, and a name a `\d` puts under the renamed namespace
(`port:` under `\d .cfg`); and where a symbol of the name is somewhere q is
not known to take a name - `` `t in tables[] ``, one of a list, an argument of
a function - or is read by name in a lambda written under a `\d`, which looks
it up where it is called, with a global of that name both there and at the
root. What reading cannot find keeps the
old name: a string handed to `value`, a name built at run time, a name
another process sends.

Hover, signature help and completion answer from two places and never from a
running q: the workspace's own source, and a catalogue of q's words that ships
in the binary (`src/builtins.json` - the keywords, the control words, the
commonly used names under `.z`, `.Q`, `.h` and `.j`, and the operator and
iterator glyphs).

A hover on a name the workspace defines shows `name[a;b]` for a function - the
signature it declares, or `x`, `y` and `z` as far as its body reads them, or
the slots a projection leaves open - and the line that assigns anything else,
then the comment directly above the definition (`/` lines, or a block comment
ending there) and the file. A name several files define shows each, up to
five, ranked and narrowed as Go to Definition is; signature help lists them in
the same order. A word of q shows how it is written, a line on what it gives, and a link
to its page on code.kx.com, and so does a glyph - `+`, `#`, `/:` - outside a
name, a number, a string and a comment. A lambda's own parameter or local
shows the type its assignments settle, when they settle one (below), and
nothing otherwise: its definition is on screen.

Signature help answers inside the brackets of a call written as a name -
`.lib.add[1;`, or `.lib.add [1;`, which q reads the same - with the
parameters and the one being written, inside a string still open there too.
A name assigned another name (`al:add`) or a projection of one
(`pr:add[;2;]`) is called as what it leads to: the alias with all of `add`'s
parameters, the projection with the slots it leaves open. A lambda called in
place, an operator's bracket form (`$[`, `@[`, `.[`, `?[`, `![`) and a call by
juxtaposition have no signature shown. `if`, `do` and `while` take any number
of expressions, so the last parameter stays marked; past the last parameter
of anything else no parameter is marked, and the signature says the call has
too many arguments.

`textDocument/inlayHint` draws a parameter's name before each argument of a
bracketed call to a workspace function in the range asked about: `f[a:1;b:2]`
over `f[1;2]`, the call written qualified or bare under the `\d` in force. A
hint is given only when every definition of the name assigns a lambda with a
signature, and the same one: an implicit `x`, `y` or `z` names nothing a
reader does not know, and definitions that disagree leave which one is called
to whichever ran last. An empty slot of a projection, an argument past the
last parameter and one spelled as the parameter itself get none.
`inlayHints.enable: false` turns them off.

A local's type is inferred only where reading settles it: every assignment of
the local in its lambda is a plain `a:` of a literal - a number or a vector
of them, a boolean, a byte, a string, a symbol or several, a date or a time,
a lambda, or `()` - and all of them give the same type. Then an inlay hint
after the value of its first assignment names the type (`a:1 2 3 long
list`), and a hover on the local says it and the number `type` gives
(`7h`). Anything else shows nothing: an expression, even `1+2`; a
parameter; an amend (`a+:1`, `a[i]:2`); `(a;b):`; two literals of different
types; a literal q refuses (`2024.02.30`); a name in a qSQL phrase, which may
be a column. Each type is the one KDB-X's `type` gives for the same text,
and `tests/assist.rs` checks the table against a running q.
`inferredTypes.enable: false` turns both off.

`textDocument/codeLens`, when `codeLens.enable` asks for it, puts a **Run**
lens on the name of each function a statement at column 0 defines, and a
**Run test** lens too when its name starts `test_`, or `test` and a capital
as qUnit's do. Each runs the command
`q-lint.runDefinition` with two arguments: the code to send and the
document's URI. Run's code is the statement, wrapped in `\d .ns` and `\d .`
when it is written under `\d .ns` - or before the first `\d` of a file that
runs in `.ns` alone, one loaded only under `\d .ns` or a KDB-X module
(`.m.<name>`); Run test's is that, then a call of the
function by its full name with no argument (`.ns.test_x[]`). It is off by
default because only a client that registers that command - the VS Code
extension, which sends the code to the connected q process - can run it.

With `referenceLens.enable`, the same functions get a lens counting the
places the indexed files read them - what Find All References lists without
the assignments, a symbol that may be the name included: `1 reference`, `3 references`, `0 references`. It runs the
command `q-lint.showReferences` with the document's URI and the name's
position, which the VS Code extension opens as the references list. It is
off by default for the same reason as Run. One request reads each workspace
file that spells one of the document's function names, once.

A code action of kind `refactor.rewrite`, **Generate qDoc for f**, is offered
inside a function a statement at column 0 defines, with no `context.only` or
one naming `refactor`: it inserts `/ @param p` for each parameter a caller
passes and `/ @return` at the start of the definition's line, below any
description already there, and is not offered when the comment above has an
`@param` or `@return`. `generateQdoc.enable: false` withdraws it and its kind
from `codeActionKinds`.

A code action of kind `refactor.extract.function`, **Extract function as
extracted**, is offered over a selection - with no `context.only` and no
diagnostics in the request, or with a `context.only` naming `refactor` or
`refactor.extract`. It defines the selection as a lambda directly above the
top-level statement it is in, so under the same `\d`, taking as parameters
the parameters and locals of the lambda around it that the selection reads,
and puts a call to it in the selection's place:
`f:{[a;b] a+b*2}` with `b*2` selected becomes `extracted:{[b] b*2}` and
`f:{[a;b] a+extracted[b]}`. The name is `extracted`, or `extracted2` and on,
whichever the file does not already spell. Only a selection q reads as one
value is rewritten: a single term (a name, a literal, a bracketed group,
with its indexes) anywhere, or everything from a noun to the end of its
expression - q reads right to left, so `y*z` in `x+y*z` is one, and `x+y`
is not. A selection that assigns or returns, names `.z.s`, sits in a qSQL
phrase or a signature, cuts a name, string, symbol or list of numbers, or
reads more than 8 locals is refused; to a client with
`codeAction.disabledSupport` that asked by kind, the action comes back
disabled with the reason. `extractFunction.enable: false` withdraws it and
its kind.

A code action of kind `source.organizeImports.q-lint`, **Organise loads**, is
returned only to a request that asks for it by kind - `source.organizeImports`,
which VS Code's Organize Imports and `editor.codeActionsOnSave` send. In each
run of consecutive `\l` lines it loads a path once, at its first place, and
sorts the rest: absolute paths (`/`, `~`, `$`, a drive) first, then relative
ones, each by path without regard to case, with a blank line between the two
groups. Load order is meaning in q - a file can read what an earlier one
defined - so it is never a fix and `--fix` never makes it, and it leaves alone
a run with a load that is not a `.q` or `.k` file (`\l db` loads a database
and changes directory, which the relative loads after it depend on), runs a
blank line or anything else separates, loads in a block comment or after the
end of the script, and a file whose brackets do not close.

`q-lint/formatChangedLines`, a request of this server's own, takes a
document and `lines`, pairs of 0-based first and last lines, and answers the
edits Format Document would make for the findings on those lines only - the
lines moving with the edits as they are made. It is how an editor formats
only what changed on save: which lines changed is git's to say and the
client's to ask, so the server is given them. It answers `[]` unless
`formatChangedLines.enable` is `true`.

A code action of kind `refactor.rewrite`, **Lay out qSQL query on aligned
lines**, is offered inside a `select`, `exec`, `update` or `delete` - with no
`context.only` and no diagnostics in the request, or with a `context.only`
naming `refactor`. It puts each clause on its own line, `by`, `from` and the
`where` after `from` right-aligned under the first word, and a clause's
columns or constraints one per line when they do not fit in
`qsqlLayout.lineLength`. It replaces only blanks - before those words, and
after a comma that separates two items - and is not offered in a query where
a newline there could change what q reads: one with a comment in it, one
broken over lines somewhere else, one with another query word at its own
depth, or one on a `\t` line. With `qsqlLayout.onFormat`, formatting lays
out every query longer than `qsqlLayout.lineLength` after the safe fixes;
the fix-all action never does. `qsqlLayout.enable: false` withdraws both.

Completion is off unless `completion.enable` asks for it, because an editor
told that a server completes stops offering the words already in the buffer,
and this server's list is narrower than that fallback in one way that matters:
it knows no table's columns, no key of a dictionary and nothing a running
process defines. What it offers, in this order: the parameters and locals of
the lambda being written; the names the workspace defines, spelled as the
`\d` context in force reads them; q's words; and every name by its full
path. Nothing is offered in a string, a comment, a symbol, a number or a
system command. An item's edit replaces what is typed so far; a client that
declares `completionItem.insertReplaceSupport` is given that range to insert
over and the whole name under the cursor to replace, to choose between.

With `autoLoad.enable` too, a workspace name that one other file defines,
and that nothing the document can already see defines, comes with the `\l`
that loads that file as an `additionalTextEdits` entry, so the line is
written only when the item is accepted; its `detail` says `adds \l
lib/util.q`. "Can already see" is the document itself, every file it loads
directly or through another, and every file loaded by a file that loads it -
a sibling its loader brings in - so a load already there is never added
twice. The path is written from the document's workspace folder, or else from the
document's own directory, whichever the dependency graph follows to that
file. The line goes after the last `\l` line above the cursor and above the
file's first `\d`, keeping the loads' order; with none, after a leading
`#!` line and comment block. A name two files define gets no edit: which to
load is the reader's call.

**How files and functions relate** is read the same way: the call hierarchy,
and the server's own requests below.

`textDocument/prepareCallHierarchy`, `callHierarchy/incomingCalls` and
`callHierarchy/outgoingCalls` are the references list, grouped. A hierarchy
starts on a global function, wherever it is named, and has one item for each
file that assigns the name a lambda. Its incoming calls are the top-level
definitions whose statement names it, each with every place it does; a
place outside every definition - a script's own `main[]` - is put under an
item for the file itself (`SymbolKind` File, detail `top level`), which has
calls and no callers. Its outgoing calls are the workspace functions its own
statement names. This is what the source spells, which is more than calls and
less than all of them: a function handed on as a value (`f each x`,
`` `handler set f ``) is listed as called, and one reached through a string,
a symbol built at run time or another process is in no list. Only a name
assigned a lambda starts a hierarchy, so a projection or an alias (`g:f`)
is a caller and never a callee, and what a function assigned inside another
names is listed under the definition around it.

## The server's own requests, in detail

`q-lint/definitions`, `q-lint/deadCode` and `q-lint/testsReaching`, also under
`capabilities.experimental`, read the indexed files' definitions and answer
from the source alone.

All three name a global as q does where its file is loaded: `ff:` in a
file loaded under `\d .aa` is `.aa.ff`, in the `.aa` namespace.
`deadCode` lists the functions no indexed file reads. A name counts as read
when a file reads it as code, and also when its last part is spelled in a
symbol or a string anywhere (`` `f ``, `value "f[]"`), since q reaches a
function by a computed name too; `.z` handlers and tests are never listed,
and `dynamic` counts the places a name is reached by a value computed at run
time, which make the list a list of candidates. `testsReaching` compares the
document's top-level function statements with `previous`, and answers the
ones that changed, are new or are gone, and every test whose body names one of
them, or names a global whose statement does - a function, or an `al:f` or
`h:f each` that holds one - and so on.

`affectedTests` lists the test files that reach a changed file along the
graph, a changed test among them. Which files changed is the client's to
say: the server starts no process and so never asks git - the VS Code
extension sends what differs from `HEAD` and what is untracked. `changed`
in the answer is the sent files the index holds, each once; `unindexed` is
the sent `.q` files it does not hold - deleted, excluded, outside the
workspace - whose dependents cannot be followed, so a client can say the
list is short; `dynamic` is the test files not listed that load by a path
computed at run time (`system "l ",p`) or from a string (`value "\\l lib.q"`),
or reach a file that does, which may run a changed file all the same. A test file is a `.q` file named `test_*` or `*_test`, or
under a directory named `test` or `tests` below its workspace folder, which
is wide on purpose: a helper listed with the tests costs a glance, a test
left out costs a regression. The limits are the graph's: an edge through a
name built at run time is not there (`dynamic` says where a file has one),
and a name several files define is an edge to each. It lists; running the
tests is left to whatever runs them. Each request draws the graph again
from what the index already holds - about a quarter of a second over 3,665
files - so a client should ask when a view is shown or a file saved, not on
every keystroke.

`q-lint/tests`, `q-lint/globalAt`, `q-lint/unresolvedNames`,
`q-lint/argumentSlot` and `q-lint/defined` are what a
client asks before it talks to a q process, or as the cursor moves. The server runs nothing and
connects to nothing: it reads, and the client runs the tests, reads the
value or asks the process which names it defines.

`tests` lists the functions a **Run test** lens is drawn over, in every
indexed file or one: `code` is the lens's (the statement, wrapped in `\d`
when written under one) and `call` runs it. `globalAt` names the global at
a position, and is null on a local, a word of q's or nothing. `unresolvedNames`
lists the globals a document reads that no indexed file defines - not q's
words, a one-letter namespace's names, a system command's, or one in a qSQL
phrase other than the table after `from`, which may be a column.
`argumentSlot` is the argument of a bracketed call the cursor is in: its
range as written (empty for an empty slot), its index, and the parameter it
is passed as, from the definition or q's catalogue; `hinted` says whether a
parameter inlay hint already writes that name before it. `defined` says,
for each name, whether an indexed file defines it.

Every answer names a file the way the client knows it: an open document by
the URI it was opened with, and a file under a workspace folder by that
folder's URI as the client sent it, followed by the path below it. A
workspace opened as `/tmp/ws` on macOS, where `/tmp` links to
`/private/tmp`, is answered as `/tmp/ws/lib.q`, so the editor does not open
a second copy of a file it already has open. The server still keys each file
by its real path, so the two spellings are one file to it. Only a file
outside every folder is named by its real path.

## Option details

`lint.select` and `lint.ignore` are rule codes or prefixes applied after the
configuration and the command line, and only turn rules off: a rule reports
when the configuration selects it and they do too. `lint.run` is `onType` or
`onSave`; with `onSave` only the lint waits for the save, and navigation,
hover and the other files' colours answer from the buffer as it is typed.
`lint.severity` maps a code or prefix to `error`, `warning`,
`information` or `hint`, the longest winning, over the configuration's own
`[severity]`. `lint.scope` is `open` or
`workspace`: with `workspace`, every file the index reads reports too, open
or not - read from disk and linted one at a time while no message is
waiting, so none holds up the editor, at most 5,000 of them; again when it
changes on disk or is closed, and all of them again when a save, a close or
a change on disk changes what the workspace defines. Its files are the
index's, so `workspaceIndex.exclude` and the configuration's `exclude` leave
a file out, and with `workspaceIndex.enable: false` there are none.
`fixes.unsafe: false` offers
only the fixes `--fix` applies; `format.enable`, `semanticTokens.enable`,
`navigation.enable` and `help.enable` (hover and signature help) set to
`false` leave the capability unannounced - the last two for when another q
language server already answers those requests. `completion.enable` is the
one that starts off; `true` announces completion.
`callHierarchy.enable` set to `false` leaves the call hierarchy unannounced,
and `graph.enable` does that for `q-lint/graph` and `q-lint/affectedTests`,
which then answer `null`; `inlayHints.enable` and `inferredTypes.enable` do
it for inlay hints when both are `false`, and `codeLens.enable: true` or
`referenceLens.enable: true` announces code lenses. `autoLoad.enable: true`
adds loads to completions, when completion is on.
`suppressions.enable: false` withdraws both "Suppress CODE" Quick Fixes,
`organiseLoads.enable: false` Organise loads and its kind, and
`performanceLints.enable: false` ignores the QV rules as `lint.ignore`
would. `formatChangedLines.enable: true` answers `q-lint/formatChangedLines`.
`functionalForm.enable: false` withdraws the two rewrites between a qSQL
query and its functional form, and `qsqlExplain.enable: false` the query in
words on hover. `versionCheck.enable: false` ignores the QK rules and
`typeLints.enable: false` QT033-QT035, as `lint.ignore` would;
`baseline.enable: false` shows every finding, whatever baseline the
configuration names. `selectionRange.enable: true` announces
`textDocument/selectionRange`; off, an editor keeps its own expansion.
`relatedInformation.enable: true` adds `relatedInformation` to the
diagnostics that point at a second place. `crossFileRefresh.enable: true`
sends `workspace/codeLens/refresh` and `workspace/inlayHint/refresh`, to a
client that declares it takes them, when what the workspace defines
changes, the first also when the names a file reads change while reference
lenses are on, and the second also when a definition's parameters change, as
`workspace/semanticTokens/refresh` is sent for colours. `renameLoads.enable: true` announces `workspace/willRenameFiles` for
`.q`/`.k` files and folders, and answers it with the edits that keep each
load naming what it named - written from the workspace folder or from the
loading file's directory, whichever it was written from - including the
loads of a file that moves, and the name in a `` use`name `` that reaches a
renamed module (`mod2` for `mymod` once mymod/ is mod2/). A load the new path cannot be written in (a
blank after `\l` or in `system "l ..."`, which q has no spelling for, or
anything a file symbol cannot hold) gets no edit, and one
`window/showMessage` lists those lines. `loadPathCompletion.enable: true` completes the
folders and `.q`/`.k` scripts after `\l `, with `/` as a trigger
character; with `completion.enable` off, it announces completion and
answers only on a `\l` line. A request the `/` itself triggered is answered
on a load path only: anywhere else it is q's `over`, and no list of names.
`workspaceIndex.exclude`
holds globs relative to each workspace folder that the index does not read.
The index stops after 20,000 `.q` files or 500,000 directory entries of any
kind, whichever comes first, so a folder opened at `/` cannot stall the
server; past that, a name defined only in a file it did not reach is
reported as undefined in the editor where `qlinter .` would not.
It follows the disk through `workspace/didChangeWatchedFiles`, and asks a
client that registers watchers for three: `**/*.q`, `**/*.toml`, and `**/*`
for a path created or deleted (`kind` 5) - the last because a folder
renamed, moved or deleted is one event for the folder and none for the
files in it, which stands for every `.q` file and configuration it holds.
A baseline, or another file the settings were read from by a name those
miss, is watched by its own pattern too: rooted at its directory for a
client that takes relative patterns, and otherwise as a glob relative to
the workspace folder that holds it.
A value the server cannot read is reported with `window/showMessage` and its
default used.

## What the server does not read

`--exclude`, and the `exclude` and `extend-exclude` of any configuration, do
not hide diagnostics on a document the editor opens. They do decide which
closed files the workspace index reads, as they decide which files
`qlinter .` visits, so a name only an excluded file defines is undefined in
the editor as it is in the terminal, and a file an excluded one loads under
a `\d` stays where the others put it. Everything else a configuration says is
read too: the server finds `qlinter.toml` or `pyproject.toml` above each
document as the command line does, and `--config FILE` replaces that search with the one file,
whose per-file-ignores are then read relative to the directory the server was
started in. `--isolated`, `--profile`, `--select`, `--extend-select` and
`--ignore` apply as they do on the command line. An editor asking
for diagnostics on a file it has open has already decided the file is
interesting, and honouring an exclude list there would show a file with no
findings and no explanation for their absence. Exclusions remain a
batch-linting concern, where the question is which files to visit.
