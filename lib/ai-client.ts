/**
 * Shared chat client for the calculator's AI routes.
 *
 * OpenRouter is preferred when OPENROUTER_API_KEY is set. Anthropic remains
 * a fallback when only ANTHROPIC_API_KEY is set. When neither key is set,
 * callers keep their existing mock responses so local dev and builds work.
 */

import Anthropic from "@anthropic-ai/sdk";

export const OPENROUTER_CHAT_COMPLETIONS_URL = "https://openrouter.ai/api/v1/chat/completions";
export const DEFAULT_OPENROUTER_MODEL = "anthropic/claude-sonnet-4.6";

export type AiProvider = "openrouter" | "anthropic" | "none";

export interface AiConfig {
  provider: AiProvider;
  apiKey: string | null;
  /** OpenRouter model id. Unused when the provider is Anthropic or none. */
  model: string;
}

type Env = Record<string, string | undefined>;

function trimmed(value: string | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Resolve which provider a request should use. OpenRouter wins when both keys exist. */
export function resolveAiConfig(env: Env = process.env): AiConfig {
  const openRouterKey = trimmed(env.OPENROUTER_API_KEY);
  const model = trimmed(env.OPENROUTER_MODEL) || DEFAULT_OPENROUTER_MODEL;
  if (openRouterKey) {
    return { provider: "openrouter", apiKey: openRouterKey, model };
  }
  const anthropicKey = trimmed(env.ANTHROPIC_API_KEY);
  if (anthropicKey) {
    return { provider: "anthropic", apiKey: anthropicKey, model };
  }
  return { provider: "none", apiKey: null, model };
}

export type AiUserPart =
  | { type: "text"; text: string }
  | { type: "pdf"; filename?: string; dataBase64: string }
  | { type: "image"; mediaType: string; dataBase64: string };

export interface ChatCompletionInput {
  system: string;
  user: string | AiUserPart[];
  maxTokens: number;
  temperature: number;
  /** Model id used only for the Anthropic SDK fallback. */
  anthropicModel: string;
}

export type OpenRouterContentPart =
  | { type: "text"; text: string }
  | { type: "file"; file: { filename: string; file_data: string } }
  | { type: "image_url"; image_url: { url: string } };

export interface OpenRouterChatRequest {
  url: string;
  headers: Record<string, string>;
  body: {
    model: string;
    max_tokens: number;
    temperature: number;
    messages: [
      { role: "system"; content: string },
      { role: "user"; content: string | OpenRouterContentPart[] },
    ];
  };
}

const IMAGE_MEDIA_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
type ImageMediaType = (typeof IMAGE_MEDIA_TYPES)[number];

/** Strip a data-URL prefix and whitespace so we never double-wrap base64. */
export function stripBase64Payload(value: string): string {
  const trimmedValue = value.trim();
  const match = /^data:[^;,]+;base64,([\s\S]*)$/i.exec(trimmedValue);
  return (match ? match[1] : trimmedValue).replace(/\s/g, "");
}

function pdfFilename(filename: string | undefined): string {
  const base = (filename || "les.pdf").split(/[/\\]/).pop() || "les.pdf";
  const cleaned = base.replace(/[^\w.\-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  if (!cleaned) return "les.pdf";
  return cleaned.toLowerCase().endsWith(".pdf") ? cleaned : `${cleaned}.pdf`;
}

function isImageMediaType(value: string): value is ImageMediaType {
  return (IMAGE_MEDIA_TYPES as readonly string[]).includes(value);
}

export function buildOpenRouterUserContent(user: string | AiUserPart[]): string | OpenRouterContentPart[] {
  if (typeof user === "string") return user;
  return user.map((part): OpenRouterContentPart => {
    if (part.type === "text") return { type: "text", text: part.text };
    if (part.type === "pdf") {
      return {
        type: "file",
        file: {
          filename: pdfFilename(part.filename),
          file_data: `data:application/pdf;base64,${stripBase64Payload(part.dataBase64)}`,
        },
      };
    }
    const mediaType = isImageMediaType(part.mediaType) ? part.mediaType : "image/jpeg";
    return {
      type: "image_url",
      image_url: { url: `data:${mediaType};base64,${stripBase64Payload(part.dataBase64)}` },
    };
  });
}

export function openRouterHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "HTTP-Referer": "https://unitedbenefits.com",
    "X-Title": "United Benefits Retirement Calculator",
  };
}

/** Full OpenRouter Chat Completions request, including PDF and image parts. */
export function buildOpenRouterChatRequest(
  input: ChatCompletionInput,
  model: string,
  apiKey: string
): OpenRouterChatRequest {
  return {
    url: OPENROUTER_CHAT_COMPLETIONS_URL,
    headers: openRouterHeaders(apiKey),
    body: {
      model,
      max_tokens: input.maxTokens,
      temperature: input.temperature,
      messages: [
        { role: "system", content: input.system },
        { role: "user", content: buildOpenRouterUserContent(input.user) },
      ],
    },
  };
}

type AnthropicTextBlock = { type: "text"; text: string };
type AnthropicDocumentBlock = {
  type: "document";
  source: { type: "base64"; media_type: "application/pdf"; data: string };
};
type AnthropicImageBlock = {
  type: "image";
  source: { type: "base64"; media_type: ImageMediaType; data: string };
};
export type AnthropicUserContent = string | Array<AnthropicTextBlock | AnthropicDocumentBlock | AnthropicImageBlock>;

/** Anthropic Messages content. Used only when OpenRouter is not configured. */
export function buildAnthropicUserContent(user: string | AiUserPart[]): AnthropicUserContent {
  if (typeof user === "string") return user;
  return user.map((part) => {
    if (part.type === "text") return { type: "text" as const, text: part.text };
    if (part.type === "pdf") {
      return {
        type: "document" as const,
        source: {
          type: "base64" as const,
          media_type: "application/pdf" as const,
          data: stripBase64Payload(part.dataBase64),
        },
      };
    }
    if (!isImageMediaType(part.mediaType)) {
      throw new Error(`Unsupported image type: ${part.mediaType}`);
    }
    return {
      type: "image" as const,
      source: {
        type: "base64" as const,
        media_type: part.mediaType,
        data: stripBase64Payload(part.dataBase64),
      },
    };
  });
}

function textFromOpenRouterContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object" && "text" in part && typeof (part as { text?: unknown }).text === "string") {
        return (part as { text: string }).text;
      }
      return "";
    })
    .filter(Boolean)
    .join("\n");
}

