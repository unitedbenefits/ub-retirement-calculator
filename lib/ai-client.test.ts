import { describe, expect, it } from "vitest";
import {
  buildAnthropicUserContent,
  buildOpenRouterChatRequest,
  DEFAULT_OPENROUTER_MODEL,
  OPENROUTER_CHAT_COMPLETIONS_URL,
  resolveAiConfig,
  type ChatCompletionInput,
} from "@/lib/ai-client";

const input = (user: ChatCompletionInput["user"]): ChatCompletionInput => ({
  system: "Extract JSON only.",
  user,
  maxTokens: 400,
  temperature: 0,
  anthropicModel: "claude-sonnet-4-6",
});

describe("resolveAiConfig", () => {
  it("prefers OpenRouter and the default model", () => {
    expect(resolveAiConfig({ OPENROUTER_API_KEY: " or-key " })).toEqual({
      provider: "openrouter",
      apiKey: "or-key",
      model: DEFAULT_OPENROUTER_MODEL,
    });
    expect(DEFAULT_OPENROUTER_MODEL).toBe("anthropic/claude-sonnet-4.6");
  });

  it("uses OPENROUTER_MODEL when it is set", () => {
    expect(
      resolveAiConfig({
        OPENROUTER_API_KEY: "or-key",
        OPENROUTER_MODEL: " google/gemini-2.5-flash ",
        ANTHROPIC_API_KEY: "anthropic-key",
      }).model
    ).toBe("google/gemini-2.5-flash");
  });

  it("falls back to Anthropic only when OpenRouter is unset", () => {
    expect(resolveAiConfig({ ANTHROPIC_API_KEY: "anthropic-key" }).provider).toBe("anthropic");
    expect(resolveAiConfig({ OPENROUTER_API_KEY: "  ", ANTHROPIC_API_KEY: "anthropic-key" }).provider).toBe(
      "anthropic"
    );
  });

  it("is unconfigured when neither key is set", () => {
    expect(resolveAiConfig({}).provider).toBe("none");
    expect(resolveAiConfig({ OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: " " }).apiKey).toBeNull();
  });
});

describe("OpenRouter request formatting", () => {
  const request = buildOpenRouterChatRequest(
    input([
      { type: "pdf", filename: "My LES.pdf", dataBase64: "data:application/pdf;base64,QQ==" },
      { type: "image", mediaType: "image/png", dataBase64: "iVBORw0KGgo=" },
      { type: "text", text: "Extract the LES fields." },
    ]),
    "anthropic/claude-sonnet-4.6",
    "or-key"
  );

  it("posts a chat completion to OpenRouter with the selected model", () => {
    expect(request.url).toBe(OPENROUTER_CHAT_COMPLETIONS_URL);
    expect(request.headers.Authorization).toBe("Bearer or-key");
    expect(request.headers["Content-Type"]).toBe("application/json");
    expect(request.body.model).toBe("anthropic/claude-sonnet-4.6");
    expect(request.body.max_tokens).toBe(400);
    expect(request.body.temperature).toBe(0);
    expect(request.body.messages[0]).toEqual({ role: "system", content: "Extract JSON only." });
  });

  it("sends a PDF as a file block and an image as an image_url block", () => {
    expect(request.body.messages[1].content).toEqual([
      {
        type: "file",
        file: {
          filename: "My-LES.pdf",
          file_data: "data:application/pdf;base64,QQ==",
        },
      },
      {
        type: "image_url",
        image_url: { url: "data:image/png;base64,iVBORw0KGgo=" },
      },
      { type: "text", text: "Extract the LES fields." },
    ]);
  });

  it("keeps a text-only user message as a string", () => {
    const textRequest = buildOpenRouterChatRequest(input("Estimate benefits."), "anthropic/claude-sonnet-4.6", "k");
    expect(textRequest.body.messages[1].content).toBe("Estimate benefits.");
  });
});

describe("Anthropic fallback formatting", () => {
  it("keeps PDFs as document blocks and images as image blocks", () => {
    expect(
      buildAnthropicUserContent([
        { type: "pdf", filename: "les.pdf", dataBase64: "QQ==" },
        { type: "image", mediaType: "image/jpeg", dataBase64: "abc" },
      ])
    ).toEqual([
      {
        type: "document",
        source: { type: "base64", media_type: "application/pdf", data: "QQ==" },
      },
      {
        type: "image",
        source: { type: "base64", media_type: "image/jpeg", data: "abc" },
      },
    ]);
  });
});
