import http from "node:http";
import { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";

import { fetchwithRequestOptions } from "./fetch.js";

const servers: http.Server[] = [];

async function listenOn(host: string): Promise<number | undefined> {
  const server = http.createServer((_req, res) => res.end("ok"));
  servers.push(server);
  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, host, resolve);
    });
  } catch {
    return undefined; // address family not available on this machine
  }
  return (server.address() as AddressInfo).port;
}

afterEach(async () => {
  await Promise.all(
    servers
      .splice(0)
      .map((server) => new Promise((resolve) => server.close(resolve))),
  );
});

// upstream Continue issue 13339: "localhost" was rewritten to 127.0.0.1,
// so a server listening only on ::1 could not be reached.
describe("fetching localhost", () => {
  it("reaches a server that listens on IPv6 loopback only", async (ctx) => {
    const port = await listenOn("::1");
    if (port === undefined) {
      ctx.skip();
    }
    const response = await fetchwithRequestOptions(
      `http://localhost:${port}/health`,
    );
    expect(await response.text()).toBe("ok");
  });

  it("reaches a server that listens on IPv4 loopback only", async () => {
    const port = await listenOn("127.0.0.1");
    const response = await fetchwithRequestOptions(
      `http://localhost:${port}/health`,
    );
    expect(await response.text()).toBe("ok");
  });
});
