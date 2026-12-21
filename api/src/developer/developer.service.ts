import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { IdentityProfileService } from '../auth/identity-profile.service.js';
import type { ShellUser } from '../auth/shell-user.js';
import {
  type DsAppManifest,
  type Stage,
  WELL_KNOWN_PATH,
} from '../registry/manifest.js';
import {
  isUniqueViolation,
  RegistryRepository,
} from '../registry/registry.repository.js';
import { RegistryService } from '../registry/registry.service.js';
import type { AppRow, PublishRequestRow } from '../db/schema.js';
import {
  type ChangeApp,
  type DeveloperApp,
  type DeveloperOverview,
  type PublishApp,
  type PublishRequestResponse,
  type RegisterApp,
  type ReviewQueue,
  toRequestResponse,
} from './developer.types.js';
import {
  type IdentityClient,
  IdentityDeveloperClient,
} from './identity-developer.client.js';
import { PublishRequestsRepository } from './publish-requests.repository.js';

/** The app's address is enough: its manifest is at /.well-known/ds-app.json. */
export function manifestAddress(appUrl: string): string {
  const url = new URL(appUrl);
  if (url.pathname === '/' || url.pathname === '')
    url.pathname = WELL_KNOWN_PATH;
  return url.href;
}

const ALREADY_WAITING = 'This app is already waiting for the Tech Team.';

/**
 * Self-service apps. A developer registers their app's sign-in in the identity
 * service, through here: it starts in testing, so only they can sign in. To be
 * on the home, a developer who isn't approved yet asks, and the Tech Team
 * approves (which approves the developer too) or declines. An approved
 * developer's apps go on the home at once, and the Tech Team can take one down.
 *
 * Every identity call carries the caller's own token: the developer's for their
 * apps, the Tech Team member's when they review.
 *
 * OpenEarth Identity and this database share no transaction, so a change that
 * spans both orders its steps to fail safe: the steps that can be undone run
 * first and are undone if a later one fails (see `undoingOnFailure`), and an
 * app never stays on the home with its sign-in closed.
 */
@Injectable()
export class DeveloperService {
  private readonly logger = new Logger(DeveloperService.name);

  constructor(
    private readonly identity: IdentityDeveloperClient,
    private readonly requests: PublishRequestsRepository,
    private readonly registry: RegistryService,
    private readonly registryRows: RegistryRepository,
    private readonly profiles: IdentityProfileService,
  ) {}

  async overview(
    user: ShellUser,
    authorization: string | undefined,
  ): Promise<DeveloperOverview> {
    const [developer, clients, requests, rows] = await Promise.all([
      this.identity.me(authorization),
      this.identity.listClients(authorization),
      this.requests.byDeveloper(user.sub),
      this.registryRows.list(),
    ]);
    const apps: DeveloperApp[] = clients.map((client) => {
      const latest = requests.find((row) => row.clientId === client.clientId);
      const home = homeRowFor(rows, client.clientId);
      return {
        client,
        request: latest ? toRequestResponse(latest) : null,
        onHome: home
          ? {
              id: home.id,
              stage: home.stage as Stage,
              status: home.status as 'live' | 'in-design',
            }
          : null,
      };
    });
    return {
      developer: {
        sub: developer.sub,
        email: developer.email,
        name: developer.name,
        approved: developer.approved,
        approvedAt: developer.approvedAt,
      },
      apps,
    };
  }

  /** Registers an app's sign-in, in testing. The secret is in this answer only. */
  register(
    authorization: string | undefined,
    input: RegisterApp,
  ): Promise<IdentityClient & { secret: string }> {
    return this.identity.createClient(authorization, {
      name: { en: input.name },
      ...(input.description ? { description: { en: input.description } } : {}),
      ...(input.logoUri ? { logoUri: input.logoUri } : {}),
      redirectUris: input.redirectUris,
    });
  }

  change(
    authorization: string | undefined,
    clientId: string,
    input: ChangeApp,
  ): Promise<IdentityClient> {
    return this.identity.updateClient(authorization, clientId, {
      ...(input.name === undefined ? {} : { name: { en: input.name } }),
      ...(input.description === undefined
        ? {}
        : { description: { en: input.description } }),
      ...(input.logoUri === undefined ? {} : { logoUri: input.logoUri }),
      ...(input.redirectUris === undefined
        ? {}
        : { redirectUris: input.redirectUris }),
    });
  }

  newSecret(
    authorization: string | undefined,
    clientId: string,
  ): Promise<{ clientId: string; secret: string }> {
    return this.identity.newSecret(authorization, clientId);
  }

  /**
   * Takes the app off the home, closes its requests and deletes its sign-in.
   * The sign-in goes last: if deleting it fails, trying again finishes the
   * job, whereas with the sign-in gone first the app would stay on the home
   * with no way for its developer to remove it.
   */
  async remove(
    authorization: string | undefined,
    clientId: string,
  ): Promise<void> {
    // Theirs, or a 404: nobody removes someone else's app from the home here.
    await this.identity.getClient(authorization, clientId);
    for (const row of (await this.registryRows.list()).filter((app) =>
      sameClientId(app.oidcClientId, clientId),
    )) {
      await this.registry.remove(row.id);
    }
    await this.requests.withdrawAll(clientId);
    await this.identity.deleteClient(authorization, clientId);
  }

