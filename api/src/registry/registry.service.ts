import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RegisteredClients } from '../auth/registered-clients.service.ts';
import type { Env } from '../config/env.ts';
import { IdentityDeveloperClient } from '../developer/identity-developer.client.ts';
import {
  addressesOffOrigin,
  type DsAppManifest,
  fetchManifest,
  ManifestFetchError,
  type Stage,
  validateManifest,
} from './manifest.ts';
import {
  isUniqueViolation,
  RegistryRepository,
} from './registry.repository.ts';
import {
  type AppResponse,
  type AppStatus,
  manifestToRow,
  toAppResponse,
} from './registry.types.ts';

/** Injection token for the fetch used to read manifests (tests replace it). */
export const MANIFEST_FETCH = Symbol('MANIFEST_FETCH');

/**
 * The App Registry: the list of Digital Service apps the shell shows, and
 * "installing" an app from its manifest URL.
 */
@Injectable()
export class RegistryService {
  private readonly logger = new Logger(RegistryService.name);

  constructor(
    private readonly repository: RegistryRepository,
    private readonly config: ConfigService<Env, true>,
    @Inject(MANIFEST_FETCH) private readonly fetchFn: typeof fetch,
    private readonly registeredClients: RegisteredClients,
    private readonly identity: IdentityDeveloperClient,
  ) {}

  async list(): Promise<AppResponse[]> {
    return (await this.repository.list()).map(toAppResponse);
  }

  async get(id: string): Promise<AppResponse> {
    const row = await this.repository.find(id);
    if (!row) throw new NotFoundException(`No app with id "${id}".`);
    return toAppResponse(row);
  }

  /**
   * An OEF admin installs an app: fetches /.well-known/ds-app.json from the
   * URL, validates it against the v0 schema and stores it at the end of the
   * launcher. Installing is the admin's review, so it also lets everyone sign
   * in to the app the manifest names, with the admin's own token: OpenEarth
   * Identity records who decided, and an app on the home is never closed to
   * sign in. If that fails, the app comes off the launcher again.
   */
  async install(
    manifestUrl: string,
    installedBy: string,
    authorization: string | undefined,
    stage?: Stage,
  ): Promise<AppResponse> {
    const manifest = await this.readManifest(manifestUrl);
    const app = await this.installManifest(
      manifest,
      manifestUrl,
      installedBy,
      stage,
    );
    const clientId = manifest.auth.oidcClientId;
    try {
      await this.identity.publish(authorization, clientId);
    } catch (error) {
      await this.remove(app.id).catch((undo: unknown) =>
        this.logger.error('Could not take the app off the launcher again', {
          id: app.id,
          error: String(undo),
        }),
      );
      // A 404 hides whether the app exists from anyone who may not review it.
      if (error instanceof HttpException && error.getStatus() === 404)
        throw new UnprocessableEntityException(
          `OpenEarth Identity can't open the sign-in "${clientId}" that the manifest names: it doesn't know it, or you aren't one of its admins.`,
        );
      throw error;
    }
    return app;
  }

  /**
   * Fetches a manifest from an allowed origin and checks it against ds-app.json
   * v0. 400 when it can't be read, 422 when it doesn't match.
   */
  async readManifest(manifestUrl: string): Promise<DsAppManifest> {
    let document: unknown;
    try {
      document = await fetchManifest(manifestUrl, {
        allowedOrigins: this.config.get('APP_MANIFEST_ALLOWED_ORIGINS', {
          infer: true,
        }),
        fetch: this.fetchFn,
      });
    } catch (error) {
      if (error instanceof ManifestFetchError)
        throw new BadRequestException(error.message);
      throw error;
    }

    const result = validateManifest(document);
    if (!result.ok) {
      throw new UnprocessableEntityException({
        message: 'The manifest does not match ds-app.json v0.',
        errors: result.errors,
      });
    }
    const offOrigin = addressesOffOrigin(
      result.manifest,
      new URL(manifestUrl).origin,
    );
    if (offOrigin.length > 0) {
      throw new UnprocessableEntityException({
        message: 'The manifest points to addresses outside the app.',
        errors: offOrigin,
      });
    }
    return result.manifest;
  }

  /** Stores a checked manifest at the end of the launcher. 409 if its id is taken. */
  async installManifest(
    manifest: DsAppManifest,
    manifestUrl: string,
    installedBy: string,
    stage?: Stage,
  ): Promise<AppResponse> {
    try {
      const row = await this.repository.insertLast({
        ...manifestToRow(manifest, manifestUrl, 'manifest'),
        // The admin's choice of step wins over the one the app proposes.
        ...(stage ? { stage } : {}),
        installedBy,
      });
      this.logger.log('App installed', {
        id: row.id,
        manifestUrl,
        installedBy,
      });
      this.registeredClients.forget();
      return toAppResponse(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          `An app with id "${manifest.id}" is already installed.`,
        );
      }
      throw error;
    }
  }

  async update(
    id: string,
    change: { status?: AppStatus; stage?: Stage },
  ): Promise<AppResponse> {
    if (change.status === 'live') {
      const current = await this.repository.find(id);
      if (!current) throw new NotFoundException(`No app with id "${id}".`);
      if (!current.entryUrl) {
        throw new UnprocessableEntityException(
          `"${current.name}" has no address to open yet, so it can't be live.`,
        );
      }
    }
    const row = await this.repository.update(id, change);
    if (!row) throw new NotFoundException(`No app with id "${id}".`);
    return toAppResponse(row);
  }

  /**
   * Removes an app for the Tech Team (Manage apps). An app a developer put on
   * the home is taken down instead: removing only its row would leave its
   * sign-in open to everyone and its request published.
   */
  async removeInstalled(id: string): Promise<void> {
    if (await this.repository.onHomeThroughDeveloper(id)) {
      throw new ConflictException(
        'A developer put this app on the home. Take it down under “Put on the home by developers”: that also sends it back to testing.',
      );
    }
    await this.remove(id);
  }

  async remove(id: string): Promise<void> {
    if (!(await this.repository.delete(id))) {
      throw new NotFoundException(`No app with id "${id}".`);
    }
    this.registeredClients.forget();
  }
}
