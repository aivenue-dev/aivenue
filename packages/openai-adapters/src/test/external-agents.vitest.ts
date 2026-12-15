import { describe, expect, test } from "vitest";
import {
  EXTERNAL_AGENTS,
  summarizeToolCall,
  unwrapShellCommand,
} from "../apis/externalAgents/agents.js";
import {
  ExternalAgentApi,
  type ExternalAgentChatParams,
} from "../apis/externalAgents/ExternalAgentApi.js";
import { runExternalAgent } from "../apis/externalAgents/runAgent.js";
import {
  TOOL_LINE_MARKER,
  type AgentEvent,
  type ExternalAgentDefinition,
} from "../apis/externalAgents/types.js";

function parseAll(agent: ExternalAgentDefinition, lines: unknown[]) {
  const parse = agent.createParser();
  return lines.flatMap((line) => parse(line));
}

describe("agent output parsers", () => {
  test("Claude Code: session, streamed text, tool calls, errors", () => {
    const events = parseAll(EXTERNAL_AGENTS["claude-code"], [
      { type: "system", subtype: "init", session_id: "s1" },
      {
        type: "stream_event",
        event: {
          type: "content_block_delta",
          delta: { type: "text_delta", text: "Hi" },
        },
      },
      {
        type: "assistant",
        message: {
          content: [
            { type: "text", text: "Hi" },
            { type: "tool_use", name: "Read", input: { file_path: "a.txt" } },
          ],
        },
      },
      { type: "result", is_error: true, subtype: "error_max_turns" },
    ]);
    expect(events).toEqual<AgentEvent[]>([
      { type: "session", id: "s1" },
      { type: "text", text: "Hi" },
      { type: "tool", summary: "Read a.txt" },
      { type: "error", message: "run ended with error_max_turns" },
    ]);
  });

  test("Codex: thread, separated messages, commands and file changes", () => {
    const events = parseAll(EXTERNAL_AGENTS.codex, [
      { type: "thread.started", thread_id: "t1" },
      { type: "item.completed", item: { type: "agent_message", text: "One" } },
      {
        type: "item.started",
        item: { type: "command_execution", command: "/bin/bash -lc 'ls'" },
      },
      {
        type: "item.completed",
        item: { type: "file_change", changes: [{ path: "b.ts", kind: "add" }] },
      },
      { type: "item.completed", item: { type: "agent_message", text: "Two" } },
      { type: "turn.failed", error: { message: "quota" } },
    ]);
    expect(events).toEqual<AgentEvent[]>([
      { type: "session", id: "t1" },
      { type: "text", text: "One" },
      { type: "tool", summary: "Run ls" },
      { type: "tool", summary: "Create b.ts" },
      { type: "text", text: "\n\nTwo" },
      { type: "error", message: "quota" },
    ]);
  });

  test("Antigravity: deltas, single DONE answers, tools, end", () => {
    const step = (step_update: object) => ({
      event: "step_update",
      step_update,
    });
    const events = parseAll(EXTERNAL_AGENTS.antigravity, [
      { event: "init", conversation_id: "c1" },
      step({
        step_type: "agent_response",
        step_index: 1,
        state: "ACTIVE",
        text_delta: "Hel",
      }),
      step({
        step_type: "agent_response",
        step_index: 1,
        state: "DONE",
        text_delta: "Hello",
      }),
      step({
        step_type: "tool",
        state: "DONE",
        tool_info: { name: "view_file", parameters: { path: "a.txt" } },
      }),
      step({
        step_type: "agent_response",
        step_index: 3,
        state: "DONE",
        text_delta: "Done",
      }),
      { event: "result", result: { status: "SUCCESS" } },
    ]);
    expect(events).toEqual<AgentEvent[]>([
      { type: "session", id: "c1" },
      { type: "text", text: "Hel" },
      { type: "tool", summary: "view_file a.txt" },
      { type: "text", text: "Done" },
      { type: "end" },
    ]);
  });

  test("Grok Build: streaming JSON events", () => {
    expect(
      parseAll(EXTERNAL_AGENTS["grok-build"], [
        { type: "available_commands", tools: ["read_file"] },
        { type: "thought", data: "Look" },
        { type: "text", data: "I'll " },
        {
          type: "tool_call",
          toolName: "read_file",
          rawInput: { target_file: "note.txt" },
        },
        { type: "tool_call_update", status: "completed" },
        { type: "usage", usage: {} },
        { type: "text", data: "Done" },
        { type: "end", stopReason: "end_turn", sessionId: "g1" },
      ]),
    ).toEqual<AgentEvent[]>([
      { type: "reasoning", text: "Look" },
      { type: "text", text: "I'll " },
      { type: "tool", summary: "read_file note.txt" },
      { type: "text", text: "Done" },
      { type: "session", id: "g1" },
    ]);
  });

  test("Mistral Vibe: entries with messages, reasoning and effects", () => {
    const entry = (id: string, fields: Record<string, unknown>) => ({
      id,
      sessionId: "v1",
      generationStatus: "completed",
      ...fields,
    });
    const events = parseAll(EXTERNAL_AGENTS["mistral-vibe"], [
      entry("u1", {
        type: "message",
        role: "user",
        content: [{ type: "text", text: "fix the test" }],
      }),
      entry("r1", { type: "reasoning", text: "Look first" }),
      entry("e1", {
        type: "effect",
        title: "file_system.read_file",
        detail: {
          toolName: "file_system.read_file",
          display: {
            settledVerb: "Read",
            settledMessage: "tests/auth.test.ts",
          },
          input: { filePath: "tests/auth.test.ts" },
        },
        state: { decision: "execute" },
      }),
      // The same entry again isn't shown twice
      entry("e1", { type: "effect", title: "file_system.read_file" }),
      entry("e2", {
        type: "effect",
        title: "file_system.bash",
        detail: {
          toolName: "file_system.bash",
          display: { summary: "bash: rm -rf dist" },
        },
        state: { decision: "skip" },
      }),
      entry("c1", { type: "callback", title: "Approve file_system.bash" }),
      {
        ...entry("a0", { type: "message", role: "assistant" }),
        generationStatus: "streaming",
      },
      entry("a1", {
        type: "message",
        role: "assistant",
        content: [{ type: "text", text: "Fixed." }],
      }),
    ]);
    expect(events).toEqual([
      { type: "session", id: "v1" },
      { type: "reasoning", text: "Look first" },
      { type: "tool", summary: "Read tests/auth.test.ts" },
      { type: "tool", summary: "bash: rm -rf dist (denied)" },
      { type: "text", text: "Fixed." },
    ]);
  });

  test("Mistral Vibe: approval, sessions and web search flags", () => {
    const args = (options: Record<string, unknown>) =>
      EXTERNAL_AGENTS["mistral-vibe"]
        .args({ prompt: "p", cwd: "/work", approval: "edit", ...options })
        .join(" ");
    expect(args({})).toContain("-p --output streaming --workdir /work");
    expect(args({ approval: "read-only" })).toContain("--approval-policy ask");
    expect(args({})).toContain("--approval-policy accept-edits");
    expect(args({ approval: "full" })).toContain(
      "--approval-policy auto-approve",
    );
    expect(args({ model: "devstral" })).toContain("--model devstral");
    // The model is fixed when the session starts
    expect(args({ model: "devstral", sessionId: "s1" })).not.toContain(
      "--model",
    );
    expect(args({ sessionId: "s1" })).toContain("--resume s1");
    expect(args({ webSearch: "off" })).toContain(
      "--disabled-tools web_search --disabled-tools web_fetch --disabled-tools connector_web_search*",
    );
  });

  test("web search modes map to each agent's flags", () => {
    const base = { prompt: "p", cwd: ".", approval: "edit" as const };
    const args = (provider: keyof typeof EXTERNAL_AGENTS, webSearch?: any) =>
      EXTERNAL_AGENTS[provider].args({ ...base, webSearch }).join(" ");

    expect(args("claude-code", "web")).toContain(
      "--allowedTools WebSearch,WebFetch",
    );
    expect(args("claude-code", "off")).toContain(
      "--disallowedTools WebSearch,WebFetch",
    );
    expect(args("claude-code")).not.toContain("WebSearch");
    expect(args("codex", "deep")).toContain('-c web_search="live"');
    expect(args("codex", "off")).toContain('-c web_search="disabled"');
    expect(args("grok-build", "off")).toContain(
      "--disallowed-tools web_search,web_fetch",
    );
    expect(args("grok-build", "web")).not.toContain("disallowed");
  });

  test("Aivenue's tool server is passed to Claude Code and Codex", () => {
    const base = { prompt: "p", cwd: ".", approval: "edit" as const };
    const url = "http://127.0.0.1:1234/abc/mcp";
    const claude = (webSearch: any, tools: string[]) =>
      EXTERNAL_AGENTS["claude-code"].args({
        ...base,
        webSearch,
        toolServer: { url, tools },
      });

    const memoryOnly = claude("web", ["memory", "search_past_chats"]);
    expect(memoryOnly.join(" ")).toContain(
      "--allowedTools mcp__aivenue__memory,mcp__aivenue__search_past_chats,WebSearch,WebFetch",
    );
    expect(memoryOnly.join(" ")).not.toContain("--disallowedTools");
    expect(memoryOnly[memoryOnly.indexOf("--mcp-config") + 1]).toContain(url);

    const withSearch = claude("web", ["search_web", "memory"]).join(" ");
    expect(withSearch).toContain(
      "--allowedTools mcp__aivenue__search_web,mcp__aivenue__memory,WebFetch",
    );
    expect(withSearch).toContain("--disallowedTools WebSearch");

    const codex = (tools: string[]) =>
      EXTERNAL_AGENTS.codex
        .args({ ...base, webSearch: "web", toolServer: { url, tools } })
        .join(" ");
    expect(codex(["memory"])).toContain('-c web_search="live"');
    expect(codex(["memory"])).toContain(
      `-c mcp_servers.aivenue.url=${JSON.stringify(url)}`,
    );
    expect(codex(["memory"])).toContain(
      '-c mcp_servers.aivenue.default_tools_approval_mode="approve"',
    );
    expect(codex(["search_web", "memory"])).toContain(
      '-c web_search="disabled"',
    );
  });

  test("tool summaries and shell commands", () => {
    expect(summarizeToolCall("Bash", { command: "npm  test\n" })).toBe(
      "Bash npm test",
    );
    expect(
      unwrapShellCommand(
        String.raw`"C:\Program Files\PowerShell\7\pwsh.exe" -Command "Get-Content a.txt"`,
      ),
    ).toBe("Get-Content a.txt");
    expect(unwrapShellCommand("git status")).toBe("git status");
  });

  test("OpenCode: session, separated text parts, reasoning, tools, errors", () => {
    const events = parseAll(EXTERNAL_AGENTS.opencode, [
      { type: "step_start", sessionID: "ses_1", part: { type: "step-start" } },
      { type: "reasoning", sessionID: "ses_1", part: { text: "Thinking" } },
      {
        type: "tool_use",
        sessionID: "ses_1",
        part: {
          tool: "glob",
          state: { status: "completed", input: { pattern: "*" } },
        },
      },
      { type: "text", sessionID: "ses_1", part: { text: "pong" } },
      { type: "text", sessionID: "ses_1", part: { text: "done" } },
      {
        type: "error",
        error: { name: "APIError", data: { message: "bad key" } },
      },
    ]);
    expect(events).toEqual<AgentEvent[]>([
      { type: "session", id: "ses_1" },
      { type: "reasoning", text: "Thinking" },
      { type: "tool", summary: "glob *" },
      { type: "text", text: "pong" },
      { type: "text", text: "\n\ndone" },
      { type: "error", message: "bad key" },
    ]);
  });

  test("Pi: session header, deltas, tool calls, errors, settled end", () => {
    const events = parseAll(EXTERNAL_AGENTS.pi, [
      { type: "session", version: 3, id: "p1", cwd: "/w" },
      {
        type: "message_update",
        assistantMessageEvent: { type: "thinking_delta", delta: "Hmm" },
      },
      {
        type: "message_update",
        assistantMessageEvent: { type: "text_delta", delta: "Hello " },
      },
      {
        type: "tool_execution_start",
        toolName: "bash",
        args: { command: "ls -la" },
      },
      { type: "auto_retry_end", success: false, finalError: "overloaded" },
      { type: "agent_end", willRetry: false },
      { type: "agent_settled", aborted: false },
    ]);
    expect(events).toEqual<AgentEvent[]>([
      { type: "session", id: "p1" },
      { type: "reasoning", text: "Hmm" },
      { type: "text", text: "Hello " },
      { type: "tool", summary: "bash ls -la" },
      { type: "error", message: "overloaded" },
      { type: "end" },
    ]);
  });

  test("Muse Code: session stream, output deltas, terminal record", () => {
    const record = (payload_type: string, payload: object) => ({
      schema_version: 1,
      stream: { kind: "session", id: "m1" },
      payload_type,
      payload,
    });
    const ok = parseAll(EXTERNAL_AGENTS["muse-code"], [
      record("run.lifecycle.started", {}),
      record("run.output.delta", { text: "echo: say pong" }),
      {
        stream: { kind: "exec.usage", id: "m1" },
        payload_type: "run.usage",
        payload: {},
      },
      record("run.terminal.completed", { terminal: "completed", reason: null }),
    ]);
    expect(ok).toEqual<AgentEvent[]>([
      { type: "session", id: "m1" },
      { type: "text", text: "echo: say pong" },
      { type: "end" },
    ]);

    const failed = parseAll(EXTERNAL_AGENTS["muse-code"], [
      record("run.terminal.failed", {
        terminal: "failed",
        reason: "authRequired",
      }),
    ]);
    expect(failed).toEqual<AgentEvent[]>([
      { type: "session", id: "m1" },
      { type: "error", message: "authRequired" },
      { type: "end" },
    ]);
  });

  test("Muse Code reads the prompt from a file the runner writes", async () => {
    const agent: ExternalAgentDefinition = {
      ...fakeAgent(""),
      promptFile: true,
      args: ({ promptFile }) => [
        "-e",
        `console.log(JSON.stringify({ events: [{ type: "text", text: require("fs").readFileSync(process.argv[1], "utf8") }] }))`,
        promptFile ?? "",
      ],
      stdin: () => "",
    };
    const events: AgentEvent[] = [];
    for await (const event of runExternalAgent(
      agent,
      {
        prompt: "line one\nline two",
        cwd: process.cwd(),
        approval: "edit",
      },
      new AbortController().signal,
    )) {
      events.push(event);
    }
    expect(events).toEqual<AgentEvent[]>([
      { type: "text", text: "line one\nline two" },
    ]);
  });
});

