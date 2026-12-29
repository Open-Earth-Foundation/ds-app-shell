import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { IdentityProfileService } from '../auth/identity-profile.service.ts';
import type { ShellUser } from '../auth/shell-user.ts';
import {
  type DsAppManifest,
  type Stage,
  WELL_KNOWN_PATH,
} from '../registry/manifest.ts';
import {
  isUniqueViolation,
  RegistryRepository,
} from '../registry/registry.repository.ts';
import { RegistryService } from '../registry/registry.service.ts';
import type { AppRow, PublishRequestRow } from '../db/schema.ts';
import {
  type ChangeApp,
  type DeveloperApp,
  type DeveloperOverview,
  type PublishApp,
  type PublishRequestResponse,
  type RegisterApp,
  type ReviewQueue,
  toRequestResponse,
} from './developer.types.ts';
import {
  type IdentityClient,
  IdentityDeveloperClient,
} from './identity-developer.client.ts';
import { PublishRequestsRepository } from './publish-requests.repository.ts';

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
 * on the home, they ask, and the Tech Team reviews the app: every app, every
 * time, however many of the developer's apps are on the home already. The
 * request is OpenEarth Identity's too, so both show the same review: approving
 * lets everyone sign in there, declining declines it there with the same
 * reason, and a take-down puts it back in testing there.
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
   * Asks the Tech Team to put the developer's app on the home. Reads the
   * manifest at the app's address, which must name this app's client ID. The
   * request waits for review, in the shell and in OpenEarth Identity, where
   * it is the developer's request to let everyone sign in. An identity admin
   * reviews apps rather than asking, so their request waits here only.
   */
  async publish(
    user: ShellUser,
    authorization: string | undefined,
    clientId: string,
    input: PublishApp,
  ): Promise<PublishRequestResponse> {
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
    const row = await this.undoingOnFailure(
      'Asking for review',
      { clientId: client.clientId },
      async (onFailure) => {
        if (client.testing && !developer.isAdmin) {
          await this.identity.requestPublish(authorization, client.clientId);
          if (!client.publishRequestedAt)
            onFailure('take the request back in OpenEarth Identity', () =>
              this.identity.withdrawRequest(authorization, client.clientId),
            );
        }
        return this.requests
          .insert({
            clientId: client.clientId,
            appId: manifest.id,
            appName: manifest.name,
            developerSub: user.sub,
            developerEmail: developer.email,
            developerName: developer.name,
            organization: input.organization,
            purpose: input.purpose,
            appUrl: input.appUrl,
            manifestUrl,
            manifest: manifest as unknown as Record<string, unknown>,
            stage: input.stage,
            status: 'waiting',
          })
          .catch((error: unknown) => {
            // Another request for this app was sent at the same moment.
            if (isUniqueViolation(error))
              throw new ConflictException(ALREADY_WAITING);
            throw error;
          });
      },
    );
    this.logger.log('App waiting for review', {
      id: row.id,
      clientId,
      developer: user.sub,
    });
    return toRequestResponse(row);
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
   * The Tech Team approves this app: everyone may sign in to it (OpenEarth
   * Identity records the reviewer), and it goes on the home. It vouches for
   * this app only: the developer's next app is reviewed too.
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

    // Undoing puts the sign-in back in testing only if it was there: an app
    // whose sign-in an admin opened earlier stays open.
    const before = await this.identity.getClient(
      authorization,
      request.clientId,
    );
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
        if (before.testing)
          onFailure('put its sign-in back in testing', () =>
            this.identity.unpublish(authorization, request.clientId),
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

  /**
   * The Tech Team declines, saying why. The app stays in testing, and the
   * developer sees the reason here and in OpenEarth Identity, whose request
   * is declined first: if OpenEarth Identity doesn't answer, nothing changes
   * and the Tech Team tries again.
   */
  async decline(
    reviewer: ShellUser,
    authorization: string | undefined,
    id: string,
    reason: string,
  ): Promise<PublishRequestResponse> {
    const request = await this.waiting(id);
    await this.identity
      .declineRequest(authorization, request.clientId, reason)
      .catch((error: unknown) => {
        // Nothing waits there: the developer is an identity admin, or took it
        // back there, or deleted the app's sign-in.
        if (!isStatus(error, 404, 409)) throw error;
      });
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
      .unpublish(authorization, request.clientId, reason)
      .catch((error: unknown) => {
        // The developer may have deleted the app's sign-in already.
        if (!isStatus(error, 404)) throw error;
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

/** An answer from OpenEarth Identity with one of these statuses. */
function isStatus(error: unknown, ...statuses: number[]): boolean {
  return error instanceof HttpException && statuses.includes(error.getStatus());
}
