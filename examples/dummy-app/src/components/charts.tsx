'use client';

// The Overview charts, with GDS charts (Highcharts underneath). They are client
// components because they format values with functions; the charts themselves
// render safely on the server (a placeholder and the data table) and draw in
// the browser.
import { seriesColor } from '@open-earth-foundation/gds-charts';
import { ChartDataTable, LineChart, StackedBarChart, useColorScheme } from '@open-earth-foundation/gds-charts/react';
import { Card, SegmentedControl } from '@open-earth-foundation/gds-react';
import type { SeriesOptionsType } from 'highcharts';
import Link from 'next/link';
import { useState } from 'react';
import { EXAMPLE_PLAN, EXAMPLE_TREND, SECTORS, type SectorCode } from '@/lib/example';
import { tonnes, upToOneDecimal } from '@/lib/format';
import { useChartPreferences } from './chart-preferences';

/** The unit the person chose in Settings, and how to write values in it. */
function useUnit() {
  const preferences = useChartPreferences();
  const kilo = preferences.unit === 'kt';
  return {
    preferences,
    unit: kilo ? 'kt CO₂e' : 't CO₂e',
    scale: (value: number) => (kilo ? value / 1000 : value),
    format: kilo ? upToOneDecimal : tonnes,
  };
}

export interface ChartInventory {
  year: number;
  sectors: { code: string; emissions: number }[];
}

/** Emissions by sector for each of the person's inventories, as a stacked bar or a table. */
export function SectorChartCard({ inventories }: { inventories: ChartInventory[] }) {
  const { preferences, unit, scale, format } = useUnit();
  const mode = useColorScheme();
  const [view, setView] = useState<'chart' | 'table'>('chart');

  const years = inventories.map((inventory) => inventory.year).sort((a, b) => a - b);
  const categories = years.map(String);
  const shown = SECTORS.filter((sector) => preferences.sectors.includes(sector.code));
  const series = shown.map((sector) => ({
    name: sector.label,
    data: years.map((year) => {
      const value = inventories.find((inventory) => inventory.year === year)?.sectors.find((s) => s.code === sector.code);
      return value ? scale(value.emissions) : null;
    }),
  }));
  // A sector keeps its colour (its place in the full list) when others are hidden.
  const colours: SeriesOptionsType[] = shown.map((sector, i) => ({
    type: 'column',
    name: sector.label,
    data: [...series[i].data],
    color: seriesColor(SECTORS.findIndex((s) => s.code === sector.code) + 1, mode),
  }));
  const span = years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : String(years[0]);
  const title = `Emissions by sector, ${span}`;

  return (
    <Card
      eyebrow="From the inventories in this app"
      title="Emissions by sector"
      actions={
        <SegmentedControl.Root value={view} onValueChange={setView} aria-label="Show emissions by sector as">
          <SegmentedControl.Item value="chart">Chart</SegmentedControl.Item>
          <SegmentedControl.Item value="table">Table</SegmentedControl.Item>
        </SegmentedControl.Root>
      }
    >
      <div className="stack">
        {view === 'chart' ? (
          <StackedBarChart
            title={title}
            description={`Stacked columns: each inventory’s emissions by sector, in ${unit}.`}
            categories={categories}
            series={series}
            unit={unit}
            height={320}
            formatValue={format}
            options={{ series: colours }}
          />
        ) : (
          <ChartDataTable caption={title} categories={categories} series={series} unit={unit} formatValue={format} seriesLabel="Sector" />
        )}
        <p className="card-note">
          {years.length === 1 ? `One inventory so far: ${years[0]}. ` : ''}
          {shown.length < SECTORS.length ? (
            <>
              Showing {shown.length} of {SECTORS.length} sectors. <Link href="/?tab=settings">Change this in Settings</Link>.
            </>
          ) : (
            'Each sector keeps its colour in every chart.'
          )}
        </p>
      </div>
    </Card>
  );
}

/** Riverton's total over the years in the Prototype Lab, against the plan's 2030 target. Not the person's data. */
export function TrendChartCard() {
  const { preferences, unit, scale, format } = useUnit();
  const target = scale(EXAMPLE_PLAN.target2030);

  return (
    <Card eyebrow="Prototype Lab example" title="Riverton’s trend and the 2030 target">
      <div className="stack">
        <LineChart
          title={`Riverton’s total emissions, ${EXAMPLE_TREND[0].year}–${EXAMPLE_TREND[EXAMPLE_TREND.length - 1].year}`}
          description={`A line of Riverton’s total emissions in the Prototype Lab’s example data, in ${unit}${
            preferences.showTarget ? `, with the 2030 target of ${format(target)} ${unit}` : ''
          }.`}
          categories={EXAMPLE_TREND.map((point) => String(point.year))}
          series={[{ name: 'Total emissions', data: EXAMPLE_TREND.map((point) => scale(point.total)) }]}
          unit={unit}
          height={320}
          formatValue={format}
          reference={
            preferences.showTarget ? { value: target, label: `2030 target: ${format(target)} ${unit} (−30 % on 2019)` } : undefined
          }
        />
        <p className="card-note">
          The Lab’s figures, not the inventories in this app. The Lab simulates 2024 and 2025. The target is from the {EXAMPLE_PLAN.name}
          {preferences.showTarget ? '.' : ', hidden in Settings.'}
        </p>
      </div>
    </Card>
  );
}
