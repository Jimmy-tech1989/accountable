import { SearchBox } from "./SearchBox";
import styles from "./TopBar.module.css";
import { UserMenu } from "./UserMenu";

/** Across the top of every page: search on the left, the user menu on the right. */
export function TopBar() {
  return (
    <header className={styles.bar}>
      <SearchBox />
      <UserMenu />
    </header>
  );
}
