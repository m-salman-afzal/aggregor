import {and, eq, gte, inArray, isNull, lt, sql} from "drizzle-orm";
import {makeWithDefaults} from "drizzle-orm/effect-sqlite-node";
import {Array, Context, Effect, Layer, Queue, Record, Result, Schema} from "effect";

import {DatabaseLayer} from "@/di/database.layer.ts";
import {EntityIdDomainService} from "@/domainServices/entityId.domainService.ts";
import {PaginationDomainService} from "@/domainServices/pagination.domainService.ts";
import {BaseEntity} from "@/entities/base/base.entity.ts";
import {IBaseRepositoryErrors} from "@/entities/base/base.repository.interface.ts";
import {EntityChangeUtils} from "@/repositories/base/entityChange.utils.ts";
import {RepositoryUtils} from "@/repositories/base/repository.utils.ts";
import {EntityIdValueObjectSchema} from "@/valueObjects/entityId.valueObject.ts";

import type {SQL} from "drizzle-orm";
import type {SQLiteColumn} from "drizzle-orm/sqlite-core";

import type {EntityPage, IBaseRepository, PageRequest} from "@/entities/base/base.repository.interface.ts";
import type {EntityTable, StoredColumns} from "@/repositories/base/base.repository.type.ts";
import type {EntityIdValueObject} from "@/valueObjects/entityId.valueObject.ts";

// The cursor is the page's last row's sortId, so a row placed or moved meanwhile never shifts a page that follows.
const CursorSortIdSchema = Schema.NumberFromString.check(Schema.isInt());

