# Processes and discovery: reference

Adding, tagging, importing and connecting to processes, discovery servers, shared lists, credentials and timeouts. The short version is [queries.md](../queries.md) and [processes.md](../processes.md).

The **q-lint** panel in the activity bar holds four views: Processes,
Process Explorer, Query History, and Help and Feedback.

New to it? **q-lint: Get Started** opens the walkthrough, also listed on
VS Code's Welcome page: see a lint finding, add a process, connect and run
a query, open the Process Explorer, switch to the grid, and try a notebook.
Each step's button runs the real command, and the step is ticked once you
have done it.

**Processes** lists the q processes you add, grouped by tag. Tags `prod`
(or `prd`), `uat` and `dev` are coloured red, blue and green, and
`q-lint.processes.tagColors` colours any tag, or overrides those. A process
takes its most cautious tag's colour: red, orange, yellow, blue, purple,
then green. Click a process to connect; the status bar shows the connection,
and clicking it switches. The commands:
- **Add**, **Edit** and **Delete Process**, and **Tag Process**. Add and
  Edit ask for a label, host and port; **TLS**, yes or no (yes for a process
  started with `-E 1` or `-E 2`; Edit offers the current choice first, so
  Enter keeps it); then authentication: a user, and, when there is one, that
  user's password. The password is kept in VS Code's SecretStorage, never in
  settings or in an export; on Edit, an empty password keeps the stored one,
  and clearing the user forgets it. Last come the tags.
- **Edit Tag Color**, on a tag row: one of the chart colours, or `default`
  to go back to the built-in colour (or none). It is written to your user
  settings, as the process list is kept per user and the colour should follow
  the tag into every workspace - unless the workspace settings already set
  `q-lint.processes.tagColors`, which would hide a user-level change, and
  then it is written there.
- **Connect to Process**, which also takes a process's label as an
  argument for a keybinding, and **Disconnect**.
- **Import** and **Export Processes**: a JSON file holding
  `{"processes": [{"label", "host", "port", "user"?, "tags"?, "tls"?}]}`,
  and any of `init`, `initFile`, `ssh`, `gateway`, `evaluation` and `launch` (below).
  A stored password is never exported; an export of processes with a
  connect script, credential command or launch definition, any of which
  may hold a secret, asks first and can leave those out.
  An import replaces processes of the same label, adds the rest, and says
  which entries it skipped. One that would take away a process's TLS, SSH
  tunnel or a tag the read-only guard guards is asked about first. A process
  it moves to another host, port or user, or reaches another way (TLS or a
  tunnel changed), forgets its stored password, so that is never sent to
  the new one.
- **Set Connect Script**, on a process row: q code, or a q file, run on
  the process at every connect - the first, a reconnect after an abort, and
  an automatic reconnect - before any query is sent, as a query runs it
  (as plain strings on a process evaluated directly). Use it to load helpers,
  set `\d`, or open handles a session needs. A file chosen inside the
  workspace folder is kept relative to it, and is read again at each
  connect; a leading `~` is your home directory. A script that fails, or a
  file that cannot be read, is said in a warning and the output, and the
  connection is kept. On a process tagged `prod` it asks first. It is kept
  in the process list, and exported with it as `init` (code) or `initFile`;
  an import that brings a script new to a process asks whether to keep it,
  and a discovery server's list never brings one.
  `q-lint.connection.connectScript.enable` off runs no script and hides
  the command; the scripts stay in the list.
- **Set SSH Tunnel**, on a process row: a jump host the process is
  reached through, as you would type it for ssh (`bastion`, `me@bastion`,
  `me@bastion:2222`). Each connect starts the system `ssh` as
  `ssh -N -L 127.0.0.1:<free port>:<host>:<port> -- <jump host>` and
  connects to that local port; the host and port are the process's as the
  jump host sees them. ssh runs in batch mode, so it never asks for a
  password or a passphrase: it uses your agent and `~/.ssh/config`
  (`ProxyJump`, `IdentityFile`, a host alias), and q-lint keeps nothing.
  When ssh cannot open the tunnel, the error says what ssh said. The tunnel
  closes when the connection does, and the connection when ssh exits. It is
  kept in the process list and exported as `ssh`; a discovery server's list
  never brings one. `q-lint.connection.sshTunnel.enable` off hides the
  command, closes a connection through a tunnel, and refuses to connect to
  such a process rather than trying its host directly.
- **Set Gateway Server Types**, on a process row: marks the process as a
  TorQ gateway, with the server types its queries go to (`rdb hdb`); empty
  unmarks it. See **TorQ gateways** below.
