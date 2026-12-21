import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import {
  type NewPublishRequestRow,
  publishRequests,
  type PublishRequestRow,
} from '../db/schema.js';
import type { RequestStatus } from './developer.types.js';

/** Queries on publish_request. No rules here: see DeveloperService. */
@Injectable()
export class PublishRequestsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async insert(row: NewPublishRequestRow): Promise<PublishRequestRow> {
    const [inserted] = await this.db
      .insert(publishRequests)
      .values(row)
      .returning();
    return inserted;
  }

  async find(id: string): Promise<PublishRequestRow | null> {
    const [row] = await this.db
      .select()
      .from(publishRequests)
      .where(eq(publishRequests.id, id));
    return row ?? null;
  }

  /** A developer's requests, newest first. */
  byDeveloper(sub: string): Promise<PublishRequestRow[]> {
    return this.db
      .select()
      .from(publishRequests)
      .where(eq(publishRequests.developerSub, sub))
      .orderBy(desc(publishRequests.createdAt));
  }

  /** The newest request for this app, if any. */
  async latest(clientId: string): Promise<PublishRequestRow | null> {
    const [row] = await this.db
      .select()
      .from(publishRequests)
      .where(eq(publishRequests.clientId, clientId))
      .orderBy(desc(publishRequests.createdAt))
      .limit(1);
    return row ?? null;
  }

  withStatus(
    statuses: RequestStatus[],
    order: 'oldest' | 'newest',
    limit = 50,
  ): Promise<PublishRequestRow[]> {
    return this.db
      .select()
      .from(publishRequests)
      .where(inArray(publishRequests.status, statuses))
      .orderBy(
        order === 'oldest'
          ? asc(publishRequests.createdAt)
          : desc(publishRequests.decidedAt),
      )
      .limit(limit);
  }

  async decide(
    id: string,
    change: {
      status: RequestStatus;
      reason?: string | null;
      decidedBy?: string | null;
      stage?: string;
    },
  ): Promise<PublishRequestRow | null> {
    const [row] = await this.db
      .update(publishRequests)
      .set({ ...change, decidedAt: new Date() })
      .where(eq(publishRequests.id, id))
      .returning();
    return row ?? null;
  }

  /** Closes every open request of an app whose sign-in is being deleted. */
  async withdrawAll(clientId: string): Promise<void> {
    await this.db
      .update(publishRequests)
      .set({ status: 'withdrawn', decidedAt: new Date() })
      .where(
        and(
          eq(publishRequests.clientId, clientId),
          inArray(publishRequests.status, ['waiting', 'published']),
        ),
      );
  }
}
