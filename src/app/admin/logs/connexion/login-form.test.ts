import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LoginForm } from "./LoginForm";

describe("LoginForm", () => {
  it("keeps the password out of spellcheck, autocorrect and autocapitalize, even when shown", () => {
    const html = renderToStaticMarkup(createElement(LoginForm));
    // HTML attribute names are case-insensitive; React writes them camelCase.
    const input = html.match(/<input[^>]*id="password"[^>]*>/)?.[0] ?? "";
    expect(input).toMatch(/spellcheck="false"/i);
    expect(input).toMatch(/autocapitalize="none"/i);
    expect(input).toMatch(/autocorrect="off"/i);
  });
});
