"use client";

import { useActionState } from "react";
import { login, type LoginState } from "../_lib/actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);
  return (
    <form action={formAction} className="mt-6 space-y-4" noValidate>
      <div>
        <label htmlFor="username" className="block text-sm font-medium">
          Identifiant
        </label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          defaultValue="jury"
          required
          className="mt-1 w-full rounded-lg border border-line px-3 py-2.5 text-base"
        />
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-medium">
          Mot de passe
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-describedby={state.error ? "login-error" : undefined}
          className="mt-1 w-full rounded-lg border border-line px-3 py-2.5 text-base"
        />
      </div>
      {state.error && (
        <p id="login-error" role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        data-track="Se connecter (admin logs)"
        className="w-full rounded-xl bg-primary px-4 py-3 font-semibold text-white hover:bg-primary-700 disabled:opacity-60"
      >
        {pending ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