/**
 * A fake agent: a Node script that prints JSON lines. It echoes the prompt it
 * got on stdin and the session it was asked to resume.
 */
function fakeAgent(script: string): ExternalAgentDefinition {
  return {
    displayName: "Fake",
    command: process.execPath,
    installUrl: "https://example.invalid",
    args: ({ sessionId }) => ["-e", script, sessionId ?? ""],
    stdin: ({ prompt }) => prompt,
    createParser: () => (line) => line.events as AgentEvent[],
  };
}

const ECHO_AGENT = `
let input = "";
process.stdin.on("data", (d) => (input += d));
process.stdin.on("end", () => {
  const resumed = process.argv[1] || "none";
  const events = [
    { type: "session", id: "session-" + input.length },
    { type: "tool", summary: "Read " + process.cwd() + "/a.txt" },
    { type: "text", text: "resumed=" + resumed + " prompt=" + JSON.stringify(input) },
  ];
  console.log(JSON.stringify({ events }));
});`;

async function reply(
  api: ExternalAgentApi,
  messages: { role: "system" | "user" | "assistant"; content: string }[],
) {
  let content = "";
  for await (const chunk of api.chatCompletionStream(
    { model: "default", messages, stream: true },
    new AbortController().signal,
  )) {
    content += chunk.choices[0]?.delta?.content ?? "";
  }
  return content;
}