- **Set Process Evaluation**, on a process row: `direct`, `wrapped`, or
  follow `q-lint.query.unwrapped` (the default). Kept in the process list as
  `"evaluation": "direct"`. Use `direct` for a process that refuses
  q-lint's lambda - TorQ with permissions on, where `.pm` rejects
  `{[s;rows;size] ...}` - and leave the rest wrapped. See **Toggle Unwrapped
  Query** below for what direct evaluation costs.
- **Start Process** and **Stop Process**, on a process row, and **Set
  Launch Definition**: start a q or TorQ process on this machine from its
  launch definition - a program (empty: `q-lint.terminal.qBinary`), a script
  and arguments, asked for in turn - run as
  `<program> <script> -p <port> <arguments>` in the workspace folder, with
  `-p` left out when the arguments set it. Its output goes to an output
  channel of its own, `q: <label>`, which shows the command line first and
  how it ended last; the row says `running` while it is. Only a process
  whose host is this machine is started, never one whose port something
  already listens on, and **Stop Process** stops only what was started from
  here: SIGTERM, then SIGKILL after 3 seconds. Everything started is stopped
  when VS Code closes. In a process file a definition is `launch`, with
  `cwd` and `env` too; a TorQ process, for instance:
  `{"launch": {"script": "torq.q", "args": ["-proctype", "rdb", "-procname",
  "rdb1", "-load", "code/processes/rdb.q"], "cwd": "~/torq", "env":
  {"KDBCODE": "code", "KDBCONFIG": "config"}}}`. A discovery server's list
  never brings one. `q-lint.processes.launcher.enable` off hides the three
  commands and stops what was started.
