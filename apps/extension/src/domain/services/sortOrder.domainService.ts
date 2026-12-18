import {Array, Context, Effect, Layer, Result} from "effect";

import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";

import type {EntityIdValueObject} from "@/valueObjects/entityId.valueObject.ts";

class SortOrderDomainServiceErrors extends TaggedErrors({
  EntityNotMovedError: {}
}) {}

export class SortOrderDomainService extends Context.Service<SortOrderDomainService>()(
  "aggregor-app/domain/services/sortOrder.domainService/SortOrderDomainService",
  {
    make: Effect.fn("SortOrderDomainService.make")(function* () {
      const findEntityIdsToPlaceAtEnd = Effect.fn("SortOrderDomainService.findEntityIdsToPlaceAtEnd")(
        function* (orderedEntityIds: readonly EntityIdValueObject[], movedIndex: number, targetIndex: number) {
          const entityNotMovedError = SortOrderDomainServiceErrors.EntityNotMovedError.make();
          const isTargetInOrder = targetIndex >= 0 && targetIndex < orderedEntityIds.length;
          const movedEntityId = yield* Array.get(orderedEntityIds, movedIndex).pipe(
            Result.fromOption(() => entityNotMovedError),
            Result.filterOrFail(
              () => isTargetInOrder && movedIndex !== targetIndex,
              () => entityNotMovedError
            ),
            Effect.fromResult
          );
          const otherEntityIds = Array.remove(orderedEntityIds, movedIndex);
          const reorderedEntityIds = [
            ...otherEntityIds.slice(0, targetIndex),
            movedEntityId,
            ...otherEntityIds.slice(targetIndex)
          ];

          return reorderedEntityIds.slice(Math.min(movedIndex, targetIndex));
        },
        Effect.catchTag("EntityNotMovedError", () => Effect.succeed([]))
      );

      const canMoveUpInOrder = Effect.fn("SortOrderDomainService.canMoveUpInOrder")(function* (
        orderedEntityIds: readonly EntityIdValueObject[],
        entityId: EntityIdValueObject
      ) {
        return orderedEntityIds.indexOf(entityId) > 0;
      });

      const canMoveDownInOrder = Effect.fn("SortOrderDomainService.canMoveDownInOrder")(function* (
        orderedEntityIds: readonly EntityIdValueObject[],
        entityId: EntityIdValueObject
      ) {
        const entityIndex = orderedEntityIds.indexOf(entityId);

        return entityIndex !== -1 && entityIndex < orderedEntityIds.length - 1;
      });

      return {canMoveDownInOrder, canMoveUpInOrder, findEntityIdsToPlaceAtEnd};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make());
}
