import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gt, isNull, sql } from 'drizzle-orm';
import type { Database } from '../db/database.ts';
import {
  people,
  type PersonRow,
  viewAs,
  type ViewAsRow,
} from '../db/schema.ts';

/** Queries on people and "view as". No rules here: see ViewAsService. */
@Injectable()
export class PeopleRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** Records a visit: inserts the person or updates their name, email and last visit. */
  async recordVisit(person: {
    sub: string;
    email: string | null;
    name: string | null;
  }): Promise<void> {
    await this.db
      .insert(people)
      .values({ ...person, lastSeenAt: new Date() })
      .onConflictDoUpdate({
        target: people.sub,
        set: { email: person.email, name: person.name, lastSeenAt: sql`now()` },
      });
  }

  list(): Promise<PersonRow[]> {
    return this.db
      .select()
      .from(people)
      .orderBy(sql`${people.name} asc nulls last`, asc(people.email));
  }

  async find(sub: string): Promise<PersonRow | null> {
    const [row] = await this.db
      .select()
      .from(people)
      .where(eq(people.sub, sub));
    return row ?? null;
  }

  /** The actor's open view that has not run out, with the person viewed. */
  async openView(
    actorSub: string,
  ): Promise<{ view: ViewAsRow; person: PersonRow } | null> {
    const [row] = await this.db
      .select({ view: viewAs, person: people })
      .from(viewAs)
      .innerJoin(people, eq(people.sub, viewAs.targetSub))
      .where(
        and(
          eq(viewAs.actorSub, actorSub),
          isNull(viewAs.endedAt),
          gt(viewAs.endsAt, sql`now()`),
        ),
      )
      .orderBy(sql`${viewAs.startedAt} desc`)
      .limit(1);
    return row ?? null;
  }

  /** Ends the actor's open views and starts a new one, in one transaction. */
  async startView(view: {
    actorSub: string;
    actorEmail: string | null;
    targetSub: string;
    endsAt: Date;
  }): Promise<ViewAsRow> {
    return this.db.transaction(async (tx) => {
      await tx
        .update(viewAs)
        .set({ endedAt: sql`now()` })
        .where(and(eq(viewAs.actorSub, view.actorSub), isNull(viewAs.endedAt)));
      const [inserted] = await tx.insert(viewAs).values(view).returning();
      return inserted;
    });
  }

  /** Ends the actor's open views. Returns how many it ended. */
  async endViews(actorSub: string): Promise<number> {
    const ended = await this.db
      .update(viewAs)
      .set({ endedAt: sql`now()` })
      .where(and(eq(viewAs.actorSub, actorSub), isNull(viewAs.endedAt)))
      .returning({ id: viewAs.id });
    return ended.length;
  }
}
