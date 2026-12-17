# Effect

How the extension uses Effect.

## Effect 4

- **Decision:** Effect for services, layers, typed errors, streams and tracing, on v4, whose API names differ from the
  v3 material online (`Result`, `Effect.result`, `Effect.catch`). Not recorded when it was added. It is what gives every
  function its span and every failure a typed error.

## `@effect/tsgo` on TypeScript 7 native

- **Decision:** `@effect/tsgo` patches the TypeScript 7 native compiler (`@typescript/native`), so Effect's rules run in
  `pnpm typecheck` and in the editor through `js/ts.experimental.useTsgo`.

## Every function is a traced `Effect.fn`

- **Problem:** a crash inside a command was lost, and failed background work was swallowed silently.
- **Decision:** every command runs as a root span named by its command ID, and every function is an `Effect.fn`, so each
  call is a child span; inside a unit, every function is an `Effect.fn` const in its `make`. Finished spans and Effect
  logs go to the Aggregor App output channel, which VS Code also writes to disk. Lint bans `Effect.gen` and
  `Effect.withSpan`. Tree items, badges and the spinner run untraced, and so do the Sessions view's waiting counts after
  each change, which read every stored session's status. The trace shows what ran and what failed, and a test reads it
  from disk; per-row callbacks would flood it.

## `Result`, never `Option`; no `?.` or `??`

- **Decision:** a value that can be missing is a `Result`, or an effect that fails with a tagged error saying why. Lint
  bans `Option`, `?.` and `??`. The reason a value is missing is kept, as in `viewedSessionId` failing with
  `NoViewedSessionError`.
- **Solution:** a value that may be missing goes through `Result.fromNullishOr`, or `Result.fromOption` after
  `Array.head`, and a unit that needs it yields it with `Effect.fromResult`. A function whose callers want a default
  catches the tag in `Effect.fn`'s extra arguments, so the body reads as the case where the value is there.
  `MISSING_VALUE_BAN` in `packages/lint/src/layers/syntaxBans.ts` fails an `if` on `undefined` or `null` that returns
  nothing, an empty value or an error made by hand, in the extension's source and `@pkg/vscode`'s units. An `if` that
  picks between two valid answers, such as the worktree's base or the root's, stays.
- **Alternatives considered:** leaving those `if`s as explicit checks, which hid why nothing came back and let each
  caller read `{}`, `[]` or `""` as a real answer.

## Small functions

