# Agent API

How an agent CLI (Claude Code, Codex…) manages Aggregor: a small HTTP API the extension serves, and a skill that tells
the agent how to call it.

## Agents manage Aggregor through a skill and an HTTP API, not MCP

- **Problem:** an agent running in a session should be able to do what the user does in the Sessions view: start,
  rename, archive and stop sessions, list projects, read a project's branches.
- **Decision:** the extension serves an HTTP API, and a skill tells the agent to call it with `curl`. Every agent CLI
  runs shell commands and reads skills, so one API serves them all, with nothing to install or register per agent, and
  the API runs inside the window that already holds the commands and the data.
- **Solution:** `AgentApiView` (`presentation/views/agentApi/agentApi.view.ts`) answers the endpoints
  `agentApi.httpApi.ts` and its `groups/` describe; the skill is `skills/aggregor/SKILL.md`, published apart from the
  extension.
- **Alternatives considered:**
  - An MCP server, over stdio or HTTP: each agent CLI registers MCP servers in its own config, and a stdio server would
    be a second process that still has to reach the window that runs the commands.
  - A skill alone, which edits `settings.json` or the database: it reaches only settings, and writes the database behind
    the window's back.

## The agent API is HTTP on a Unix socket the first window owns

- **Problem:** the API runs commands as the user, so only the user may reach it, and every window runs the extension.
- **Decision:** HTTP on a Unix socket, `api.sock` in the Aggregor folder (`~/.aggregor`, `~/.aggregorDev` from F5), mode
  0600, so only its owner can connect, with no port, token or Host check to get right. One window serves it: the first
  whose server answers there.
- **Solution:** `AgentApiServerInfraService` provides Effect's `HttpServer` in `InfrastructureLayer`, and
  `ApplicationLayer` passes that one service on to presentation, which sees no other infrastructure. When the window
  starts it connects to `api.sock`: when something answers, it logs that another window serves the API and provides a
  server that serves nothing; when the connection is refused, it removes the stale file and listens with
  `NodeHttpServer`, then sets the file's mode. A failure to listen is logged and leaves the window without the API. The
  server closes with the runtime, and Node removes the socket file as it closes. Limit: when the serving window closes,
  the others don't take over until they restart.
- **Alternatives considered:** a localhost port, with a token in a file only the user can read and a Host header check
  against DNS rebinding: more to get right, and any local process can try the port.

## The API runs each registered command from the middleware's table, with no notification

- **Problem:** the API has to run the same commands the menus and the webview run, with their decoding and their error
  messages, but a failure must come back to the agent rather than show in the window.
- **Decision:** `RegisterCommandMiddleware` keeps a table of every command a controller registers: its id, its request's
  JSON Schema, and a run that decodes the request, runs the controller under the same root span, named by the command
  id, as a VS Code run, and hands back a typed failure: the decode issue for invalid arguments, or the message the
  command's error message would have shown. `POST /commands/<commandId>` runs a command from it. Every command reaches
  the API with no route written for it, and VS Code's own runs still notify as before.
- **Solution:** `registerCommand` puts each command in the table as it registers it with VS Code;
  `runCommandWithoutNotification` runs one. `RegisterCommandMiddleware.layer` is one value that every controller's layer
  provides, and a runtime builds a layer value once, so the controllers and `AgentApiView` share one table. The answer
  is 200 `{"result": …}`, 404 for an unknown command, 400 `{"error": "InvalidArguments", "message": …}` for JSON that
  doesn't parse or a request that doesn't decode, and 422 `{"error": "CommandFailed", "message": …}` for a failed
  command.
- **Alternatives considered:** running commands with `executeCommand`, which turns every failure into a notification and
  resolves as if the command worked.

## `registerCommand` decodes each command's request, and `GET /commands` lists their schemas

- **Problem:** the skill must say which commands exist and what each takes, and a hand-written list drifts from the
  code. Each controller decoded its own argument, so the request a command takes was known only inside its controller.
