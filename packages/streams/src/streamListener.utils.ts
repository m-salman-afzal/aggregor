import {Context, Effect, Layer, Stream} from "effect";

interface StreamListenerOptions {
  readonly concurrency: number;
}

export class StreamListenerUtils extends Context.Service<StreamListenerUtils>()(
  "@pkg/streams/streamListener.utils/StreamListenerUtils",
  {
    make: Effect.fn("StreamListenerUtils.make")(function* () {
      const startStreamListener = Effect.fn("StreamListenerUtils.startStreamListener")(function* <
        StreamedValue,
        StreamServices,
        HandlerServices
      >(
        streamToListen: Stream.Stream<StreamedValue, never, StreamServices>,
        handleStreamedValue: (streamedValue: StreamedValue) => Effect.Effect<unknown, never, HandlerServices>,
        listenerOptions: StreamListenerOptions = {concurrency: 1}
      ) {
        // A crash in a forked fiber is lost, and one in a handler would end the whole listener until the window reloads.
        yield* streamToListen.pipe(
          Stream.mapEffect(
            (streamedValue) =>
              Effect.catchDefect(handleStreamedValue(streamedValue), (defect) =>
                Effect.logError("A background listener crashed on one event and listens on", defect)
              ),
            listenerOptions
          ),
          // oxlint-disable-next-line eslint-js/no-restricted-syntax -- the one listener the others go through
          Stream.runDrain,
          Effect.tapDefect((defect) => Effect.logError("A background listener stopped", defect)),
          Effect.forkScoped
        );
      });

      return {startStreamListener};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make());
}
