'use client';

// GDS components for server components. gds-react ships without
// 'use client', so its components cross the server/client line here.
// Namespaced parts (Table.Root…) are re-exported one by one, because a server
// component can't reach into a client module's objects. Client components
// import from '@open-earth-foundation/gds-react' directly.
import { AppShell, Drawer, Table } from '@open-earth-foundation/gds-react';

export {
  Alert,
  Badge,
  Button,
  Card,
  Citation,
  EvidenceBox,
  InfoIcon,
  KeyFigure,
  MissingValue,
  TextField,
} from '@open-earth-foundation/gds-react';

export const TableRoot = Table.Root;
export const TableHead = Table.Head;
export const TableBody = Table.Body;
export const TableRow = Table.Row;
export const TableHeaderCell = Table.HeaderCell;
export const TableCell = Table.Cell;

// AppShell's page parts only: the Digital Service top bar (DsTopBar) is the frame.
export const PageHeader = AppShell.PageHeader;
export const EmptyState = AppShell.Empty;

export const DrawerRoot = Drawer.Root;
export const DrawerTrigger = Drawer.Trigger;
export const DrawerPopup = Drawer.Popup;
export const DrawerClose = Drawer.Close;
