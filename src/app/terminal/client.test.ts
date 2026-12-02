import { describe, expect, it } from "vitest";
import { baseUrl, wantsText } from "./client";

const headers = (values: Record<string, string>) => new Headers(values);

describe("terminal or browser?", () => {
  it("sends command-line clients to the text version", () => {
    for (const agent of ["curl/8.7.1", "Wget/1.21.4", "HTTPie/3.2.2", "xh/0.22.0", "PowerShell/7.4"]) {
      expect(wantsText(headers({ "user-agent": agent, accept: "*/*" })), agent).toBe(true);
    }
  });

  it("keeps browsers on the web page, including their background requests", () => {
    const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
    expect(wantsText(headers({ "user-agent": chrome, accept: "text/html,application/xhtml+xml,*/*;q=0.8" }))).toBe(false);
    expect(wantsText(headers({ "user-agent": chrome, accept: "*/*", rsc: "1" }))).toBe(false);
    expect(wantsText(headers({ "user-agent": "curl/8.7.1", rsc: "1" }))).toBe(false);
  });

  it("serves text to any client that asks for plain text only", () => {
    expect(wantsText(headers({ "user-agent": "MyBot/1.0", accept: "text/plain" }))).toBe(true);
    expect(wantsText(headers({ "user-agent": "MyBot/1.0", accept: "text/plain, text/html" }))).toBe(false);
  });

  it("can be forced with ?format=texte, to show it in a browser", () => {
    expect(wantsText(headers({ "user-agent": "Mozilla/5.0" }), new URLSearchParams("format=texte"))).toBe(true);
  });

  it("writes commands with the visitor's own address, https except on this computer", () => {
    expect(baseUrl(headers({ host: "spiderverse-ndi.xyz" }))).toBe("https://spiderverse-ndi.xyz");
    expect(baseUrl(headers({ host: "localhost:3000" }))).toBe("http://localhost:3000");
    expect(baseUrl(headers({ host: "evil.example/<script>" }))).toBe("https://evil.examplescript");
  });
});
