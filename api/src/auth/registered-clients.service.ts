import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Database } from '../db/database.js';
import { apps } from '../db/schema.js';

const CACHE_MS = 30_000;

/**
 * The OIDC client ids of the apps in the App Registry (their manifests'
 * `auth.oidcClientId`). An app registered in the shell may call GET /me with
 * its own user's access token, to learn whether an OEF admin is viewing as
 * someone. Cached for 30 seconds; installing or removing an app clears it.
 */
@Injectable()
export class RegisteredClients {
  private cache: { ids: Set<string>; until: number } | null = null;

  constructor(@InjectDrizzle() private readonly db: Database) {}

  async has(clientId: string): Promise<boolean> {
    if (!this.cache || this.cache.until < Date.now()) {
      const rows = await this.db
        .selectDistinct({ clientId: apps.oidcClientId })
        .from(apps);
      this.cache = {
        ids: new Set(rows.map((row) => row.clientId.toLowerCase())),
        until: Date.now() + CACHE_MS,
      };
    }
    return this.cache.ids.has(clientId.toLowerCase());
  }

  forget(): void {
    this.cache = null;
  }
}
