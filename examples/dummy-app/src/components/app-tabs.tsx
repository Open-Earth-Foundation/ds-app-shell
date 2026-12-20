'use client';

import { Tabs, TooltipProvider } from '@open-earth-foundation/gds-react';
import { useSearchParams } from 'next/navigation';
import { type ReactNode, useState } from 'react';

export const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'inventory', label: 'Inventory' },
  { value: 'sources', label: 'Sources' },
  { value: 'settings', label: 'Settings' },
] as const;

export type TabValue = (typeof TABS)[number]['value'];

const toTab = (value: string | null): TabValue =>
  TABS.some((tab) => tab.value === value) ? (value as TabValue) : 'overview';

/**
 * The app's sections as GDS Tabs. The address holds the open tab (?tab=inventory),
 * so a link, a reload or a server action's redirect opens the right one. Only the
 * open panel is in the page: Base UI unmounts the others.
 */
export function AppTabs({ panels }: { panels: Record<TabValue, ReactNode> }) {
  const fromUrl = toTab(useSearchParams().get('tab'));
  const [tab, setTab] = useState<TabValue>(fromUrl);
  // A new address (a link to ?tab=…, a redirect) wins over the last click.
  const [seen, setSeen] = useState(fromUrl);
  if (fromUrl !== seen) {
    setSeen(fromUrl);
    setTab(fromUrl);
  }

  const open = (value: TabValue) => {
    setTab(value);
    // Keep the tab in the address; drop the last action's message so a reload doesn't repeat it.
    const params = new URLSearchParams(window.location.search);
    params.delete('done');
    params.delete('error');
    if (value === 'overview') params.delete('tab');
    else params.set('tab', value);
    const query = params.toString();
    window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
  };

  return (
    <TooltipProvider>
      <Tabs.Root value={tab} onValueChange={(value) => open(toTab(String(value)))} className="app-tabs">
        <Tabs.List aria-label="Sections of the Dummy app">
          {TABS.map((item) => (
            <Tabs.Tab key={item.value} value={item.value}>
              {item.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        {TABS.map((item) => (
          <Tabs.Panel key={item.value} value={item.value} className="tab-panel">
            {panels[item.value]}
          </Tabs.Panel>
        ))}
      </Tabs.Root>
    </TooltipProvider>
  );
}
