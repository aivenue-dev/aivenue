import http from "node:http";
import { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import LlamaCpp from "./LlamaCpp.js";
import OpenAI from "./OpenAI.js";

interface Captured {
  url: string;
  body: any;
}

describe("llama.cpp chat", () => {
  const requests: Captured[] = [];
  let server: http.Server;
  let apiBase: string;

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let data = "";
      req.on("data", (chunk) => (data += chunk));
      req.on("end", () => {
        requests.push({ url: req.url ?? "", body: JSON.parse(data || "{}") });
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        res.write(
          `data: ${JSON.stringify({
            id: "1",
            object: "chat.completion.chunk",
            created: 0,
            model: "Coder",
            choices: [
              { index: 0, delta: { content: "hi" }, finish_reason: null },
            ],
          })}\n\n`,
        );
        res.end("data: [DONE]\n\n");
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    apiBase = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  });

  afterAll(() => {
    server.close();
  });

  async function chat(llm: OpenAI, reasoning: boolean | undefined) {
    requests.length = 0;
    let text = "";
    for await (const message of llm.streamChat(
      [{ role: "user", content: "hello" }],
      new AbortController().signal,
      { reasoning },
    )) {
      text += message.content;
    }
    return { text, request: requests[0] };
  }

  test("uses the server's chat endpoint and turns thinking off", async () => {
    const llm = new LlamaCpp({ model: "Coder", apiBase });
    const { text, request } = await chat(llm, false);
    expect(text).toBe("hi");
    expect(request.url).toBe("/chat/completions");
    expect(request.body.messages).toEqual([{ role: "user", content: "hello" }]);
    expect(request.body.chat_template_kwargs).toEqual({
      enable_thinking: false,
    });
  });

  test("leaves the template alone when reasoning isn't turned off", async () => {
    const llm = new LlamaCpp({ model: "Coder", apiBase });
    for (const reasoning of [true, undefined]) {
      const { request } = await chat(llm, reasoning);
      expect(request.body.chat_template_kwargs).toBeUndefined();
    }
  });

  test("openai provider pointing at a local server turns thinking off", async () => {
    const llm = new OpenAI({ model: "Coder", apiBase: `${apiBase}v1/` });
    const { request } = await chat(llm, false);
    expect(request.url).toBe("/v1/chat/completions");
    expect(request.body.chat_template_kwargs).toEqual({
      enable_thinking: false,
    });
  });

  test("never sent to api.openai.com", () => {
    const llm = new OpenAI({ model: "gpt-4o", apiKey: "k" });
    const body = llm["modifyChatBody"](
      { model: "gpt-4o", messages: [] },
      { model: "gpt-4o", reasoning: false },
    );
    expect((body as any).chat_template_kwargs).toBeUndefined();
  });
});
