import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { currentMode, otherMode, setMode } from "../lib/mode";
import styles from "./Layout.module.css";

const LOOKS = {
  dark: { label: "Dark", icon: Moon },
  light: { label: "Light", icon: Sun },
};

/** R50: shows the mode it switches to. */
export function ModeToggle() {
  const [mode, setShownMode] = useState(currentMode);
  const next = otherMode(mode);
  const { label, icon: Icon } = LOOKS[next];

  function switchMode() {
    setMode(next);
    setShownMode(next);
  }

  return (
    <button
      type="button"
      className={`${styles.link} ${styles.toggle}`}
      aria-label={`Switch to ${next} mode`}
      onClick={switchMode}
    >
      <Icon size={22} strokeWidth={1.8} aria-hidden />
      {label}
    </button>
  );
}
