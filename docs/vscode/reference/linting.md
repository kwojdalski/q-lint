# Linting and editor features: reference

Every lint-side feature, Quick Fix and editing helper, with the setting that switches each. The short version is [features.md](../features.md).

## Features

- **Diagnostics** for what q would refuse, plus likely mistakes and style
  conventions, depending on the profile. A finding's code, in the Problems
  panel and on hover, links to that rule in the
  [rule reference](https://github.com/kwojdalski/q-lint/blob/master/docs/rules.md).
  A duplicate parameter or column links to the first of the two, under the
  problem. `q-lint.relatedInformation.enable`. Open files only, unless
  `q-lint.lint.workspaceScope.enable` asks for every file in the workspace.
- **Quick Fixes** for over forty rules, among them operators and keywords
  from other languages (`==`, `&&`, `+=`, `true`, `return`), invalid string
  escapes, symbols where q wants strings, `f(a;b)` calls, one-row tables,
  dead code, unused locals, comparisons a where phrase groups wrongly, and
  a nested lambda reading its parent's local.
  Those that cannot change a working program also run in bulk with
  `qlinter --fix`; `--unsafe-fixes` adds the rest.
- **Suppress CODE on this line**, a Quick Fix on every finding that writes
  `/ noqa: CODE` after its line, or adds the code to the `noqa` already
  there. It is missing where no such comment would be read as one - a line
  that ends inside a string, a system command, a block comment, a file whose
  brackets do not close - and it is never the preferred fix.
  **Suppress CODE in this file** beside it writes `/ qlinter: noqa: CODE` at
  the top of the file (after a `#!` line), or adds the code to the
  `qlinter: noqa:` line already there; the linter reads that line anywhere
  in the file, at the left margin, and accepts the code on every line.
  `q-lint.suppressions.enable` turns both off.
- **Performance lints**, three rules after Ruff's `PERF`, each checked by
  timing both forms on KDB-X: a where phrase that constrains the partition
  column after another (`where sym=s, date=d` read 85 ms against 5 ms with
  the date first, over 20 date partitions) - **QV001**; `each` over an
  atomic builtin (`abs each x`, 63 ms against under 1 ms on a million
  items) - **QV002**, with a Quick Fix; and `r:r,x` or `r:raze(r;x)` in a
  `do` or `while` body, which copies `r` on every pass and makes the loop
  quadratic where `r,:x` is linear - **QV003**, with a Quick Fix for the
  first form. `q-lint.performanceLints.enable` hides them.
- **Organise Loads** (VS Code's **Organize Imports**, Shift+Alt+O, or
  **q-lint: Organise Loads**): in each run of consecutive `\l` lines, a path
  loaded twice is loaded once, at its first place, and the rest are sorted,
  absolute paths first, then relative ones, with a blank line between. Load
  order is meaning in q - a file can read what an earlier one defined - so
  it runs only when asked, never as a fix, and a run that loads anything but
  a `.q` or `.k` file (`\l db` changes directory) is left alone, as are
  loads a blank line or anything else separates. `source.organizeImports` in
  `editor.codeActionsOnSave` runs it on save (`q-lint.organiseLoads.enable`).
- **Problems dashboard** (**q-lint: Show Problems Dashboard**): a workspace
  folder's findings, as `qlinter --format json` reports them under the
  repository's configuration, counted by rule and by folder, and their count
  over commits. A refresh on a commit whose q files are unchanged adds that
  commit to the trend, kept in the workspace's state; **Lint Earlier
  Commits...** adds the last 5 to 50 from git. Each point is of a commit
  exported with `git archive` to a temporary directory and linted there -
  nothing is checked out, and a q file git ignores (build output) is in the
  counts of the folder but in no point of the trend. A folder below the
  repository's top is linted, at each commit, under the configuration above
  it, as it is in the working tree. It reads files and sends nothing to a q process
  (`q-lint.problemsDashboard.enable`).
- **Format Document** applies the fixes `qlinter --fix` makes - those that
  cannot change a working program - and nothing else: it is not a
  whitespace or layout formatter, and it never applies an editor-only fix.
  The same edit is the code action `source.fixAll.q-lint`, to
  [run on save](#formatting) beside another formatter.
- **Folding** of lambdas, parenthesised lists, bracketed blocks and block
  comments that span lines, read from the brackets and never from one inside
  a string or a comment. See [Folding](#folding) for what that replaces.
- **Expand Selection** by q's structure: from the token out through each
  bracket - its `;`-separated item, its contents, the bracket, a call with
  its name - to the top-level statement. `q-lint.selectionRange.enable`.
- **Continuation indent on Enter**: after a line that leaves a bracket open -
  `f:{[x]`, `select from t where x in (1;2` - the new line is indented, so
  it continues the definition rather than ending it, as a line at column 0
  does in a q script. A bracket in a string, or one closed on the line
  (`f:{a[b[1]]`, up to four deep), leaves the open one open. A comment line is never indented after, a bracket in
  a trailing comment opens nothing, and nothing is ever outdented: a closing
  line cannot tell which bracket it closes, and a `}` at the margin is an
  error. `q-lint.editor.continuationIndent.enable` turns it off without a
  reload.
- **Dotted names as one word**: `.ns.util.f`, `x.y` and `.z.p` are each one
  word to **Add Selection to Next Find Match** (Ctrl/Cmd+D), to the
  highlight of a word's other occurrences and to the word a completion
  replaces, and so is a number (`1.5`, `1e-3`, `2024.01.02`); in `x+.y`
  the words are `x` and `.y`. Double-click and Ctrl/Cmd+Left/Right go by
  `editor.wordSeparators` instead, which an extension cannot switch: to
  have them agree, take the `.` out of it for q,
  ``"[q]": {"editor.wordSeparators": "`~!@#$%^&*()-=+[{]}\\|;:'\",<>/?"}``.
  `q-lint.editor.dottedNames.enable` turns it off without a reload.
- **Comment toggle on a blank line**: **Toggle Line Comment** on a blank
  line of a q or k file writes `/ .` with the `.` selected, so the comment
  typed next replaces it, and toggling back leaves the line blank. VS Code
  alone writes a lone `/ `, which q reads as the opening of a block comment:
  every line below it, to a lone `\` or the end of the file, stops running
  with no error. Only the toggle's own edit is answered: a `/` typed on a
  blank line is left as typed, and so is the toggle with
  `editor.comments.insertSpace` off, which writes that same lone `/`.
  Uncommenting `//` to a lone `/` is answered the same way, with `/.`.
  `q-lint.editor.blankLineComment.enable` turns it off without a reload.
- **q in Markdown**: a fenced block opened with ```` ```q ```` (or `kdb+`,
  or `~~~q`) is coloured with the q grammar in a Markdown editor, and one
  opened with ```` ```k ```` with the k grammar; another language's fence,
  and prose, are Markdown's. It is a grammar injection, which VS Code reads
  at startup and offers no switch for, so it has no setting; the Markdown
  preview colours code with its own highlighter, which this does not reach.
- **Snippets** for the forms q is mostly written in: qSQL (`select`,
  `selectby`, `update`, `updateby`, `exec`, `execby`, `delete`,
  `deletecols`, and the functional `fselect` and `fupdate`), protected
  evaluation (`trap`, `trapn`), the iterators (`each`, `peach`, `eachboth`,
  `eachleft`, `eachright`, `eachprior`), control flow (`cond`, `condn`,
  `if`, `do`, `while`), a function under a qdoc header (`fn`) and a `\d`
  block (`namespace`).
- **Idiom snippets**, in the completion list: the joins (`aj`, `aj0`, `wj`
  and `wj1` with their window, `lj`, `ij`, `uj`), a bucketed `xbar` select,
  the `.z` handlers (`zpg`, `zps`, `zpo`, `zpc`, `zpw`, `zts` with its `\t`,
  `zws`, `zexit`) and a TorQ process skeleton (`torq`: its namespace, a
  setting, `init` calling `.servers.startup` and starting a `.timer.repeat`,
  and the tick it runs). Each is q that parses, and the joins run as
  inserted over tables of the names they default to. They come from a
  completion provider rather than a contributed snippet file, so
  `q-lint.idiomSnippets.enable` can take them out of the list.
- **Temporal hover**: hovering a temporal literal - `2024.01.02D03:04:05`,
  `2024.01.02`, `2024.01m`, `0D01:00`, `09:30:00.000`, `09:30`, a legacy
  `2024.01.02T03:04:05.123`, a null or infinity such as `0Np` or `-0Wd` -
  shows what it converts to: the long or int q holds under it, the
  timestamp, date or month, Unix seconds, milliseconds, microseconds and
  nanoseconds, and ISO 8601 in UTC. A number of 9 digits or more shows it as
  a timestamp of that many nanoseconds since 2000.01.01 (`"p"$`) and as the
  Unix epoch its size suggests (10 digits seconds, 13 milliseconds, and so
  on). **q-lint: Convert Temporal Value** replaces the selection, or the
  literal under the cursor, with the conversion picked. Every value is
  counted in integers, so a conversion read back gives the value it came
  from, to the nanosecond; nulls and infinities convert as q's casts do. A
  datetime is a float in q, so its conversions name its millisecond (KDB-X's
  own `"p"$` can be microseconds off), and only between 1709 and 2290. A
  timestamp outside those years, which KDB-X writes but will not read back
  as a literal, converts to `"p"$` of its long. Nothing is sent to a process
  (`q-lint.temporalHover.enable`).
- **Paste Spreadsheet Data as q Table**: CSV or TSV on the clipboard - as a
  spreadsheet copies cells, quotes and all - is pasted as a `([] ...)`
  literal. Each column is booleans (`true`/`false`), longs, floats, dates,
  timestamps or times when every filled cell reads as one, an empty cell its
  type's null; otherwise symbols, or strings once a cell holds a space. The
  first row is taken for the column names unless it reads as data, and the
  names are made q names (`x y` becomes `x_y`, `count` becomes `count_`).
  Cells are a tab apart where the first row holds one; else a comma or a
  semicolon apart, where the first row holds it and no row has more cells
  than the first; else the text is one column, whose cells may hold commas
  (`Smith, John`, `1,234`).
  Each cell is read as q's `0:` reads the same text with the same type
  letter, so the literal is the table `0:` would load. At most 10,000 rows;
  the message says what was left out (`q-lint.pasteTable.enable`).
- **Paste JSON as q** pastes the clipboard's JSON as the q that gives what
  `.j.k` reads from it: numbers as floats, null as `0n`, an object as a
  dictionary from symbols, an array of objects with the same keys as a
  table. **Copy Value as JSON** sends the selection, or the statement at the
  cursor, to the connected process as `.j.j value "..."` and copies the JSON
  it answers; a selection of several statements runs each in turn, as Run
  Selection does, and copies the last one's value. It goes as a query does,
  so the read-only guard holds one that would change a guarded process
  (`q-lint.jsonConversion.enable`).
- **Show Help for q Builtin** opens a page beside the editor for the
  builtin under the cursor, or one picked from the list: its syntax, what it
  gives, examples with their results, related builtins as links to their own
  pages, and its page in the KX reference. It works offline. The syntax and
  summary are the language server's hover; the examples and the cheat sheet
  below are written for q-lint, and the tests run every one on a real q
  (`q-lint.helpPages.enable`).
- **Runnable examples**: hovering a builtin that has examples adds them to
  the hover, each with **Try it**, which runs it on the connected process as
  a query from the editor - the result where a query's goes, the read-only
  guard asking first if an example would change a guarded process. Nothing
  is sent until Try it is clicked. The help page has the same links
  (`q-lint.tryExamples.enable`).
- **q Cheat Sheet**, a view in the q-lint panel: iterators, joins, temporal
  casts and attributes, each a row that inserts its form at the cursor when
  chosen, its tooltip an example and what it gives
  (`q-lint.cheatSheet.enable`).
- **Syntax colouring** from a TextMate grammar, plus semantic tokens: a
  function is coloured wherever it is called, even when another `.q` file in
  the workspace defines it, and a parameter wherever its body reads it.
  Unused parameters and locals are faded.
- **`.k` and `.quke` files are coloured, not linted.** A `.k` file is k, the
  language q is written in: comments, strings, symbols, numbers and temporal
  literals, the adverbs `' / \ ': /: \:` and `\` system commands. A `.quke`
  file is a [qcumber](https://code.kx.com/developer/qcumber/) spec:
  `feature`, `should`, `expect`, `bench` and the other keywords as
  structure, and the code under each block coloured as q. The linter has
  nothing true to say about either - k is not q, and a spec is not a script
  q loads - so only `.q` files reach the server, and opening one of these
  starts nothing.
- **Navigation**: the outline and breadcrumbs, **Go to Symbol in Workspace**,
  **Go to Definition** and **Find All References** across the workspace's
  `.q` files, and occurrence highlights that tell a write from a read. A
  name is resolved as q resolves it under the `\d` context in force,
  including in a file another loads under a context. A name several
  scripts assign goes first to the current file's own assignment, then to
  those in files it loads; the outline groups names by namespace, a group
  for each place a namespace is written; and Go to
  Definition on the path in `\l path/file.q` opens that file - and the path
  is a link too, Ctrl/Cmd+click to open it, in `\l`, `system "l ..."` and a
  file symbol `` `:lib/x.q `` alike (`q-lint.documentLinks.enable`). A path
  that reaches no file, or a directory, is no link. Renaming or moving a
  `.q` file or a folder in the Explorer rewrites the load paths that name
  it, each from the base it was written against, and a moved file's own
  (`q-lint.renameLoads.enable`) - but not into a load q cannot read: a new
  name with a blank in it has no spelling after `\l`, so those lines are
  left and a message lists them; and after `\l ` the folders and `.q`/`.k`
  scripts complete, from the file's directory and the workspace folder
  (`q-lint.loadPathCompletion.enable`). What only
  running the code would tell - a name built at run time, `value "..."`,
  another process - is not found.
- **Rename Symbol** (F2) for a lambda's parameters and locals, and for a
  global across the workspace: every place Find All References lists, under
  the `\d` context each file is in, is rewritten - `add` under `\d .lib` and
  `.lib.add` elsewhere both become `plus`. Only the last part of a name is
  renamed (type `plus` or `.lib.plus`, not a name in another namespace).
  A dotted read through the global is rewritten with it: the `ta` of `ta.c`
  for a table `ta`, the `.cfg` of `.cfg.port`. Where such a read may be
  something else - `ta.c` inside a qSQL phrase - the rename is refused and
  names the line, rather than rewrite some uses and not others. A symbol is
  rewritten where q takes a global by its name: `` update .. from `t ``,
  `@[`t;..]`, `?[`t;..]`, `` `c xkey `t ``, `` get `t ``, `` `t insert .. ``
  and their neighbours. A symbol of the name anywhere else
  (`` `t in tables[] ``, one of a list) may be the name or only a symbol,
  so it refuses the rename too; Find All References lists it.
  It is refused, with the reason, for a name q reserves or one in a
  one-letter namespace (`.z.pg`, `.q.f`), a name no workspace file assigns,
  a new name that is not one q takes, is already assigned, or is a
  parameter or local of a lambda that reads the global bare. A name reached
  through a string (`value "f[]"`), built at run time or sent by another
  process is not seen and keeps its old name: preview the rename
  (Shift+Enter) when that matters. `q-lint.rename.enable` turns renaming off
  and leaves the rest of navigation on.
- **Generate qDoc**, a refactoring in the lightbulb and **Refactor...**
  menu inside a top-level function: it writes `/ @param` for each
  parameter - the signature's, or the `x`, `y` and `z` the body reads - and
  `/ @return` directly above the definition, below any description already
  there, for the descriptions to be typed after. Not offered when the
  comment above has an `@param` or `@return` already
  (`q-lint.generateQdoc.enable`).
- **Extract Function**, in the lightbulb and **Refactor...** menu over a
  selection: the selection becomes a lambda defined directly above the
  top-level statement it is in, under the same `\d`, taking the parameters
  and locals of the lambda around it that it reads, and the selection a
  call to it - `b*2` in `f:{[a;b] a+b*2}` becomes `extracted:{[b] b*2}` and
  `f:{[a;b] a+extracted[b]}`. Only a selection q reads as one value is
  rewritten: a whole term anywhere, or everything to the end of its
  expression (q reads right to left, so `y*z` of `x+y*z` is one and `x+y`
  is not). One that assigns, returns, names `.z.s`, sits in a qSQL phrase
  or cuts a name, string or list is refused, and **Refactor...** says why.
  `q-lint.extractFunction.enable` turns it off.
- **Lay out qSQL query on aligned lines**, in the lightbulb and
  **Refactor...** menu inside a `select`, `exec`, `update` or `delete`:
  each clause goes on its own line, with `by`, `from` and `where`
  right-aligned under the first word, and a clause's columns or
  constraints one per line when they do not fit in
  `q-lint.qsqlLayout.lineLength` (80):

  ```q
  r:select n:count i, px:avg px
        by sym
      from trade
     where date=.z.d,
           size>100
  ```

  Only blanks change: a newline goes before `by`, `from` and the `where`
  after `from`, and after a comma that separates two items. A query where
  that could change what q reads is left as it is: one with a comment in
  it, one already broken somewhere else, a `where` phrase holding another
  query unbracketed, or a `\t` line. Every case in the tests was loaded
  before and after into KDB-X and PeachQ and gave the same result. Format
  Document lays out every query longer than the line length too, but only
  with `q-lint.qsqlLayout.onFormat` on (see [Formatting](#formatting)).
  `q-lint.qsqlLayout.enable` turns it off.
- **Hover** on a name the workspace defines shows its parameters, the
  comment written above its definition and the file it is in; on a word of
  q itself - `ssr`, `select`, `.z.p`, `.Q.s`, `.h.hy`, or a glyph such as
  `#` or `/:` - how it is written, what it gives, and a link to its page in
  the KX reference.
- **Signature help** inside `name[` (or `name [`): the parameters, with the
  one being written marked, for a workspace function, an alias or projection
  of one - showing the slots it leaves open - or a q function called with
  brackets. Past the last parameter none is marked, and it says the call has
  too many arguments.
- **Inlay hints** for parameter names: in `rate[px;10 20]`, `qty:` is drawn
  before `10 20` when the workspace defines `rate:{[px;qty] ...}`, whether
  the call is qualified or bare under the `\d` in force. Only for a bracketed
  call to a function whose every definition declares the same signature -
  not `x`, `y` and `z`, which say nothing, nor two definitions that
  disagree. Not at an empty slot of a projection, past the last parameter,
  or where the argument is already the parameter's name.
  `q-lint.inlayHints.enable` turns them off, and VS Code's
  `editor.inlayHints.enabled` can show them only while a key is held.
- **Inferred types** of a lambda's locals, on hover and as an inlay hint
  after the value of the first assignment: `a:1 2 3 long list`, and a hover
  on `a` says `long list`, type `7h`. Only where every assignment of the
  local is a literal - a number or vector of them, a boolean, a byte, a
  string, symbols, a date or time, a lambda, `()` - and all give the same
  type, so the type is the one q's `type` gives (each is checked against
  KDB-X in the tests). An expression (even `1+2`), a parameter, an amend
  (`a+:1`) or two literals of different types show nothing rather than a
  guess. `q-lint.inferredTypes.enable` turns both off.
- **Argument slot highlight**: inside `f[a;b;c]`, the argument the cursor is
  in is highlighted, and the parameter it is passed as is drawn before it -
  `b:` - for a workspace function or a q one, unless a parameter inlay hint
  already draws it there (signature help still marks it too). Only the
  language server is asked. `q-lint.argumentSlot.enable` turns it off.
- **Reference counts** above each top-level function: `3 references`, the
  places the workspace's `.q` files read it, as Find All References lists
  them without the assignments. Click it to see them in place.
  `q-lint.referenceLens.enable` turns them off. The counts and the inlay
  hints of every open file are redrawn when another file changes what they
  show; `q-lint.crossFileRefresh.enable` turns that off.
- **Completion**, when turned on with `q-lint.completion.enable`: a lambda's
  parameters and locals first, then the names the workspace defines, spelled
  as the `\d` context in force reads them, then q's own words. It does not
  know a table's columns or anything only a running process holds.
- **Auto-load on completion**, with `q-lint.autoLoad.enable` on as well (off
  by default): completing a name that one other workspace file defines, and
  that nothing the file can already see defines, also writes the `\l` that
  loads that file when the item is accepted - the item says `adds \l
  lib/util.q`. "Can already see" is the file, what it loads, directly or
  through another, and what a file that loads it also loads, so a load
  already there is never added twice. The line goes after the last `\l`
  above the cursor and above the first `\d`, so the loads keep their
  order; with none, after a leading comment block. The path is written
  from the workspace folder, or from the file's own directory, whichever
  reaches the file. A name two files define gets no load: which to load is
  your call.
- **Call hierarchy** (**Show Call Hierarchy**, **Peek Call Hierarchy**) on a
  global function: the definitions and files that name it, and the workspace
  functions its own definition names. It is read from the names, so a
  function passed as a value (`f each x`) counts as called, and one called
  through a string or from another process is not listed. A name at a
  script's top level is listed under the file.
- **q Dependencies**, a view in the Explorer: the files the active q file
  depends on - it loads them or reads a name they define - and the files
  depending on it, as `qlinter analyze graph` prints them. It also lists the
  lines where the file reaches a name computed at run time, which the graph
  cannot follow. Choosing a row opens the file. It follows the active editor
  and is redrawn after a save; the button in its title redraws it now.
  **q-lint: Show Dependencies** opens it.
- **q-lint: List Affected Tests**: the test files that reach a q file changed
  against git `HEAD` (uncommitted and untracked files, and buffers not yet
  saved), each with the changes it reaches. Choosing one opens it. It lists
  and never runs anything: running them is your test runner's job. A test
  file is a `.q` file named `test_*` or `*_test`, or under a `test` or
  `tests` directory. A changed file that was deleted or is excluded from
  the index cannot be followed, and the list says how many were.

### Language and linter tools

Each has its own switch, listed in [Settings](settings.md#settings) and
[Language tools settings](settings.md#language-tools-settings).

- **Rewrite qSQL Query in Functional Form** and **Rewrite Functional Form
  as qSQL**, in the lightbulb and **Refactor...** menu and the palette:
  `select n:count i by sym from t where px>2` becomes
  `?[t;enlist (>;`px;2);(enlist`sym)!enlist `sym;(enlist`n)!enlist (count;`i)]`
  and back. Each column, constraint and grouping is written as the tree
  q's `parse` gives - a name as a symbol, a symbol literal enlisted, a query
  in parentheses inside another as its own tree (``(?;`u;();();enlist `c)``) -
  and an unnamed column gets the name q would give it. Read back, an
  `enlist` over a string, a vector or a list is q's quote, and is written as
  that constant (`enlist "abc"` is `"abc"`, where `enlist 7` stays a list). What the rewrite cannot read
  (an adverb, a projection, `select[n]`, a glyph used as a monad) is refused,
  and so is a functional form with no qSQL - one whose column is named with
  a word of q's own (`` `count ``, `` `select ``), which qSQL reads as that
  word - and **Refactor...** says why. Every case in the tests was run both ways on
  KDB-X and PeachQ and compared with `~`. `q-lint.functionalForm.enable`.
- **The qSQL explainer**: hover over a query's `select`, `exec`, `update` or
  `delete` (or a functional form's `?`/`!`) to read it in words - what it
  reads, which rows it keeps (each `where` condition only on the rows the
  ones before kept), how it groups and what it returns, and for `update` or
  `delete` whether it changes the table in place (`` from `t ``) or returns
  a copy. **q-lint: Explain qSQL Query** opens the words beside the editor.
  Deterministic and offline; no model is involved. `q-lint.qsqlExplain.enable`.
- **q-lint: Explain q Error**: what a q error means, its likely causes and,
  from the backtrace of the last query that failed, the operation that
  failed (`c:b+`x;` in `mid`, at `+`). It explains the selected text, the
  last query when it failed (not once a later one has answered), or an
  error typed in; a problem whose message names a q
  error (`'type`, `'length`, ...) gets a Quick Fix that explains it. A
  message of several words is one the code signalled, and is said to be;
  only a single name is taken for one q could not find. KDB-X's module
  loader's own - `'cycle`, `'notfound: mymod` and `'no export: <file>`, from
  `use` - are explained as what they are. The
  catalogue is offline; each example in it was run on KDB-X and PeachQ, and
  the few from the KX reference alone are marked so. `q-lint.errorExplain.enable`.
- **The q version check**: name a release in a folder's `qlinter.toml` -
  `target-version = "4.0"` (`3.6`, `4.0`, `4.1` or `kdbx`) - and q-lint
  reports what does not run there: a dictionary literal, a pattern
  assignment or a typed parameter before 4.1, `.Q.Xf` on 4.1 and later
  (QK001-QK003, QK005). `q-lint.versionCheck.enable`.
- **A lint baseline**: **q-lint: Write Lint Baseline** writes today's
  findings to `qlinter-baseline.json` in the folder - it says how many and
  asks first, and again before it replaces one - and offers to add
  `baseline = "qlinter-baseline.json"` to `qlinter.toml`. From then on the
  editor and `qlinter` show only the findings that are not in it; a finding
  stays matched when lines move above it. `q-lint.baseline.enable`.
- **q-lint: Show Dead Code Report**: the functions defined in the workspace
  that nothing in the workspace reads, linked to each definition. A name
  spelled in a symbol or a string counts as read, and `.z` handlers and
  tests are never listed; the report says how many places reach a name by a
  value built at run time, which it cannot see. With
  `q-lint.deadCode.checkProcess` on it also asks the active process, in one
  read-only query, which of them a function it holds names: the lambdas of
  every namespace, and those inside a projection, a composition or a small
  list or dictionary (a table of handlers). `q-lint.deadCode.enable`.
- **q Namespaces**, a view in the Explorer: every global the workspace
  defines, grouped by namespace, each opening its definition. It reads the
  language server's index when shown, after a save and on Refresh.
  `q-lint.namespaceTree.enable`.
- **Run affected tests on save**, off by default: on saving a q file, the
  language server finds the functions the save changed and the tests that
  reach them through the call graph, and the Test Explorer runs those tests
  only, on the active connection (a production process is confirmed first).
  `q-lint.testing.runAffectedOnSave.enable`.
- **Type lints** (style profile): a local every assignment of which is a
  literal of one type is judged where it is read - a symbol compared with a
  string or a number (QT033) or used in arithmetic (QT035), both 'type in q,
  and two lists of different types joined (QT034), which makes a general
  list. A lambda of more than 64 locals is not read. `q-lint.typeLints.enable`.
- **The SQL tab for KDB-X**: **q-lint: New SQL Query for Process** opens a
  `.sql` editor bound to a process, with completion from its tables and
  columns (read once, when it opens); **q-lint: Run SQL** (the Run button in the editor's title) sends
  the selection or the editor to KDB-X's SQL engine, `.s.e`, loading it
  (`\l s.k_`) where the process has none, and shows the result as a query's.
  SQL that changes data (`INSERT`, `UPDATE`, `DELETE`, `CREATE`, `DROP`,
  ... anywhere outside comments and quoted text) and the engine's load are
  confirmed first on a process the read-only guard guards - the process the
  query goes to: the editor's binding, else the active connection. With
  neither, such SQL is not sent. PeachQ's own `.s.e` needs DuckDB.
  `q-lint.sql.enable`.

## Formatting

q-lint does not make itself the default formatter. To use it for q files, and
to apply its safe fixes on every save, add this to your `settings.json`:

```json
"[q]": {"editor.defaultFormatter": "wojdalski.q-lint", "editor.formatOnSave": true}
```

Leave out `editor.formatOnSave` to format only when you ask (**Format
Document**). A file with nothing to fix, or whose brackets or strings do not
close, is left as it is.

To apply the same fixes on save without making q-lint the formatter - where
another extension formats q, or nothing should - ask for its fix-all code
action instead:

```json
"[q]": {"editor.codeActionsOnSave": {"source.fixAll.q-lint": "explicit"}}
```

`"source.fixAll": "explicit"` runs it too, with every other extension's.
`q-lint.format.enable` does not turn this off: it says whether q-lint is a
formatter, and this runs only where you list it.

To fix only what you changed - Black's and Ruff's format-modified - turn on
`q-lint.formatChangedLines.enable` instead of `editor.formatOnSave`: on each
save of a q file, the lines it changed against git `HEAD` are worked out
(a file git does not track, or a repository with no commit, is all new),
and the same safe fixes are made for the findings on those lines only. A
finding on an unchanged line is left as it is. Outside a git repository
the save changes nothing. **q-lint: Format Changed Lines** makes the same
edit without saving.

Format Document changes no layout unless you ask it to. With
`q-lint.qsqlLayout.onFormat` on, it also splits each qSQL query longer than
`q-lint.qsqlLayout.lineLength` a clause to a line, as **Lay out qSQL query
on aligned lines** does; a query already laid out, or short enough, is left
as it is, so formatting twice changes nothing. The fix-all action never
lays a query out.

## Folding

A lambda, a parenthesised list, a bracketed block (`if[...]`, `$[...]`, an
argument list) and a block comment each fold from the line they open on to
the line they close on. A closing bracket with more code after it on its
line keeps that line in view.

VS Code folds by indentation until a language server says it folds, and by
the server's ranges after. So a statement continued over indented lines with
no bracket open - a long qSQL `select`, say - folded before and does not
now, and while a bracket is unclosed nothing folds. To have the indentation
folding back for q:

```json
"[q]": {"editor.foldingStrategy": "indentation"}
```

## Repository settings

A `qlinter.toml` at the repository root (or `[tool.qlinter]` in
`pyproject.toml`) sets the profile, the rules and the exclusions for every
file beneath it, the way Ruff's configuration does; editing it re-lints the
open files. See the [configuration
docs](https://github.com/kwojdalski/q-lint#configuration).

With [Even Better TOML](https://marketplace.visualstudio.com/items?itemName=tamasfe.even-better-toml)
installed, `qlinter.toml` and `.qlinter.toml` get completion and validation
from the JSON Schema this extension contributes (`schemas/qlinter.schema.json`):
a key, rule option or severity qlinter would refuse is underlined as you type.
The schema is a static file another extension reads; q-lint itself runs and
sends nothing for it. A `pyproject.toml` `[tool.qlinter]` table is not
covered.