  /**
   * Puts the developer's app on the home, or asks the Tech Team to. Reads the
   * manifest at the app's address, which must name this app's client ID.
   */
  async publish(
    user: ShellUser,
    authorization: string | undefined,
    clientId: string,
    input: PublishApp,
  ): Promise<{ published: boolean; request: PublishRequestResponse }> {
    const client = await this.identity.getClient(authorization, clientId);
    const latest = await this.requests.latest(client.clientId);
    if (latest?.status === 'waiting')
      throw new ConflictException(ALREADY_WAITING);
    if (homeRowFor(await this.registryRows.list(), client.clientId))
      throw new ConflictException('This app is already on the home.');

    const manifestUrl = manifestAddressOrFail(input.appUrl);
    const manifest = await this.registry.readManifest(manifestUrl);
    assertManifestNamesClient(manifest, client.clientId, manifestUrl);
    if (await this.registryRows.find(manifest.id))
      throw new ConflictException(
        `An app with id "${manifest.id}" is already on the home. Give yours another id in its manifest.`,
      );

    const developer = await this.identity.me(authorization);
    const base = {
      clientId: client.clientId,
      appId: manifest.id,
      appName: manifest.name,
      developerSub: user.sub,
      developerEmail: developer.email,
      developerName: developer.name,
      organization: input.organization || null,
      purpose: input.purpose || null,
      appUrl: input.appUrl,
      manifestUrl,
      manifest: manifest as unknown as Record<string, unknown>,
      stage: input.stage,
    };

    // An app the Tech Team took down goes through them again.
    if (!developer.approved || latest?.status === 'taken-down') {
      if (!input.organization || !input.purpose)
        throw new BadRequestException(
          'Tell the Tech Team who is behind the app and what it does for cities.',
        );
      const row = await this.requests
        .insert({ ...base, status: 'waiting', review: 'review' })
        .catch((error: unknown) => {
          // Another request for this app was sent at the same moment.
          if (isUniqueViolation(error))
            throw new ConflictException(ALREADY_WAITING);
          throw error;
        });
      this.logger.log('App waiting for review', {
        id: row.id,
        clientId,
        developer: user.sub,
      });
      return { published: false, request: toRequestResponse(row) };
    }

    const row = await this.undoingOnFailure(
      'Publishing an app',
      { clientId: client.clientId },
      async (onFailure) => {
        await this.registry.installManifest(
          manifest,
          manifestUrl,
          user.sub,
          input.stage,
        );
        onFailure('take the app off the home', () =>
          this.registry.remove(manifest.id),
        );
        await this.identity.publish(authorization, client.clientId);
        if (client.testing)
          onFailure('put its sign-in back in testing', () =>
            this.identity.unpublish(authorization, client.clientId),
          );
        return this.requests.insert({
          ...base,
          status: 'published',
          review: 'direct',
          decidedAt: new Date(),
        });
      },
    );
    this.logger.log('App published by an approved developer', {
      id: row.id,
      clientId,
      developer: user.sub,
    });
    return { published: true, request: toRequestResponse(row) };
  }

  async queue(): Promise<ReviewQueue> {
    const [waiting, published, closed] = await Promise.all([
      this.requests.withStatus(['waiting'], 'oldest'),
      this.requests.withStatus(['published'], 'newest', 20),
      this.requests.withStatus(['declined', 'taken-down'], 'newest', 10),
    ]);
    return {
      waiting: waiting.map(toRequestResponse),
      published: published.map(toRequestResponse),
      closed: closed.map(toRequestResponse),
    };
  }

  /**
   * The Tech Team approves: the developer becomes an approved developer,
   * everyone may sign in to the app, and it goes on the home.
   */
  async approve(
    reviewer: ShellUser,
    authorization: string | undefined,
    id: string,
    stage?: Stage,
  ): Promise<PublishRequestResponse> {
    const request = await this.waiting(id);
    // Read again: the app may have changed since the developer asked.
    const manifest = await this.registry.readManifest(request.manifestUrl);
    assertManifestNamesClient(manifest, request.clientId, request.manifestUrl);
    const decidedBy = await this.reviewerEmail(reviewer, authorization);

    // Approving the developer comes last, as the one step not undone here. The
    // sign-in is in testing while a request waits (its developer can't publish
    // it yet, or the Tech Team took it down), so undoing puts it back there.
    const row = await this.undoingOnFailure(
      'Approving a request',
      { id, clientId: request.clientId },
      async (onFailure) => {
        await this.registry.installManifest(
          manifest,
          request.manifestUrl,
          request.developerSub,
          stage ?? (request.stage as Stage),
        );
        onFailure('take the app off the home', () =>
          this.registry.remove(manifest.id),
        );
        await this.identity.publish(authorization, request.clientId);
        onFailure('put its sign-in back in testing', () =>
          this.identity.unpublish(authorization, request.clientId),
        );
        await this.identity.approveDeveloper(
          authorization,
          request.developerSub,
        );
        return decided(
          await this.requests.decide(id, 'waiting', {
            status: 'published',
            decidedBy,
            // What went on the home, so a take-down finds it even when the
            // manifest changed since the developer asked.
            appId: manifest.id,
            appName: manifest.name,
            manifest: manifest as unknown as Record<string, unknown>,
            ...(stage ? { stage } : {}),
          }),
        );
      },
    );
    this.logger.log('App approved', { id, clientId: request.clientId });
    return toRequestResponse(row);
  }

