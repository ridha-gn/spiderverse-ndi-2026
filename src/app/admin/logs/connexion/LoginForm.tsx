"use client";

import { useActionState, useState } from "react";
import { login, type LoginState } from "../_lib/actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);
  const [shown, setShown] = useState(false);
  // After every answer from the server (a new state object, even with the same message), the password
  // is hidden again, so a refused one never stays on screen.
  const [answered, setAnswered] = useState(state);
  if (state !== answered) {
    setAnswered(state);
    setShown(false);
  }
  return (
    <form action={formAction} className="mt-6 space-y-4" noValidate>
      <div>
        <label htmlFor="username" className="block text-sm text-mist">
          Identifiant
        </label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          defaultValue="jury"
          required
          className="mt-1 min-h-11 w-full rounded-[6px] border border-thread bg-panel px-3 py-2.5 text-base text-silk focus:border-glow"
        />
      </div>
      <div>
        <label htmlFor="password" className="block text-sm text-mist">
          Mot de passe
        </label>
        <div className="relative mt-1">
          <input
            id="password"
            name="password"
            type={shown ? "text" : "password"}
            autoComplete="current-password"
            // Shown as text, it must still never reach a cloud spellchecker nor be "corrected" on a phone.
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            required
            aria-describedby={state.error ? "login-error" : undefined}
            className="min-h-11 w-full rounded-[6px] border border-thread bg-panel py-2.5 pl-3 pr-24 text-base text-silk focus:border-glow"
          />
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-controls="password"
            aria-label={shown ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="absolute inset-y-0 right-0 inline-flex min-h-11 min-w-11 items-center px-3 text-sm font-semibold text-glow underline underline-offset-4 hover:text-silk"
          >
            {shown ? "Masquer" : "Afficher"}
          </button>
        </div>
      </div>
      {state.error && (
        <p id="login-error" role="alert" className="border-l-2 border-bug pl-3 text-sm text-bug">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        data-track="Se connecter (admin logs)"
        className="logs-cta min-h-11 w-full rounded-[6px] bg-glow px-4 font-semibold text-night hover:bg-silk disabled:opacity-60"
      >
        {pending ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
