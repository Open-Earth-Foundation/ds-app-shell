'use client';

import { Badge, Button, Card, Checkbox, Radio, RadioGroup, Switch } from '@open-earth-foundation/gds-react';
import { SECTORS } from '@/lib/example';
import { DEFAULT_PREFERENCES, isDefault, saveChartPreferences, useChartPreferences } from './chart-preferences';

/** Settings that work: how the Overview charts look, saved in this browser. */
export function SettingsPanel() {
  const preferences = useChartPreferences();
  const save = (patch: Partial<typeof preferences>) => saveChartPreferences({ ...preferences, ...patch });
  const unitName = preferences.unit === 'kt' ? 'kt CO₂e' : 't CO₂e';
  const count = preferences.sectors.length;

  return (
    <div className="settings">
      <Card title="Charts on Overview" eyebrow="Saved in this browser">
        <div className="stack-lg">
          <p className="muted">
            Your choices change the charts on Overview straight away. They stay in this browser: other people, and your
            other devices, don’t see them.
          </p>

          <RadioGroup
            label="Show figures in"
            value={preferences.unit}
            onValueChange={(value) => save({ unit: value === 'kt' ? 'kt' : 't' })}
          >
            <Radio value="t">Tonnes of CO₂e (t CO₂e)</Radio>
            <Radio value="kt">Thousand tonnes of CO₂e (kt CO₂e)</Radio>
          </RadioGroup>

          <fieldset className="fieldset">
            <legend>Sectors in the charts</legend>
            {SECTORS.map((sector) => {
              const checked = preferences.sectors.includes(sector.code);
              return (
                <Checkbox
                  key={sector.code}
                  checked={checked}
                  // The last sector left stays in: a chart needs one.
                  disabled={checked && count === 1}
                  onCheckedChange={(next) =>
                    save({
                      sectors: SECTORS.map((s) => s.code).filter((code) =>
                        code === sector.code ? next : preferences.sectors.includes(code),
                      ),
                    })
                  }
                >
                  {sector.label}
                </Checkbox>
              );
            })}
            <p className="card-note">At least one sector stays in.</p>
          </fieldset>

          <Switch checked={preferences.showTarget} onCheckedChange={(next) => save({ showTarget: next })}>
            Show the 2030 target on the trend chart
          </Switch>

          <p className="settings__summary" aria-live="polite">
            Overview shows {count === SECTORS.length ? 'every sector' : `${count} of ${SECTORS.length} sectors`} in{' '}
            {unitName}, {preferences.showTarget ? 'with' : 'without'} the 2030 target.
          </p>

          <div className="actions">
            <Button
              variant="secondary"
              disabled={isDefault(preferences)}
              onClick={() => saveChartPreferences(DEFAULT_PREFERENCES)}
            >
              Reset to defaults
            </Button>
          </div>
        </div>
      </Card>

      <Card title="Email" actions={<Badge kind="neutral">Coming soon</Badge>}>
        <div className="stack">
          <Switch disabled checked={false}>
            Email me when the data warehouse has my inventory
          </Switch>
          <p className="card-note">Coming soon. This example app doesn’t send email, so this switch is off and does nothing.</p>
        </div>
      </Card>
    </div>
  );
}
