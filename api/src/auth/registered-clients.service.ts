import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Database } from '../db/database.ts';
import { apps } from '../db/schema.ts';

const CACHE_MS = 30_000;

/**
 * The OIDC client ids of the apps in the App Registry (their manifests'
 * `auth.oidcClientId`), each with the ids of the apps that name it. An app
 * registered in the shell may call GET /me with its own user's access token,
 * to learn whether an OEF admin is viewing as someone, and services learn
 * from it which app is calling. Cached for 30 seconds; installing or
 * removing an app clears it.
 */
@Injectable()
export class RegisteredClients {
  private cache: { apps: Map<string, string[]>; until: number } | null = null;

  constructor(@InjectDrizzle() private readonly db: Database) {}

  async has(clientId: string): Promise<boolean> {
    return (await this.appsFor(clientId)).length > 0;
  }

  /** The registry ids of the apps whose manifest names this client, if any. */
  async appsFor(clientId: string): Promise<string[]> {
    if (!this.cache || this.cache.until < Date.now()) {
      const rows = await this.db
        .select({ id: apps.id, clientId: apps.oidcClientId })
        .from(apps);
      const byClient = new Map<string, string[]>();
      for (const row of rows) {
        const key = row.clientId.toLowerCase();
        byClient.set(key, [...(byClient.get(key) ?? []), row.id]);
      }
      this.cache = { apps: byClient, until: Date.now() + CACHE_MS };
    }
    return this.cache.apps.get(clientId.toLowerCase()) ?? [];
  }

  forget(): void {
    this.cache = null;
  }
}
