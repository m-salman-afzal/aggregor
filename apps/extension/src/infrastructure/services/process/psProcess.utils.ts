import {NodeServices} from "@effect/platform-node";
import {Array, Context, Effect, Layer, Result, String} from "effect";
import {ChildProcess} from "effect/process";
import {ChildProcessSpawner} from "effect/process/ChildProcessSpawner";

import {PROCESS_LISTING} from "@pkg/constants/src/process.constant.ts";

import type {RunningProcess} from "@/interfaces/process.infraService.interface.ts";

export class PsProcessUtils extends Context.Service<PsProcessUtils>()(
  "aggregor-app/infrastructure/services/process/psProcess.utils/PsProcessUtils",
  {
    make: Effect.fn("PsProcessUtils.make")(function* () {
      const childProcessSpawner = yield* ChildProcessSpawner;

      const parsePsLine = Effect.fn("PsProcessUtils.parsePsLine")(function* (psLine: string) {
        return String.match(PROCESS_LISTING.LINE)(psLine).pipe(
          Result.fromOption(() => undefined),
          Result.map(([, processId, parentProcessId, commandLine = ""]): RunningProcess => {
            const [programPath] = String.split(" ")(commandLine);

            return {
              commandLine,
              name: Array.lastNonEmpty(String.split("/")(programPath)),
              parentProcessId: Number(parentProcessId),
              processId: Number(processId)
            };
          })
        );
      });

      const listRunningProcesses = Effect.fn("PsProcessUtils.listRunningProcesses")(function* () {
        const psLines = yield* Effect.orElseSucceed(
          childProcessSpawner.lines(ChildProcess.make(PROCESS_LISTING.COMMAND, PROCESS_LISTING.ARGUMENTS)),
          (): readonly string[] => []
        );
        const parsedPsLines = yield* Effect.forEach(psLines, parsePsLine, {concurrency: "unbounded"});

        return Array.getSuccesses(parsedPsLines);
      });

      return {listRunningProcesses: listRunningProcesses()};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(Layer.provide(NodeServices.layer));
}
