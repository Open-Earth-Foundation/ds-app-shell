import { TableBody, TableCell, TableHead, TableHeaderCell, TableRoot, TableRow } from "@/components/gds";
import type { ShellApp, TeamChange } from "@/lib/api";
import styles from "./team.module.css";
import { atTime, changeSentence } from "./words";

/** Who changed what, newest first: the last 50 changes. */
export function Changes({ changes, apps, scopeName }: { changes: TeamChange[]; apps: ShellApp[]; scopeName: string }) {
  return (
    <section className={styles.section} aria-labelledby="changes-heading">
      <div className={styles.sectionHead}>
        <h3 id="changes-heading">Changes</h3>
        <p className={styles.hint}>
          Every invitation, change of role or apps, and removal in {scopeName}, with who made it. Newest first.
        </p>
      </div>
      {changes.length ? (
        <div className={styles.tableScroll}>
          <TableRoot>
            <TableHead>
              <TableRow>
                <TableHeaderCell>When</TableHeaderCell>
                <TableHeaderCell>What happened</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {changes.map((change) => (
                <TableRow key={change.id}>
                  <TableCell>
                    <time dateTime={change.at} className={styles.when}>
                      {atTime(change.at)}
                    </time>
                  </TableCell>
                  <TableCell>{changeSentence(change, apps)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </TableRoot>
        </div>
      ) : (
        <p className={styles.empty}>No changes yet.</p>
      )}
    </section>
  );
}