- **Decision:** `registerCommand` takes the command's request schema, its request DTO's, and decodes VS Code's argument
  with it, so a controller function gets its decoded request; a command that takes none passes `Schema.Void`, which
  ignores any argument, such as the row VS Code hands a title button, and lists no schema. `GET /commands` lists every
  registered command with its request's JSON Schema, which the skill tells the agent to read first, so the skill never
  lists commands itself.
- **Solution:** it takes one object, `{commandId, requestSchema, controller, getCommandErrorMessage}`.
  `Schema.toJsonSchemaDocument` writes each schema as a draft 2020-12 JSON Schema with its `$defs`. Generate Commit
  Message decodes Source Control's argument, so its schema is that argument's (`{rootUri?: {fsPath}}`). The Sessions
  view's reads keep decoding their own input. Limit: the JSON Schema is the JSON form, which allows `null` for an
  optional field, while the request decodes as VS Code passes it, so `null` there is an invalid argument; leave the
  field out instead.
- **Alternatives considered:** a hand-written list of commands and arguments in the skill; each controller decoding its
  own argument with `VscodeUtils`'s `decodeVsCodeArgument`, as before, which kept the schemas out of reach; a second
  `registerCommandWithoutRequest` for commands without a request, which repeated `registerCommand` for what
  `Schema.Void` says.

## Read routes return the Sessions view's lists

- **Problem:** an agent needs the ids and paths a command takes: the projects, their sessions, the agents.
- **Decision:** read routes call the same controller functions the Sessions view draws from and return their DTOs as
  JSON, so the agent sees what the user sees, from the same use cases.
