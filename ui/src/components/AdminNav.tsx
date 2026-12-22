import styles from "./AdminNav.module.css";

const LINKS = [
  { href: "/admin/apps", label: "Apps" },
  { href: "/admin/team", label: "Teams and roles" },
  { href: "/admin/people", label: "View as someone" },
] as const;

/** The Tech Team's pages, one link each, under the page's heading. */
export function AdminNav({ current }: { current: (typeof LINKS)[number]["href"] }) {
  return (
    <nav aria-label="Tech Team" className={styles.nav}>
      <ul>
        {LINKS.map((link) => (
          <li key={link.href}>
            <a href={link.href} aria-current={link.href === current ? "page" : undefined}>
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
