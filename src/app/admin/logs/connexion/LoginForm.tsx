"use client";

import { useActionState } from "react";
import { login, type LoginState } from "../_lib/actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);
  return (
    <form action={formAction} className="mt-6 space-y-4" noValidate>
      <div>
        <label htmlFor="username" className="block text-sm font-medium text-lavender">
          Identifiant
        </label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          defaultValue="jury"
          required
          className="mt-1 min-h-11 w-full rounded-lg border border-thread bg-night-deep px-3 py-2.5 text-base text-white"
        />
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-medium text-lavender">
          Mot de passe
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-describedby={state.error ? "login-error" : undefined}
          className="mt-1 min-h-11 w-full rounded-lg border border-thread bg-night-deep px-3 py-2.5 text-base text-white"
        />
      </div>
      {state.error && (
        <p id="login-error" role="alert" className="rounded-lg bg-[#3a1f2a] px-3 py-2 text-sm text-bug">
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