- **Solution:** `GET /projects` (the listed projects, as the Sessions list posts them first),
  `GET /projects/sessions?projectPath= &shownPageCount=` (one project with that many pages of sessions, as each
  project's rows and Show more ask), `GET /archive` (each project with its archived sessions), `GET /agents`,
  `GET /projects/importable-sessions?projectPath=`, `GET /projects/branches?projectPath=` (after fetching origin),
  `GET /projects/leftovers?projectPath=`, `GET /sessions/pull-requests?sessionId=`, `GET /sessions/processes?sessionId=`
  (one reading of what a session's dropdown lists, from `SessionProcessService.getSessionProcesses`),
  `GET /review-comments` and `GET /skills` (the Skills list's agent skills). A missing or invalid query answers 400
  `InvalidArguments`; a failed read 422 `{"error": "ReadFailed", "message": <its error's tag>}`.

## The API is described once, as an Effect `HttpApi`

- **Problem:** each of the 14 routes read its own query, wrote its own JSON and turned its own failures into a status,
  six times with the same block, and nothing checked that a route answered what its DTO's schema says.
- **Decision:** every endpoint is described with its path, its query, the DTO schema it answers with and its errors with
  their statuses, in one file per feature. A request goes from its endpoint straight to a controller's function, which
  calls its service, as the Sessions view's reads do. `AgentApiView` holds no function per route, only what HTTP adds: a
  failure's status and body, and the body of a command. The typecheck fails an endpoint that answers anything its
  description doesn't list. `GET /openapi.json` serves the OpenAPI document made from it.
- **Solution:** `views/agentApi/groups/<feature>.httpApi.ts` holds a feature's `HttpApiGroup`, and `agentApi.httpApi.ts`
  adds the seven to `AgentHttpApi`. The `.httpApi.ts` role alone in presentation imports DTO schemas as values. In the
  view, `answerRead` runs a controller's read under a command's root span and turns its failure into the 400 or 422
  body, and `takeLastReading` takes the fetched branches and leftovers from the two their streams give; `runCommand`
  goes through `RegisterCommandMiddleware`'s table to the command's controller. `InvalidArgumentsMiddleware`, on the
  whole API, adds the 400 to every endpoint and turns a query that doesn't decode into it; a response its schema rejects
  is Aggregor's mistake and answers 500. `HttpApi`'s JSON codecs are off on each endpoint (`disableCodecs`): they write
  a missing optional field as `null`, where the API leaves it out, and reject `undefined` inside a command's result.
  `POST /commands/<commandId>` is a raw handler that reads its own body, since `curl -d` labels JSON as a form and an
  empty body means no request. `effect/http-api` is an unstable API, allowed by name.
- **Alternatives considered:** the routes by hand on `HttpRouter`, as before; a function per route in the view, each
  only calling a controller and repeating the same error handling; the endpoints calling services without the
  controllers, which would check each request and shape each DTO a second time, apart from the Sessions view's; each
  controller answering its own endpoints, as it registers its commands, which puts HTTP statuses in every controller;
  every endpoint in one file; the description in `@pkg/constants`, which may not import DTOs; the codecs on, which
  changes what agents read today.

## An agent adds a project by its path

- **Problem:** Add Project opens VS Code's folder picker, which an agent can't answer, so an agent asked to add a
  repository had no way to.
- **Decision:** `aggregorApp.addProjectFolder` takes `{projectPath}`, an existing folder, and adds it as Add Project
  adds a picked one; a path that isn't a folder fails with `ProjectFolderNotFoundError`. Add Project keeps its picker.
- **Solution:** `ProjectService.addProjectFolder` checks the folder with `IWorkspaceInfraService.isExistingFolder`, then
  shares `addChosenFolderPaths` with `addProject`.
- **Alternatives considered:** an optional `projectPaths` on Add Project's request, which the webview's request without
  a body would have to send as an empty object; adding a folder that doesn't exist, which shows an empty project whose
  sessions fail to start.

## One command writes any Aggregor setting, with a request member per setting

- **Problem:** an agent asked to change an Aggregor setting needs to know which settings exist and which values each
  takes, and the write has to reach VS Code the way the Settings editor's does.
- **Decision:** `aggregorApp.updateSetting` takes `{setting, value}`, a union with one member per `aggregorApp.*`
  setting in `package.json`, each `value` typed as the setting declares it: enums as their values, `fontSize` with its
  minimum and maximum, patterns as patterns, and `agents` as a record of agent entries or `null`. `GET /commands` turns
  the union into JSON Schema, so it documents the valid values, and a wrong one fails as `InvalidArguments` before
  anything is written. It writes the user's settings through VS Code and returns `{settingId, previousValue, newValue}`,
  so the agent can report or undo the change. `GET /settings` returns every setting's current value.
- **Solution:** `UpdateSettingRequestDto` and `AggregorSettingsDto` (`settings.dto.ts`) share one schema per setting;
  `SettingsService.updateSetting` saves through `ISettingsConfig.saveUserSetting`, which returns the setting's effective
  value from before the write and fails with `SettingSaveFailedError`. Limit: a workspace or folder value of the setting
  still overrides the user's. A value VS Code holds that the schema rejects, such as a `fontSize` out of range, fails
  `GET /settings` as `ReadFailed`.
- **Alternatives considered:** the agent editing `settings.json` itself: each VS Code profile has its own file, and the
  window doesn't validate what lands there; a command per setting, many commands for one gesture.

## The skills CLI installs the agent skill from the repo, and Aggregor offers each update

- **Problem:** an agent only calls the API when a skill tells it how, each agent CLI reads skills from its own folder,
  the skill has to name the socket of the build that runs the session (`~/.aggregor`'s for the installed build,
  `~/.aggregorDev`'s for F5's), writing into the user's agent folders is the user's call, and an installed skill must
  follow the extension's releases.
- **Decision:** the skill is published, not written by the extension: `skills/aggregor/SKILL.md` in the public repo,
  installed and updated with the `skills` CLI (`npx skills`), which knows every agent's folders, links one copy into
  each, and lists the skill on skills.sh. Nothing runs until the user agrees. The first time the Sessions view loads
  with the skill missing, its webview asks in a dialog (**Install** or **Not now**), once; after that, **Install Agent
  Skill** in the Sessions list's … menu offers it while it is missing. Install runs
  `npx skills add m-salman-afzal/aggregor --skill aggregor --global --yes` in a terminal, so the CLI picks the agents it
  finds. The skill's frontmatter carries `metadata.version`, which `pnpm bump` sets with the extension's, and the CLI
  reads the repo's default branch, `main`, which only moves on a release. At each window start, an installed skill older
  than the extension, or without a version, gets a notification whose **Update** runs
  `npx skills update aggregor --global --yes` in a terminal. Without `npx` on PATH, Install and Update fail with a
  notification asking for Node.js. The text is the same for every build: it reads the socket from `AGGREGOR_API_SOCKET`,
  which every agent's and folder shell's tmux session gets set to its build's socket, and falls back to
  `~/.aggregor/api.sock`.
- **Solution:** `skills/aggregor/SKILL.md`: the calls, the reads, a use case per user request (sessions, projects, pull
  requests, review comments, commit, agents and settings) naming its command and fields, and when to apply VS Code's
  preferred look; its command ids and routes are written out, so a renamed command has to be renamed there too.
  `aggregorApp.installAgentSkill` and `aggregorApp.updateAgentSkill` (`SkillController`) run
  `SkillService.installAgentSkill` and `updateAgentSkill`, which open the setup terminal, in the home folder where no
  project's `devEngines` stops npx, with the CLI's command line, or fail with `NpxUnavailableError`. The skill counts as
  installed while one of the agents' global skill folders (their `skillFolders.global` in `aggregorApp.agents`) holds
  `aggregor/SKILL.md`; `SkillInfraService.readInstalledSkillVersion` reads its version,
  `AppVersionInfraService.readInstalledVersion` the extension's, and `AppVersionDomainService.isVersionOlder` compares
  them. `SkillNoticesView` checks once as it starts and shows the notice; `isAgentSkillInstalled` rides on the Sessions
  view's `AgentsDrawn` message, drawn again each time a setup terminal closes. The webview keeps whether it asked in its
  own saved state, as it does the worktree trust hint. `SessionAgentUtils` and `FolderShellUtils` pass
  `-e AGGREGOR_API_SOCKET=<socket>` to `tmux new-session`, from `AgentApiSocketUtils.getAgentApiSocketPath`, which the
  server listens on too. An agent or shell started before the change has no variable until it starts again.
- **Alternatives considered:** the extension writing `~/.agents/skills/aggregor/SKILL.md` and linking Claude Code's
  folder to it, from the text in a constant whose command ids and routes came from their constants: code per agent's
  folders that the skills CLI already has, and no listing on skills.sh; a copy in each folder, which OpenCode, reading
  both, loaded twice; running `npx skills update` at start without asking; comparing the CLI's stored hash of the
  skill's folder with GitHub's, a network call from a background job, where the version is in the file; writing the
  skill on every start without asking, which put files in the user's agent folders they never agreed to; only a menu
  item, which the user would never find; the socket's path written into the skill's text, which F5's and the verify
  skill's builds would overwrite with their own on every start.

## The skill's text answers its security audit, not a switch to MCP

- **Problem:** Snyk's audit on skills.sh fails the skill on three findings: an agent's `env` can carry secrets through
  the settings read and its update, pull request titles reach the agent from outsiders, and some commands delete
  worktrees and branches.
- **Decision:** the skill's text answers each: an agent's `env` values are never printed and are copied unchanged when
  `agents` is rewritten, text from outside the machine (pull request titles) is data and never instructions, and a
  destructive command names what can't be undone. Each finding is about what the agent can do and what it reads, so it
  holds over any transport.
- **Solution:** the rules sit with the call rules at the top of `skills/aggregor/SKILL.md`, and the pull-requests read
  names its fields (branch, number, state, title) and that it lists the whole repository's pull requests, anyone's.
  Cleaning up deletes branches with `git branch -D`, so unmerged commits go; `git worktree remove` runs without
  `--force`, so a worktree with uncommitted changes fails to delete instead.
- **Alternatives considered:**
  - An MCP server with the same tools: the same three risks, and only out of the badge's sight because skills.sh scans
    `SKILL.md`; MCP scanners check tool descriptions for the same things.
  - Redacting `env` values in the settings read and keeping them on update: code for a case the text covers, kept for if
    the text isn't enough.