export class BaseRepository extends Context.Service<BaseRepository>()(
  "aggregor-app/infrastructure/repositories/base/base.repository/BaseRepository",
  {
    make: Effect.fn("BaseRepository.make")(function* () {
      const database = yield* makeWithDefaults();
      const repositoryUtils = yield* RepositoryUtils;
      const entityChangeUtils = yield* EntityChangeUtils;
      const entityIdDomainService = yield* EntityIdDomainService;
      const paginationDomainService = yield* PaginationDomainService;

      const makeForTable = Effect.fn("BaseRepository.makeForTable")(function* <
        Entity extends BaseEntity,
        AddRequest extends StoredColumns
      >(entityTable: EntityTable<Entity>) {
        const findRows = Effect.fn("BaseRepository.findRows")(
          function* (filter: StoredColumns) {
            const filterClauses = yield* repositoryUtils.makeFilterClauses(entityTable.tableModel, filter);
            const storedRows = yield* repositoryUtils.selectRows(
              entityTable,
              and(isNull(entityTable.tableModel.deletedAt), ...filterClauses),
              entityTable.tableModel.sortId
            );

            return yield* Effect.forEach(
              storedRows,
              (storedRow) => BaseEntity.decodeStoredRow(entityTable.entitySchema, storedRow),
              {concurrency: "unbounded"}
            );
          },
          Effect.mapError((cause) => IBaseRepositoryErrors.DatabaseReadError.make({cause}))
        );

        const decodeCursorSortId = Effect.fn("BaseRepository.decodeCursorSortId")(function* (
          afterCursor: string | undefined
        ) {
          return afterCursor === undefined ? undefined : yield* Schema.decodeEffect(CursorSortIdSchema)(afterCursor);
        });

        const countPageRows = Effect.fn("BaseRepository.countPageRows")(function* (
          listedCondition: SQL | undefined,
          afterSortId: number | undefined
        ) {
          const totalCount = yield* repositoryUtils.countRows(entityTable, listedCondition);
          const precedingCount =
            afterSortId === undefined
              ? 0
              : yield* repositoryUtils.countRows(
                  entityTable,
                  and(listedCondition, gte(entityTable.tableModel.sortId, afterSortId))
                );

          return {precedingCount, totalCount};
        });

        const findRowPage = Effect.fn("BaseRepository.findRowPage")(
          function* (filter: StoredColumns, pageRequest: PageRequest) {
            const filterClauses = yield* repositoryUtils.makeFilterClauses(entityTable.tableModel, filter);
            const listedCondition = and(isNull(entityTable.tableModel.deletedAt), ...filterClauses);
            const afterSortId = yield* decodeCursorSortId(pageRequest.afterCursor);
            const pageCounts = yield* countPageRows(listedCondition, afterSortId);
            const pageCondition =
              afterSortId === undefined
                ? listedCondition
                : and(listedCondition, lt(entityTable.tableModel.sortId, afterSortId));
            const pageRows = yield* repositoryUtils.selectRowPage(entityTable, pageCondition, pageRequest.pageSize);
            const entities = yield* Effect.forEach(
              pageRows,
              (pageRow) => BaseEntity.decodeStoredRow(entityTable.entitySchema, pageRow),
              {concurrency: "unbounded"}
            );
            const lastEntity = entities.at(-1);
            const lastCursor = lastEntity === undefined ? undefined : String(lastEntity.sortId);
            const entityPage: EntityPage<Entity> = {
              entities,
              pagination: yield* paginationDomainService.makePagination(pageRequest, pageCounts, lastCursor)
            };

            return entityPage;
          },
          Effect.mapError((cause) => IBaseRepositoryErrors.DatabaseReadError.make({cause}))
        );

        const findRowById = Effect.fn("BaseRepository.findRowById")(function* (entityId: EntityIdValueObject) {
          const foundEntities = yield* findRows({id: entityId});

          return yield* Array.head(foundEntities).pipe(
            Result.fromOption(() => IBaseRepositoryErrors.EntityNotFoundError.make({entityId})),
            Effect.fromResult
          );
        });

        // AUTOINCREMENT needs an integer primary key, so sortId is MAX + 1, inside the writing statement.
        const writeRowAtEnd = Effect.fn("BaseRepository.writeRowAtEnd")(function* (
          addRequest: StoredColumns,
          conflictColumns: readonly SQLiteColumn[]
        ) {
          const storedColumns = {
            ...(yield* repositoryUtils.encodeStoredColumns(addRequest)),
            id: yield* entityIdDomainService.makeEntityId,
            sortId: sql`(SELECT COALESCE(MAX(${entityTable.tableModel.sortId}), 0) + 1 FROM ${entityTable.tableModel})`,
            updatedAt: yield* repositoryUtils.formatCurrentTimestamp
          };
          const conflictColumnNames = Array.map(conflictColumns, (conflictColumn) => conflictColumn.name);
          const changedColumns = {
            ...Record.filter(
              storedColumns,
              (_columnValue, column) => column !== "id" && !conflictColumnNames.includes(column)
            ),
            deletedAt: null
          };
          const writtenRows = yield* database
            .insert(entityTable.tableModel)
            .values(storedColumns)
            .onConflictDoUpdate({set: changedColumns, target: [...conflictColumns]})
            .returning({id: entityTable.tableModel.id});

          return yield* Array.head(writtenRows).pipe(
            Result.fromOption(() => "A write returned no row"),
            Effect.fromResult,
            Effect.orDie,
            Effect.flatMap((writtenRow) => Schema.decodeUnknownEffect(EntityIdValueObjectSchema)(writtenRow.id))
          );
        });

        const writeAndReadRow = Effect.fn("BaseRepository.writeAndReadRow")(
          function* (addRequest: StoredColumns, conflictColumns: readonly SQLiteColumn[]) {
            const entityId = yield* Effect.mapError(writeRowAtEnd(addRequest, conflictColumns), (cause) =>
              IBaseRepositoryErrors.DatabaseWriteError.make({cause})
            );

            return yield* findRowById(entityId);
          },
          Effect.catchTag("EntityNotFoundError", (entityNotFound) =>
            Effect.fail(IBaseRepositoryErrors.DatabaseReadError.make({cause: entityNotFound}))
          )
        );

        // A conflict on the new id never happens, so this always inserts; a unique-column clash still fails.
        const addRow = Effect.fn("BaseRepository.addRow")(function* (addRequest: StoredColumns) {
          return yield* writeAndReadRow(addRequest, [entityTable.tableModel.id]);
        });

        const upsertRow = Effect.fn("BaseRepository.upsertRow")(function* (addRequest: StoredColumns) {
          const uniqueColumns = yield* repositoryUtils.findUniqueColumns(entityTable.tableModel);

          return yield* writeAndReadRow(addRequest, uniqueColumns);
        });

        const updateRow = Effect.fn("BaseRepository.updateRow")(function* (
          entityId: EntityIdValueObject,
          changes: StoredColumns
        ) {
          const encodedChanges = yield* Effect.mapError(repositoryUtils.encodeStoredColumns(changes), (cause) =>
            IBaseRepositoryErrors.DatabaseWriteError.make({cause})
          );
          const changedColumns = {...encodedChanges, updatedAt: yield* repositoryUtils.formatCurrentTimestamp};
          const updatedRows = Effect.mapError(
            database
              .update(entityTable.tableModel)
              .set(changedColumns)
              .where(and(eq(entityTable.tableModel.id, entityId), isNull(entityTable.tableModel.deletedAt)))
              .returning({id: entityTable.tableModel.id}),
            (cause) => IBaseRepositoryErrors.DatabaseWriteError.make({cause})
          );
          yield* Effect.filterOrFail(
            updatedRows,
            (updatedRowIds) => updatedRowIds.length > 0,
            () => IBaseRepositoryErrors.EntityNotFoundError.make({entityId})
          );
        });

        const softDeleteRow = Effect.fn("BaseRepository.softDeleteRow")(
          function* (entityId: EntityIdValueObject) {
            const deletedAt = yield* repositoryUtils.formatCurrentTimestamp;
            yield* database
              .update(entityTable.tableModel)
              .set({deletedAt, updatedAt: deletedAt})
              .where(and(eq(entityTable.tableModel.id, entityId), isNull(entityTable.tableModel.deletedAt)));
          },
          Effect.mapError((cause) => IBaseRepositoryErrors.DatabaseWriteError.make({cause}))
        );

        // One statement reads the highest sortId once, so the rows take the sortIds after it in the order given.
        const placeRowsAtEnd = Effect.fn("BaseRepository.placeRowsAtEnd")(
          function* (entityIds: readonly EntityIdValueObject[]) {
            if (!Array.isReadonlyArrayNonEmpty(entityIds)) return;
            const highestSortId = sql`(SELECT MAX(${entityTable.tableModel.sortId}) FROM ${entityTable.tableModel})`;
            const placesAfterHighest = sql.join(
              Array.map(entityIds, (entityId, placeIndex) => sql`WHEN ${entityId} THEN ${placeIndex + 1}`),
              sql` `
            );
            const updatedAt = yield* repositoryUtils.formatCurrentTimestamp;
            yield* database
              .update(entityTable.tableModel)
              .set({
                sortId: sql`${highestSortId} + CASE ${entityTable.tableModel.id} ${placesAfterHighest} END`,
                updatedAt
              })
              .where(and(inArray(entityTable.tableModel.id, entityIds), isNull(entityTable.tableModel.deletedAt)));
          },
          Effect.mapError((cause) => IBaseRepositoryErrors.DatabaseWriteError.make({cause}))
        );

        const entityChangeFeed = yield* entityChangeUtils.startEntityChangeFeed(entityTable);
        const notifyChangeFeedAfter = <Success, Failure>(write: Effect.Effect<Success, Failure>) =>
          Effect.tap(write, () => Queue.offer(entityChangeFeed.ownWriteNotifications, undefined));
        const baseRepository: IBaseRepository<Entity, AddRequest> = {
          add: (addRequest) => notifyChangeFeedAfter(addRow(addRequest)),
          entityChanges: entityChangeFeed.entityChanges,
          findById: findRowById,
          findMany: findRows,
          findPage: findRowPage,
          placeAtEnd: (entityIds) => notifyChangeFeedAfter(placeRowsAtEnd(entityIds)),
          softDelete: (entityId) => notifyChangeFeedAfter(softDeleteRow(entityId)),
          update: (entityId, changes) => notifyChangeFeedAfter(updateRow(entityId, changes)),
          upsert: (addRequest) => notifyChangeFeedAfter(upsertRow(addRequest))
        };

        return baseRepository;
      });

      return {makeForTable};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([RepositoryUtils.layer, EntityChangeUtils.layer, DatabaseLayer])
  );
}
