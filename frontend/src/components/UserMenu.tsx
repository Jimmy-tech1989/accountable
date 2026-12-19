import * as Menu from "@radix-ui/react-dropdown-menu";
import { useQuery } from "@tanstack/react-query";
import { Check, KeyRound, LogOut, User } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "../api";
import { signOut } from "../auth";
import { chooseMode, currentChoice, MODE_CHOICES, type ModeChoice } from "../lib/mode";
import type { Me } from "../types";
import { ChangePasswordDialog } from "./ChangePasswordDialog";
import styles from "./UserMenu.module.css";

const MODE_NAMES: Record<ModeChoice, string> = { light: "Light", dark: "Dark", system: "System" };

/** R59: who is signed in, the theme, changing the password and signing out. */
export function UserMenu() {
  const { data: me, isError } = useQuery({ queryKey: ["me"], queryFn: () => api.get<Me>("/me"), staleTime: Infinity });
  const [changingPassword, setChangingPassword] = useState(false);
  const passwordChosen = useRef(false);
  const button = useRef<HTMLButtonElement>(null);

  // Only once the menu has closed, or the two would fight over the focus.
  function openChosenDialog() {
    if (passwordChosen.current) setChangingPassword(true);
    passwordChosen.current = false;
  }

  return (
    <>
      <Menu.Root modal={false}>
        <Menu.Trigger ref={button} className={styles.button} aria-label="User menu">
          {me?.initials ?? <User size={18} aria-hidden />}
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content className={styles.menu} align="end" sideOffset={8} onCloseAutoFocus={openChosenDialog}>
            {me && (
              <Menu.Label className={styles.person}>
                <span className={styles.name}>{me.name}</span>
                <span className={styles.email}>{me.email}</span>
              </Menu.Label>
            )}
            {isError && <Menu.Label className={styles.heading}>Couldn't load your name</Menu.Label>}
            <ThemeChoices />
            <div className={styles.actions}>
              <Menu.Item className={styles.item} onSelect={() => (passwordChosen.current = true)}>
                <KeyRound size={16} aria-hidden />
                Change password
              </Menu.Item>
              <Menu.Item className={styles.item} onSelect={() => void signOut()}>
                <LogOut size={16} aria-hidden />
                Sign out
              </Menu.Item>
            </div>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
      {changingPassword && (
        <ChangePasswordDialog onClose={() => setChangingPassword(false)} returnFocus={() => button.current?.focus()} />
      )}
    </>
  );
}

function ThemeChoices() {
  return (
    <Menu.RadioGroup value={currentChoice()} onValueChange={(choice) => chooseMode(choice as ModeChoice)}>
      <Menu.Label className={styles.heading}>Theme</Menu.Label>
      {MODE_CHOICES.map((choice) => (
        <Menu.RadioItem key={choice} value={choice} className={styles.item}>
          <span className={styles.mark}>
            <Menu.ItemIndicator>
              <Check size={16} aria-hidden />
            </Menu.ItemIndicator>
          </span>
          {MODE_NAMES[choice]}
        </Menu.RadioItem>
      ))}
    </Menu.RadioGroup>
  );
}