- **Decision:** lint caps a function at 30 lines, except a `make` that holds its unit's functions, which only gathers
  them; every function inside it stays capped. The functions read their shared state and the unit's dependencies from
  `make`. Files have no length limit since (ESLint's `max-lines` was 300), so an entity's use cases stay in one service.
  Each function does one job and shows up as its own span.
- **Solution:** `aggregor/max-lines-per-function` runs ESLint's own rule and drops its report on a class's `make`, or a
  `make<Name>` const such as a base class's `makeForTable`, that holds an `Effect.fn`.
- **Alternatives considered:** helpers at module level that take their shared state as parameters, with a layer's `make`
  only creating state, starting watchers and wiring the service, which passed every helper's needs up to its callers.

## A file's errors are one class, at the top of the file that raises them

- **Problem:** every error was its own `Schema.TaggedError` class, four lines each: 82 classes in 35 files, stacked at
  the top of each file before the unit's own class. The owner wanted one class per unit to hold them.
- **Decision:** a class per file, built from one object by `TaggedErrors`, from each error's tag to its fields. Each
  error keeps its own tag and its own type, so a signature still says exactly which errors a function can fail with,
  `Effect.catchTag` still clears a handled error from the type, and each command's error-message table still fails the
  typecheck when a tag has no branch. Trace lines are unchanged, since the tags are. An interface's errors live in its
  `.interface.ts`, and every other error in the file that raises it.
- **Solution:** `TaggedErrors` in `packages/errors/src/taggedErrors.utils.ts` (`@pkg/errors`) makes a
  `Schema.TaggedError` class per key and returns them as the statics of a class to extend:
  `class ITmuxInfraServiceErrors extends TaggedErrors({TmuxSessionNotRunningError: {}, TmuxUnavailableError: {…}}) {}`.
  The class is named its file's unit or port plus `Errors` (`SessionServiceErrors`, `ITerminalInfraServiceErrors`;
  `IBaseRepositoryErrors` in `base.repository.interface.ts`, which has no class), sits after the imports and the types
  that stand alone, above the file's other class, has an empty body, and is exported only when another file uses it. Its
  keys end in `Error`, in alphabetical order, and a comment about an error sits above its key. An error is made as
  `ITmuxInfraServiceErrors.TmuxUnavailableError.make({})` and named as `ITmuxInfraServiceErrors["TmuxUnavailableError"]`
  or `ITmuxInfraServiceErrors["TmuxSessionNotRunningError" | "TmuxUnavailableError"]`. Errors take no
  `{readonly brand: unique symbol}` argument, since their tags keep them apart; entities keep theirs. Lint fails a
  `Schema.TaggedError` class in the extension's source, its tests or `@pkg/vscode`; checks that a `TaggedErrors` class
  is named `…Errors`, has an empty body and keys ending in `Error`, is the only one in its file and comes before the
  file's other classes; lets every layer and `@pkg/vscode` import `TaggedErrors`; and bans `.error.ts` files. Limits:
  `TaggedErrors` is a house helper, not an Effect API, with one type assertion inside it; it is the third plain
  top-level function, after `activate` and `deactivate`, since it builds classes when a file loads, outside any effect;
  an error's class name at run time is no longer its tag, though its `_tag` and its `name` are.
- **Alternatives considered:** each compiled under the repo's typecheck before deciding.
  - Effect 4's own form, one `Schema.TaggedError` class per unit with a `reason` field holding a `Schema.TaggedUnion` of
    the cases, handled one at a time with `Effect.catchReason`. It is built in, but a handled reason stays in the error
    type (the whole class is still in the error channel after `catchReason`), every signature says only "this unit's
    error", and every message table has to cover every reason of the class.
  - The error classes as statics of the unit's own class: does not compile (TS2506), because `make` raises the unit's
    errors inside the class's own base expression.
  - Static class expressions written by hand inside a holder class: every error is still a whole four-line class, and
    every type position becomes `InstanceType<typeof Holder.SomeError>`.
  - One class per error, at the top of its file or in `.error.ts` files: no new helper, but the stack of classes the
    owner objected to stays. For where errors live, an `errors/` folder per layer, then an `.error.ts` beside its file.

## Every Effect diagnostic is an error

- **Decision:** `@effect/tsgo` reports each Effect rule as an error in `pnpm typecheck` and the editor;
  `packages/tsconfigs/tsconfig.base.json` gives the reason for each one turned off.

## A nested call is written as a pipe

- **Problem:** `@effect/tsgo` reports every library call nested in another (`Result.fromOption(Array.findFirst(…), …)`,
  `Stream.concat(Stream.fromEffect(…), …)`) as `missedPipeableOpportunity`: 75 places, most of them Results, Options and
  effects, which our rule kept out of `.pipe`.
- **Decision:** write the call as a `.pipe` on its value, the form Effect's team writes, and keep the rule an error.
  Error handling and other combinators of an `Effect.fn` still go in its extra arguments.
- **Solution:** the language service's own quick fix rewrote the 75 calls, and oxfmt formatted them; AGENTS.md says it.
  `missingPipeableSignature`, which asks an exported function for a pipeable form, is an error too: its one hit,
  `decodeEntityId`, is now a decoder const in the `make` of each of its two units.
- **Alternatives considered:** turning the rule off, which kept our rule that `.pipe` is only for layers, streams and
  schedules but parted from how Effect's team writes; staying on the version before the rule, which only waited for the
  next update.

