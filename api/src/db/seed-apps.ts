import type { DsAppManifest } from '../registry/manifest.js';

/**
 * The nine apps of the Prototype Lab, in its launcher order (manifest.json),
 * with name, stage, tagline and workstream from each modules/<id>/module.json.
 * Ids reuse ds-data-architecture's Application taxonomy where it has one
 * (inventory → ghgi, risk → crva, cap, report); the other five keep the lab's
 * id until the data team names them.
 *
 * All nine are "In design": no real app exists yet. The tenth, the Dummy app
 * (examples/dummy-app), is live: an example app with example data, so the
 * shell, sign-in and the data warehouse can be shown without suggesting that a
 * real app is ready.
 */
export interface SeedApp {
  manifest: DsAppManifest;
  manifestUrl: string | null;
}

const inDesign = (
  id: string,
  name: string,
  stage: DsAppManifest['stage'],
  tagline: string,
  workstream: string,
  icon: string,
): SeedApp => ({
  manifestUrl: null,
  manifest: {
    manifestVersion: '0',
    id,
    name,
    tagline,
    stage,
    workstream,
    ownerSquad: workstream,
    status: 'in-design',
    version: '0.0.0',
    launch: { mode: 'link' },
    auth: { oidcClientId: `${id}-tbd`, requiredPermission: 'view-app' },
    icon,
  },
});

const dummy = (base: string): SeedApp => {
  const root = base.replace(/\/+$/, '');
  return {
    manifestUrl: `${root}/.well-known/ds-app.json`,
    manifest: {
      manifestVersion: '0',
      id: 'dummy',
      name: 'Dummy app',
      tagline:
        'An example app with example data, to show how apps work in Digital Service',
      stage: 'Other',
      workstream: 'App Shell',
      ownerSquad: 'App Shell',
      status: 'live',
      version: '0.1.0',
      entryUrl: `${root}/`,
      launch: { mode: 'link' },
      auth: { oidcClientId: 'dummy-app', requiredPermission: 'view-app' },
      icon: 'grid',
      healthUrl: `${root}/api/health`,
      frontchannelLogoutUrl: `${root}/auth/frontchannel-logout`,
      records: {
        snapshotsUrl: `${root}/api/records/snapshots`,
        contract: 'dummy-to-warehouse',
      },
    },
  };
};

export function seedApps(urls: { dummy: string }): SeedApp[] {
  return [
    inDesign(
      'ghgi',
      'Inventory',
      'Plan',
      'Create your inventory to plan and track progress',
      'GHGI',
      'activity',
    ),
    inDesign(
      'crva',
      'Risk assessment',
      'Plan',
      'Assess vulnerability indicators and climate change hazards',
      'CRVA',
      'shield',
    ),
    inDesign(
      'cap',
      'Climate action plan',
      'Plan',
      'Design your city’s climate action plan one action at a time',
      'CAP',
      'list',
    ),
    inDesign(
      'hiap',
      'Action prioritisation',
      'Plan',
      'Find the actions with the highest impact for your city',
      'HIAP',
      'target',
    ),
    inDesign(
      'actions',
      'Actions',
      'Implement',
      'Follow each action from plan to delivery',
      'Implement',
      'flag',
    ),
    inDesign(
      'finance',
      'Finance',
      'Implement',
      'Prepare and finance your climate actions',
      'Finance Tooling',
      'coins',
    ),
    inDesign(
      'monitor',
      'Monitor',
      'Monitor',
      'Keep an eye on your data and progress over time',
      'Report & Monitor',
      'eye',
    ),
    inDesign(
      'report',
      'Report',
      'Report',
      'Report your city’s progress to Global Covenant of Mayors',
      'Report & Monitor',
      'clipboard',
    ),
    inDesign(
      'knowledge',
      'Knowledge hub',
      'Across the journey',
      'Find globally sourced and verified articles and papers',
      'Implement',
      'book',
    ),
    dummy(urls.dummy),
  ];
}
