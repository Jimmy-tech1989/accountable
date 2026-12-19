import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthProblem, signIn } from "../../auth";
import { TextField } from "../../components/fields";
import styles from "./SignInPage.module.css";

const signInSchema = z.object({
  email: z.string().trim().min(1, "Email is required"),
  password: z.string().min(1, "Password is required"),
});

type SignInValues = z.input<typeof signInSchema>;

/** R54: shown at every address while signed out. App shows the page asked for once there's a session. */
export function SignInPage() {
  const [problem, setProblem] = useState<string | null>(null);
  const { register, handleSubmit, setFocus, formState } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting } = formState;

  useEffect(() => setFocus("email"), [setFocus]);

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setProblem(null);
    try {
      await signIn(email, password);
    } catch (e) {
      setProblem(e instanceof AuthProblem ? e.message : "Couldn't sign in. Please try again.");
    }
  });

  return (
    <main className={styles.page}>
      <section className={`panel ${styles.box}`}>
        <header className={styles.brand}>
          <div className={styles.logo} aria-hidden>
            A
          </div>
          <h1 className={styles.name}>Accountable</h1>
        </header>
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <TextField
            label="Email"
            type="email"
            autoComplete="username"
            error={errors.email?.message}
            {...register("email")}
          />
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register("password")}
          />
          {problem && (
            <p className={styles.problem} role="alert">
              {problem}
            </p>
          )}
          <button type="submit" className={`btn ${styles.submit}`} disabled={isSubmitting}>
            {isSubmitting ? "Signing in" : "Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}