function textFromAnthropicMessage(message: Anthropic.Message): string {
  return message.content
    .filter((block) => block.type === "text")
    .map((block) => (block as { type: "text"; text: string }).text)
    .join("\n");
}

/** Send one chat completion. Throws when no provider is configured or the call fails. */
export async function completeChat(input: ChatCompletionInput): Promise<string> {
  const config = resolveAiConfig();
  if (config.provider === "none" || !config.apiKey) {
    throw new Error("No AI provider is configured");
  }

  if (config.provider === "openrouter") {
    const request = buildOpenRouterChatRequest(input, config.model, config.apiKey);
    const res = await fetch(request.url, {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify(request.body),
      cache: "no-store",
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`OpenRouter request failed (${res.status}): ${detail.slice(0, 300)}`);
    }
    const json = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
    const text = textFromOpenRouterContent(json.choices?.[0]?.message?.content);
    if (!text.trim()) throw new Error("OpenRouter returned an empty response");
    return text;
  }

  const client = new Anthropic({ apiKey: config.apiKey });
  const message = await client.messages.create({
    model: input.anthropicModel,
    max_tokens: input.maxTokens,
    temperature: input.temperature,
    system: input.system,
    messages: [{ role: "user", content: buildAnthropicUserContent(input.user) }],
  });
  const text = textFromAnthropicMessage(message);
  if (!text.trim()) throw new Error("Anthropic returned an empty response");
  return text;
}