## Every loop runs unbounded

- **Problem:** `Effect.forEach` and `Effect.all` run one at a time unless told otherwise, so a loop's speed depended on
  whether its writer remembered the option; `missingConcurrencyOption` found 77 loops that never said.
- **Decision:** every loop states its concurrency, and states `"unbounded"`; the rule is an error. A loop that must run
  one at a time, or a few at a time, says so with its own constant (`GITHUB_API.LOOKUP_CONCURRENCY`).
- **Solution:** the language service's quick fix added the option to the 77 loops, each then set to `"unbounded"`.
  Results keep their order; only the work runs at once.
- **Alternatives considered:** `{concurrency: 1}` everywhere, the quick fix's own default, which kept every loop as it
  ran but made the option say nothing; choosing per loop, which waits on a judgement for each of 77.

## Another app's database is decoded, not trusted

- **Problem:** the Codex and OpenCode histories, and two reads of our own migration tables, typed their rows with
  `sql<Row>`, which asserts a shape the database never promised; `sqlTaggedRowTypeToSqlSchema` reports it.
- **Decision:** each such read goes through `SqlSchema.findAll` with a `Schema` for its row, so a changed column fails
  that read as a `SchemaError` instead of passing a wrong value on; the rule is an error, and `effect/sql/SqlSchema` is
  an allowed unstable API.
- **Alternatives considered:** turning the rule off, which leaves another app's schema change to surface as a wrong
  title or date.

## Match on tags; no switch or else

- **Problem:** code branched on a tagged value by comparing `_tag`, as in the Sessions and Archive trees' node kinds and
  their change kinds, so a new kind would fall through an `if` unnoticed.
- **Decision:** lint bans comparing `_tag` (use `Match.valueTags`, or `Match.value` and `Match.exhaustive` for a table
  of cases), `switch` and `else`; lint already bans nested ternaries. The 17 comparisons are now `Match`, and the stop
  question's four lines are a `Match` table on one agent or several and a turn running or not. An `if` that returns
  early and a ternary stay. A tag without a branch fails the typecheck, and the code keeps the early-return shape it
  already has.
- **Alternatives considered:** banning `if` and ternaries for `Match` everywhere, which makes early returns and two-way
  choices longer and checks nothing more; a cap on branches per function (`complexity`, at ESLint's default 20 now).

## A crash on one event doesn't end a background listener

- **Problem:** a unit listens to a stream for as long as the window runs: tmux's changes, closed terminals, writes to
  the database, what the Sessions view draws. As `Stream.runForEach` in a forked fiber, one crash (a defect, such as a
  rejected VS Code promise) in one event's handler ended the listener without a line in the log, and the feature stayed
  dead until the window reloaded. A failed read ended the database's poll the same way.
- **Decision:** every listener starts with `StreamListenerUtils.startStreamListener`, which logs a crash at Error and
  listens on. The stream and the handler may have no typed error, so a listener's author handles each one where it is
  known. Work that is retried later loses nothing: the database feed keeps its place until a check has gone through.
- **Solution:** `@pkg/streams` (`packages/streams/src/streamListener.utils.ts`), since the application services,
  infrastructure and the views all listen. It runs the handler for one event at a time unless told a concurrency, which
  only the pull request lookups are. Each level is given its layer, as `VscodeUtils.layer` is. `BACKGROUND_LISTENER_BAN`
  (`packages/lint/src/layers/syntaxBans.ts`) bans `Stream.runForEach` and `Stream.runDrain` elsewhere. Two reads in
  `sessionsDrawing.utils.ts` keep `runForEach`, with a disable: they draw a list before and after a fetch, then end. The
  database's poll turns a failed read into a `Result` and drops it, so the next poll reads again.
- **Alternatives considered:** restarting the whole stream after a crash (`Effect.retry`), which subscribes again and
  misses what came in between; only logging the crash, which leaves the feature dead; a helper in `@pkg/vscode`, which
  the application layer may not import.
