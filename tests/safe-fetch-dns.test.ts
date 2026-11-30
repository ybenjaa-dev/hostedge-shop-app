import { describe, expect, it } from "vitest";
import { FetchBlocked, fetchPublic, isPublicIp } from "@/features/mcp/safe-fetch";

describe("DNS rebinding guard", () => {
  it("knows public from private addresses", () => {
    for (const ip of ["93.184.216.34", "1.1.1.1", "172.32.0.1", "2606:4700::1111"]) expect(isPublicIp(ip)).toBe(true);
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "fe80::1", "fd00::1", "::ffff:10.0.0.1", "2001:db8::1", "2002:a00::1"]) expect(isPublicIp(ip)).toBe(false);
  });
  const ok = async () => new Response("ok");
  it("refuses a name that resolves to a private address, also after a redirect", async () => {
    await expect(fetchPublic("https://evil.example.com/a", 10, ok, { resolve: async () => ["93.184.216.34", "10.0.0.5"] })).rejects.toThrow(FetchBlocked);
    await expect(fetchPublic("https://gone.example.com/a", 10, ok, { resolve: async () => [] })).rejects.toThrow(FetchBlocked);
    const redirect = async (u: string | URL | Request) => (String(u).includes("start") ? new Response(null, { status: 302, headers: { location: "https://inner.example.com/x" } }) : new Response("ok"));
    await expect(fetchPublic("https://start.example.com/", 10, redirect, { resolve: async (h) => [h.startsWith("inner") ? "192.168.0.2" : "93.184.216.34"] })).rejects.toThrow(FetchBlocked);
  });
  it("fetches when every answer is public", async () => {
    await expect(fetchPublic("https://shop.example.com/a", 10, ok, { resolve: async () => ["93.184.216.34"] })).resolves.toHaveLength(2);
  });
});