- **Open Log File...**, in the palette and on a `.log`, `.out` or `.err`
  file in the Explorer: one or more q or TorQ logs on this machine in a
  read-only editor, each entry coloured by its level - ERROR and WARN lines
  whole, INFO's level word, DEBUG dimmed - and followed as the file grows
  (**Follow or Pause Log**, in the editor's title bar). It reads TorQ's
  lines as `.lg.format` writes them
  (`time|host|proctype|proc|LEVEL|id|message`), its `-jsonlogs` lines and
  its usage logs (a call whose status is `e` is an error), and plain q
  output: q's own errors (`'type`, with KDB-X's timestamp or without) with
  the indented backtrace after them, and a timestamp and a level word
  (`ERROR`, `WARN`, `INFO`, `DEBUG` and their short forms, in capitals or
  as `[error]` or `level=error`) near the start of a line. An indented line
  continues the entry above it. **Filter Log by Level...**, **by
  Process...**, **by Time...** (a time of day, which applies to every day
  in the log, or a date and time) and **by Text...** narrow the view, and
  **Clear Log Filters** undoes them; the status bar shows the filter. A
  keybinding can give a filter command its value as the argument:
  `["ERROR", "WARN"]`, `["rdb1"]`, `{"from": "09:30", "to": "16:00"}` or the
  text. Files
  are read a piece at a time - a 97 MB TorQ usage log takes about a third
  of a second - and only the last `q-lint.processes.logViewer.maxLines`
  entries that pass the filter are kept, so a new filter reads the files
  again. Several files open as one view, merged by time, with a line that
  names no process marked with its file's (`out_rdb1_..._.log` is `rdb1`).
  A line shows once it ends, and a file truncated or rotated is read again
  from its start. Nothing is sent to any process.
  `q-lint.processes.logViewer.enable` off hides the commands and stops
  following.
- **Insert Active Connection Label**, at the cursor.
- **Copy Label for Agent Query**, on a process row: the label an agent's
  query names the process by (`server/label` for a discovered one).

**Discovery servers** list processes so a desk's need not be typed in by
hand. A discovery server is a URL that answers a `GET` with the same JSON as
an import: a list of processes, or `{"processes": [...]}`. Its processes are
shown under it, in a **Discovery Servers** group at the bottom of the view,
and connect like any other. They are kept in memory only, never saved to
disk. The commands:
- **Add**, **Edit** and **Delete Discovery Server**: a label and a URL, and
  an optional auth header kept in VS Code's secret storage. It is sent as
  `Authorization` (`Bearer <token>`, `Basic <base64>`), or, written as
  `Name: value`, under its own name. **Add Discovery Server** also takes
  `{"label", "url", "secret"?}` as an argument, and **Edit** a server's
  label and those fields.
- **Reload Discovery Server**: fetch it now; given no server - from the
  view's menu or the palette - fetch them all. Each is also fetched when it
  is added or edited, and at startup and every
  `q-lint.discovery.refreshInterval` minutes unless that is `0`.
- **Download Processes**: save a server's processes to the list, with the
  password given when connecting to any of them. One whose label a saved
  process has is skipped and named, never replaced.
- **Remove Processes**: drop a server's processes from the view. The
  periodic fetch leaves it alone until it is reloaded.

A fetch waits 10 seconds at most, and takes only a 2xx `application/json`
answer of 5 MB or less, read as UTF-8 or the charset it names. It follows
up to 20 redirects, and sends the auth header only to the server's own
origin. Why one failed - no answer, a status, the wrong
content type, too large, not JSON - shows under the server's row, as do the
entries it skipped and why; nothing pops up. A server that fails after it
has listed keeps the processes it last listed, under the failure, until a
fetch answers: one refresh that fails is no word that they are gone.

A discovered process may share a label with a saved one, or with one another
server lists. Its row shows its own label, but once connected it is
`server/label` - in the status bar, the query history, and **Connect to
Process**'s argument - so the two are never taken for each other. A bare
label names a saved process first, then a discovered one if only one server
lists it. A discovered process with a `user` asks for its password on the
first connect, and keeps it in secret storage under `server/label`; one
that fails to connect is forgotten, and asked for again on the next, and
so are those of a server's processes when it is deleted or its URL or label
changed.

**The shared process list.** A `.qlint/processes.json` in the workspace
folder - the same JSON as an import, committed with the code - lists a
team's processes for everyone who opens the repository. Its processes are
shown in a **Workspace: .qlint/processes.json** group after the saved ones,
read again whenever the file is created, changed or deleted, and connect
as a discovered process does: once connected one is `.qlint/label`, and one
with a `user` asks for its password on the first connect and keeps it in
secret storage, forgetting it when the file moves the process to another
host, port or user. The file never holds a secret: a `password`, `secret`,
`token` or similar field is ignored, a warning names the processes that
held one, and a note under the group says so. Its connect scripts, SSH jump
hosts and launch definitions are read only in a trusted workspace; in a
restricted one they are left out and a note says so. A file that is not
JSON shows why under the group. **Add to Shared Process List**, on a saved
process row, writes the process there (creating the file), replacing an
entry of its label: its address, user, tags, SSH jump host and settings,
never its password. A connect script, credential command or launch
definition is shown first, and shared only if you say so.
`q-lint.processes.shared.enable` off stops reading the file,
removes the group, closes a connection to one of its processes, and hides
the command.

**Add Many Processes...**, on the Processes view's title menu, opens a form
to paste processes into: a line each, `host:port[:label[:tags]]` (an IPv6
host in brackets, `[::1]:5000:local`), or CSV whose header row names
`host`, `port` and any of `label`, `tags`, `user` and `tls`. As you type, a
table under it shows what each line gives - a process, why not, or a
duplicate - and **Add** adds the processes, after the saved ones. A label
already in the list, or on an earlier line, is skipped; one at the address
of a saved process is added, and the table says which. A label left out is
`host:port`. No password is read from what is pasted (a `password` column
is ignored and masked in the table): each is asked for on the first
connect. `q-lint.processes.bulkAdd.enable` off hides the command.

**Import Servers from qStudio...** and **Import Connections from KX
Extension...**, on the Processes view's title menu, bring in the
processes another tool knows. From qStudio: the text its **Copy Server
List** puts on the clipboard (`name@host:port:user`, a folder before a `/`
taken as a tag), its `<serverlist>` XML, or the preferences it keeps them in
(on Linux `~/.java/.userPrefs/com/timestored/qstudio/prefs.xml`, offered
when it is there); only kdb servers are taken. From KX's kdb extension: its
`kdb.servers` in your settings, with `kdb.labelsConnectionMap`'s labels as
tags, or a file its **Export Connections** wrote; kdb Insights connections
are left out. A KX label or a qStudio folder of several words, or of
several folder levels, is one tag, its words joined by `-`: `Non Prod` is
`non-prod`, which the read-only guard does not guard. A word the guard does
guard stays a tag of its own beside it, at any folder level, unless `non`
or `not` stands right before it: `Prod EU`, `Prod-EU/London` and `Pre Prod`
are each tagged `prod` too, and guarded. You are shown what will be added and asked first. A label
already in the list is kept as it is, and no password is ever imported,
even where the source holds one: each is asked for on the first connect.
`q-lint.processes.importOther.enable` off hides both commands.

**Set Credential Command**, on a saved process, gives it a command run in
a shell at each connect, whose output is the user and password sent in the
handshake - for a Kerberos ticket, a vault or a token service. It prints a
JSON object with `password` (or `token`) and optionally `user` (or
`username`), or a line: the password when the process has a user, else
`user:password`, else the password alone. It runs in the workspace folder
(or your home), with `QLINT_PROCESS_LABEL`, `QLINT_PROCESS_HOST`,
`QLINT_PROCESS_PORT` and `QLINT_PROCESS_USER` set, and is given 30 seconds.
What it prints is used for that one connect and kept nowhere - not in
secret storage, settings, the process list or a log - and a failure says
only how it ended (its exit code, or the timeout), never its output. The
command itself is kept with the process, like a launch definition, and in
a shared `.qlint/processes.json` it is read only in a trusted workspace.
`q-lint.connection.credentialCommand.enable` off hides the command, and
processes connect with their stored password instead.

**Environment colour.** With `q-lint.processes.environmentColor.enable` on
(off by default, as it recolours the window), while the connected process
carries a coloured tag a status bar item names the tag in its colour -
production red and `uat` amber unless
`q-lint.processes.environmentColor.colors` says otherwise (`red`, `amber`,
`yellow`, `purple`, `blue`, `green` or `#rrggbb` per tag) - and each q
editor has a border of it down its left side. A process with tags of two
colours takes the most cautious. VS Code lets a status bar item have only
an error (red) or warning (amber, yellow) background, so the other colours
colour its text. The title bar is left as your theme draws it: colouring it
would mean writing `workbench.colorCustomizations` into your settings,
which q-lint does not do. Nothing is sent to the process.

**Set Process Timeout**, on a saved process, gives queries on it a timeout
of their own, in seconds, over `q-lint.query.timeout`: when it passes, the
query's connection is dropped as **Abort Current Query** drops it, the
history records a timeout, and the message names the process's timeout.
It holds as well for every other call q-lint sends on the active
connection - Benchmark, Join Assistant, Explain aj Match, Edit System
Setting, async sends, notebook cells, test runs - which is dropped the
same way, and for the reads over a connection of their own (Diff
Function, Find in Processes, a schema migration's other side), whose
connection is closed; each says it timed out. `q-lint.query.timeout`
still applies only to queries. Empty goes back to `q-lint.query.timeout`. **Interrupt Query on Local
Process**, in the palette while connected, stops the running query on a
process started from the Processes view (**Start Process**) by sending it
SIGINT: q ends the query with `'stop` and the connection stays, ready for
the next query, where Abort can only stop waiting and reconnect. For any
other process it says so and sends nothing, and on Windows, where a
signal ends the process, it sends nothing at all. Their switches are
`q-lint.query.processTimeout.enable` and `q-lint.query.cancelLocal.enable`.

**Run Query Asynchronously**, in a q editor's context menu, sends the
selection or the statement at the cursor as an async message: the command
returns at once, the connection stays free for other queries (which the
process runs after it, one message at a time), and when the process is done
the result opens in the result panel - a table as a grid, any other value as
its lines - and goes into Query History. The query is wrapped in a lambda
that shapes the value as a grid query does and sends it back on your handle
(`neg[.z.w]`); nothing is kept on the process. It is read by the read-only
guard first, as any query is. While results are due, the status bar counts
them; **Show Pending Async Queries** lists them and can forget one (q runs
it to the end anyway: it cannot cancel a running query). A connection that
closes takes its pending results with it, and says so.
`q-lint.query.async.enable` off hides both commands and drops what is
pending.

**Copy Query Link**, in a q editor's context menu, copies a link to the
selection or the statement at the cursor, aimed at a process by its label
(the file's process, else the connected one, else one you pick):
`vscode://wojdalski.q-lint/query?process=...&code=...`, both in base64url,
placeholders left as written. Opening the link - from chat, a ticket, a
wiki - opens the query in a new q editor bound to *your* process of that
label, and asks before running it; run, it goes as a query from that
editor goes, its placeholders asked for and read by the read-only guard. A label not in your Processes
list opens the query unbound and runs nothing. Nothing in the link is a
password. `q-lint.query.links.enable` off hides the command and stops
opening links.

**Scheduled exports.** With `q-lint.export.schedule.enable` on (off by
default, as it runs queries on its own), **Add Scheduled Export...** (on
the Saved Queries view's title menu) schedules a saved query on a process:
daily at given times (`09:00, 17:30`) or every N minutes (`+15`), its
result written as CSV, Parquet or Excel to the file you choose - replaced
each run, or written anew with the run's time in its name, as you choose
then. Each runs while VS Code is open, on a connection of its own, so the
connected process and your queries are left alone. A time that passed
while VS Code was closed or the machine asleep is run once when it is next
open, however many days went by. The grid's row limit
(`q-lint.query.gridLimit`) does not apply: every row of the result is
fetched into VS Code and written, however many there are, so a query over
a large table moves all of it - filter or cap it in the query itself
(`select from trade where date=.z.d`, `1000#`). Only a read-only query
is run - one in which the read-only guard's reading finds no write, on any
process - and one with no `{{name}}` placeholder, since nobody is there to
fill it in; a run that cannot be made says why. **Manage Scheduled Exports...** lists
them with how each last ran, and runs one now or removes it. They are kept
per workspace, as saved queries are.