  async decline(
    reviewer: ShellUser,
    authorization: string | undefined,
    id: string,
    reason: string,
  ): Promise<PublishRequestResponse> {
    await this.waiting(id);
    const row = decided(
      await this.requests.decide(id, 'waiting', {
        status: 'declined',
        reason,
        decidedBy: await this.reviewerEmail(reviewer, authorization),
      }),
    );
    return toRequestResponse(row);
  }

  /**
   * Off the home, and back to testing: only its developer can sign in again.
   * Off the home first, so a failure never leaves the app there with its
   * sign-in closed; every step can run again, so the Tech Team just retries.
   */
  async takeDown(
    reviewer: ShellUser,
    authorization: string | undefined,
    id: string,
    reason?: string,
  ): Promise<PublishRequestResponse> {
    const request = await this.requests.find(id);
    if (!request) throw new NotFoundException('No such request.');
    if (request.status !== 'published')
      throw new ConflictException(
        'This app isn’t on the home through a developer.',
      );
    const decidedBy = await this.reviewerEmail(reviewer, authorization);

    // Only this app: an admin may have removed it and installed another app
    // under the same id since.
    const home = await this.registryRows.find(request.appId);
    if (home && sameClientId(home.oidcClientId, request.clientId))
      await this.registry.remove(home.id);
    await this.identity
      .unpublish(authorization, request.clientId)
      .catch((error: unknown) => {
        // The developer may have deleted the app's sign-in already.
        if (!(error instanceof HttpException && error.getStatus() === 404))
          throw error;
      });
    const row = decided(
      await this.requests.decide(id, 'published', {
        status: 'taken-down',
        reason: reason || null,
        decidedBy,
      }),
    );
    this.logger.log('App taken down', { id, clientId: request.clientId });
    return toRequestResponse(row);
  }

  private async waiting(id: string) {
    const request = await this.requests.find(id);
    if (!request) throw new NotFoundException('No such request.');
    if (request.status !== 'waiting')
      throw new ConflictException('This request has been decided already.');
    return request;
  }

  private async reviewerEmail(
    reviewer: ShellUser,
    authorization: string | undefined,
  ): Promise<string | null> {
    const profile = await this.profiles.profile(reviewer, authorization);
    return profile.email;
  }

  /**
   * Runs a change that spans OpenEarth Identity and this database. Each step
   * that can be undone says how with `onFailure` once it is done. When a later
   * step throws, the steps done are undone, newest first, and the error is
   * thrown on. An undo that fails as well is logged, to be put right by hand,
   * and the caller still gets the first error.
   */
  private async undoingOnFailure<T>(
    change: string,
    context: Record<string, unknown>,
    run: (onFailure: OnFailure) => Promise<T>,
  ): Promise<T> {
    const undos: { what: string; undo: () => Promise<unknown> }[] = [];
    try {
      return await run((what, undo) => undos.push({ what, undo }));
    } catch (error) {
      for (const { what, undo } of undos.reverse()) {
        try {
          await undo();
        } catch (undoError) {
          this.logger.error(
            `${change} failed, and could not ${what}. Put it right by hand.`,
            { ...context, error: String(undoError) },
          );
        }
      }
      throw error;
    }
  }
}

type OnFailure = (what: string, undo: () => Promise<unknown>) => void;

/** Client ids compare without case, as everywhere in this API. */
function sameClientId(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

function homeRowFor(rows: AppRow[], clientId: string): AppRow | undefined {
  return rows.find((row) => sameClientId(row.oidcClientId, clientId));
}

/** A request `decide` moved on, or a 409 when someone else decided it first. */
function decided(row: PublishRequestRow | null): PublishRequestRow {
  if (!row)
    throw new ConflictException('This request has been decided already.');
  return row;
}

function manifestAddressOrFail(appUrl: string): string {
  try {
    return manifestAddress(appUrl);
  } catch {
    throw new BadRequestException(
      'Enter the app’s full address, starting with http:// or https://.',
    );
  }
}

/** The home trusts an app's manifest only for the app whose sign-in it names. */
function assertManifestNamesClient(
  manifest: DsAppManifest,
  clientId: string,
  manifestUrl: string,
): void {
  if (!sameClientId(manifest.auth.oidcClientId, clientId)) {
    throw new UnprocessableEntityException(
      `The manifest at ${manifestUrl} names the client ID "${manifest.auth.oidcClientId}", not this app’s "${clientId}". Set DS_OIDC_CLIENT_ID to ${clientId} in the app and try again.`,
    );
  }
}
