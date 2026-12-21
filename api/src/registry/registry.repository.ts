import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { Database } from '../db/database.ts';
import {
  apps,
  type AppRow,
  type NewAppRow,
  publishRequests,
} from '../db/schema.ts';

/** Queries on the registry table. No rules here: see RegistryService. */
@Injectable()
export class RegistryRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  list(): Promise<AppRow[]> {
    return this.db
      .select()
      .from(apps)
      .orderBy(asc(apps.sortOrder), asc(apps.id));
  }

  async find(id: string): Promise<AppRow | null> {
    const [row] = await this.db.select().from(apps).where(eq(apps.id, id));
    return row ?? null;
  }

  /** True when a developer's published request put this very app on the home. */
  async onHomeThroughDeveloper(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: publishRequests.id })
      .from(publishRequests)
      .innerJoin(
        apps,
        and(
          eq(apps.id, publishRequests.appId),
          sql`lower(${apps.oidcClientId}) = lower(${publishRequests.clientId})`,
        ),
      )
      .where(
        and(
          eq(publishRequests.appId, id),
          eq(publishRequests.status, 'published'),
        ),
      )
      .limit(1);
    return Boolean(row);
  }

  /** Inserts a new app at the end of the launcher. Throws a unique violation if the id exists. */
  async insertLast(row: Omit<NewAppRow, 'sortOrder'>): Promise<AppRow> {
    const [inserted] = await this.db
      .insert(apps)
      .values({
        ...row,
        sortOrder: sql`(select coalesce(max(${apps.sortOrder}), 0) + 1 from ${apps})`,
      })
      .returning();
    return inserted;
  }

  /** Inserts seed rows; existing ids are left as they are. */
  async insertSeed(rows: NewAppRow[]): Promise<number> {
    if (rows.length === 0) return 0;
    const inserted = await this.db
      .insert(apps)
      .values(rows)
      .onConflictDoNothing({ target: apps.id })
      .returning({ id: apps.id });
    return inserted.length;
  }

  async update(
    id: string,
    change: { status?: string; stage?: string },
  ): Promise<AppRow | null> {
    const [row] = await this.db
      .update(apps)
      .set({ ...change, updatedAt: new Date() })
      .where(eq(apps.id, id))
      .returning();
    return row ?? null;
  }

  async delete(id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(apps)
      .where(eq(apps.id, id))
      .returning({ id: apps.id });
    return deleted.length > 0;
  }
}

/** Drizzle wraps the driver's error: walk the causes for Postgres' unique violation. */
export function isUniqueViolation(error: unknown): boolean {
  for (
    let e = error as { code?: string; cause?: unknown } | undefined;
    e;
    e = e.cause as typeof e
  ) {
    if (e.code === '23505') return true;
  }
  return false;
}