describe("ExternalAgentApi", () => {
  test("runs a turn and resumes the session on the next one", async () => {
    const cwd = process.cwd();
    const api = new ExternalAgentApi(
      { provider: "claude-code", env: { cwd } },
      fakeAgent(ECHO_AGENT),
    );

    const first = await reply(api, [
      { role: "system", content: "not forwarded" },
      { role: "user", content: "hello" },
    ]);
    expect(first).toBe(
      `*${TOOL_LINE_MARKER}Read a.txt*\n\nresumed=none prompt="hello"`,
    );

    const second = await reply(api, [
      { role: "user", content: "hello" },
      { role: "assistant", content: first },
      { role: "user", content: "again" },
    ]);
    // "hello" is 5 characters, so the first run reported session-5
    expect(second).toContain('resumed=session-5 prompt="again"');
  });

  test("passes the earlier conversation when there is no session", async () => {
    const api = new ExternalAgentApi(
      { provider: "claude-code" },
      fakeAgent(ECHO_AGENT),
    );
    const content = await reply(api, [
      { role: "user", content: "first" },
      { role: "assistant", content: "answer" },
      { role: "user", content: "second" },
    ]);
    expect(content).toContain("resumed=none");
    expect(content).toContain("User: first");
    expect(content).toContain("Assistant: answer");
  });

  test("reports agent errors and failed exits", async () => {
    const failing = new ExternalAgentApi(
      { provider: "codex" },
      fakeAgent(
        `console.log(JSON.stringify({ events: [{ type: "error", message: "not signed in" }] }))`,
      ),
    );
    await expect(
      reply(failing, [{ role: "user", content: "hi" }]),
    ).rejects.toThrow("Fake: not signed in");

    const crashing = new ExternalAgentApi(
      { provider: "codex" },
      fakeAgent(`process.stderr.write("boom"); process.exit(3)`),
    );
    await expect(
      reply(crashing, [{ role: "user", content: "hi" }]),
    ).rejects.toThrow("Fake exited with code 3: boom");
  });

  test("deep research mode adds the research instructions to the prompt", async () => {
    const api = new ExternalAgentApi(
      { provider: "claude-code" },
      fakeAgent(ECHO_AGENT),
    );
    let content = "";
    for await (const chunk of api.chatCompletionStream(
      {
        model: "default",
        messages: [{ role: "user", content: "compare A and B" }],
        stream: true,
        web_search: "deep",
      } as ExternalAgentChatParams & { stream: true },
      new AbortController().signal,
    )) {
      content += chunk.choices[0]?.delta?.content ?? "";
    }
    expect(content).toContain("Deep research mode is on");
    expect(content).toContain("compare A and B");
  });

  test("saved memories start a fresh session, not a resumed one", async () => {
    const api = new ExternalAgentApi(
      { provider: "claude-code" },
      fakeAgent(ECHO_AGENT),
    );
    const send = async (messages: any[]) => {
      let content = "";
      for await (const chunk of api.chatCompletionStream(
        {
          model: "default",
          messages,
          stream: true,
          memory_prompt: "# Memory\n\nPrefers pnpm",
        } as ExternalAgentChatParams & { stream: true },
        new AbortController().signal,
      )) {
        content += chunk.choices[0]?.delta?.content ?? "";
      }
      return content;
    };
    expect(await send([{ role: "user", content: "hi" }])).toContain(
      "Prefers pnpm",
    );
  });

  test("an agent can be given an API key in its environment", async () => {
    // Prints the API key it got
    const script = `console.log(JSON.stringify({ events: [{ type: "text", text: process.env.FAKE_API_KEY ?? "none" }] }));`;
    const agent: ExternalAgentDefinition = {
      ...fakeAgent(script),
      apiKeyEnv: "FAKE_API_KEY",
      args: () => ["-e", script],
    };
    const run = async (options: Record<string, unknown>) => {
      const events: AgentEvent[] = [];
      for await (const event of runExternalAgent(
        agent,
        { prompt: "hi", cwd: ".", approval: "edit", ...options },
        new AbortController().signal,
      )) {
        events.push(event);
      }
      return events;
    };
    expect(await run({ apiKey: "sk-test" })).toEqual([
      { type: "text", text: "sk-test" },
    ]);
    expect(await run({})).toEqual([{ type: "text", text: "none" }]);
  });

  test("explains when the agent isn't installed", async () => {
    const api = new ExternalAgentApi(
      { provider: "codex" },
      {
        ...fakeAgent(""),
        command: "aivenue-agent-that-does-not-exist",
      },
    );
    await expect(reply(api, [{ role: "user", content: "hi" }])).rejects.toThrow(
      "isn't installed",
    );
  });

  test("is chat-only", async () => {
    const api = new ExternalAgentApi({ provider: "claude-code" });
    await expect(api.embed()).rejects.toThrow("runs as a chat agent");
  });
});
