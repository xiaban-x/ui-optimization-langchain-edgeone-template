/**
 * Shared utilities for all agent endpoints.
 * Centralizes model initialization and catalog prompt.
 */
import { ChatOpenAI } from '@langchain/openai';

/**
 * Initialize a chat model. Caches per model name.
 * Uses ChatOpenAI directly (not initChatModel) to avoid OPENAI_API_KEY env check.
 * Environment variables read directly from process.env (EdgeOne Pages injects them).
 */
const modelCache = new Map<string, ChatOpenAI>();

export function createModel(options?: { timeout?: number }): ChatOpenAI {
    const modelName = process.env.AI_MODEL || '@Pages/deepseek-v4-flash';
    const apiKey = process.env.AI_GATEWAY_API_KEY!;
    const baseURL = process.env.AI_GATEWAY_BASE_URL!;
    const cacheKey = `${modelName}:${baseURL}`;

    if (modelCache.has(cacheKey)) {
        return modelCache.get(cacheKey)!;
    }

    const headers: Record<string, string> = {};

    const model = new ChatOpenAI({
        model: modelName,
        apiKey,
        configuration: { baseURL, defaultHeaders: headers },
        timeout: options?.timeout ?? 300_000,
    });

    modelCache.set(cacheKey, model);
    return model;
}

/**
 * Create a logger with a consistent prefix.
 */
export function createLogger(name: string) {
    return {
        log(...args: unknown[]) { console.log(`[${name}][${new Date().toISOString()}]`, ...args); },
        error(...args: unknown[]) { console.error(`[${name}][${new Date().toISOString()}]`, ...args); },
    };
}

/**
 * Create an SSE response from an async generator.
 */
export function createSSEResponse(generator: AsyncGenerator<string>, signal?: AbortSignal): Response {
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
        async start(controller) {
            const heartbeat = setInterval(() => {
                try { controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'ping', ts: Date.now() })}\n\n`)); } catch {}
            }, 5_000);
            try {
                for await (const chunk of generator) {
                    if (signal?.aborted) break;
                    controller.enqueue(encoder.encode(chunk));
                }
            } catch (e) {
                const error = e as Error;
                if (error.name !== 'AbortError' && !signal?.aborted) {
                    controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'error_message', content: error.message })}\n\n`));
                }
            } finally {
                clearInterval(heartbeat);
                controller.close();
            }
        },
        cancel() {},
    });

    return new Response(readable, {
        status: 200,
        headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no',
        },
    });
}

/**
 * A2UI Component Catalog prompt — injected into agent system prompts.
 * Kept here (not in lib/) because agents are bundled separately from Next.js.
 */
export const CATALOG_PROMPT = `Available A2UI Components:

- Text: Text content with typography variants.
  Props: value (string, required), variant (h1|h2|h3|body|caption|code), weight (normal|medium|semibold|bold), color (string), align (left|center|right)

- Image: Displays an image.
  Props: src (string, required), alt (string), width (string), height (string), objectFit (cover|contain|fill|none), borderRadius (string)

- Icon: Lucide icon by name.
  Props: name (string, required), size (number), color (string)

- Badge: Colored status badge/tag.
  Props: text (string, required), variant (success|warning|error|info|neutral), size (sm|md|lg)

- Metric: Key metric with label, value, trend.
  Props: label (string, required), value (string, required), trend (up|down|neutral), trendValue (string), icon (string)

- CodeBlock: Formatted code display.
  Props: code (string, required), language (string), showLineNumbers (boolean)

- Row: Horizontal flex container.
  Props: gap (string), align (start|center|end|stretch), justify (start|center|end|between|around), wrap (boolean), padding (string)

- Column: Vertical flex container.
  Props: gap (string), align (start|center|end|stretch), padding (string), maxWidth (string)

- Card: Card container with border/shadow.
  Props: title (string), shadow (none|sm|md|lg), padding (string), border (boolean), borderRadius (string)

- List: Repeating list bound to data array.
  Props: dataPath (string, required — JSON Pointer to array), direction (vertical|horizontal), gap (string), divider (boolean)

- Grid: CSS grid container.
  Props: columns (number), gap (string), minChildWidth (string)

- Tabs: Tab container (one child per tab).
  Props: labels (array, required — tab label strings), defaultTab (number)

- Modal: Dialog overlay.
  Props: title (string), open (boolean), width (string)

- Divider: Horizontal/vertical line.
  Props: direction (horizontal|vertical), margin (string)

- Button: Clickable button.
  Props: label (string, required), variant (primary|secondary|outline|ghost|danger), size (sm|md|lg), icon (string), disabled (boolean), fullWidth (boolean)

- TextField: Single-line input.
  Props: label (string), placeholder (string), value (string), required (boolean), type (text|email|password|number|url)

- TextArea: Multi-line input.
  Props: label (string), placeholder (string), value (string), rows (number)

- Select: Dropdown selection.
  Props: label (string), options (array of {label, value}), value (string), placeholder (string)

- Checkbox: Boolean checkbox.
  Props: label (string, required), checked (boolean)

- Switch: Toggle switch.
  Props: label (string), checked (boolean)

- Slider: Range slider.
  Props: label (string), min (number), max (number), value (number), step (number)

- Table: Data table.
  Props: columns (array of {key, label, width?}, required), dataPath (string, required — JSON Pointer to rows), striped (boolean), compact (boolean)

- Timeline: Vertical timeline of events.
  Props: dataPath (string, required — JSON Pointer to [{title, description?, time?, status?}])

- Chart: Simple CSS chart (no library).
  Props: type (bar|line|pie, required), dataPath (string, required — JSON Pointer to [{label, value}]), title (string), height (string), color (string)

- Avatar: User avatar with image or initials.
  Props: src (string), name (string, required), size (sm|md|lg|xl)

- Progress: Progress bar.
  Props: value (number, required, 0-100), max (number), label (string), color (accent|success|warning|error), showValue (boolean)`;
