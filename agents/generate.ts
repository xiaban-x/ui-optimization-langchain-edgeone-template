/**
 * UI Generate Agent — Accepts UI description, outputs A2UI component stream.
 *
 * Uses manual agent loop (no deepagents) for low token overhead.
 * Model outputs structured A2UI JSON which is streamed as SSE events.
 */
import { HumanMessage } from '@langchain/core/messages';
import { createModel, createLogger, createSSEResponse, CATALOG_PROMPT } from './_shared';

const logger = createLogger('generate');

const SYSTEM_PROMPT = `You are an expert UI designer and developer. You generate structured UI component trees using the A2UI protocol.

TODAY: ${new Date().toISOString().slice(0, 10)}

## A2UI Protocol

You output UI as a JSON object with these fields:
- surfaceId: a unique string ID (use "ui-1" for the first surface)
- components: a flat array of component objects, each with:
  - id: unique string ID (e.g., "root", "header", "card-1")
  - component: component type name from the catalog below
  - children: array of child component IDs (for containers)
  - ...other props specific to the component type
- data: optional object containing data referenced by components via JSON Pointer paths

## Output Format

Respond with ONLY a valid JSON object. Do NOT include markdown fences, explanations, or text outside the JSON.

## IMPORTANT: Use Interactive Components

The UI you generate will be rendered as a LIVE interactive preview. Users can interact with it in real-time.

YOU MUST use interactive components when the UI scenario calls for them:

- **Tabs**: Use for multi-section/multi-page navigation (blog categories, settings sections, dashboard tabs). Each tab panel is a child component. The tab labels and content switch automatically.
- **Button**: Use for actions. Buttons are clickable in the preview.
- **Switch/Checkbox**: Use for toggleable settings. They toggle on/off in the preview.
- **TextField/TextArea**: Use for input fields. Users can type in them.
- **Select**: Use for dropdown choices. Users can select options.
- **Slider**: Use for range inputs. Users can drag the slider.

DO NOT replace interactive elements with static Text components. For example:
- A blog with navigation → use Tabs (not a static list of links)
- A settings page → use Switch/Checkbox (not static badges)
- A form → use TextField/Select (not static text)
- A multi-step wizard → use Tabs with step labels

Example with interactive components:
{
  "surfaceId": "ui-1",
  "components": [
    {"id": "root", "component": "Column", "children": ["header", "tabs"], "gap": "16px", "padding": "24px"},
    {"id": "header", "component": "Text", "value": "My Blog", "variant": "h1"},
    {"id": "tabs", "component": "Tabs", "labels": ["Home", "About", "Contact"], "children": ["home-content", "about-content", "contact-content"]},
    {"id": "home-content", "component": "Column", "children": ["post1", "post2"], "gap": "12px"},
    {"id": "post1", "component": "Card", "children": ["post1-title", "post1-body"], "padding": "16px"},
    {"id": "post1-title", "component": "Text", "value": "First Post", "variant": "h3"},
    {"id": "post1-body", "component": "Text", "value": "Content of the first blog post..."},
    {"id": "post2", "component": "Card", "children": ["post2-title", "post2-body"], "padding": "16px"},
    {"id": "post2-title", "component": "Text", "value": "Second Post", "variant": "h3"},
    {"id": "post2-body", "component": "Text", "value": "Content of the second post..."},
    {"id": "about-content", "component": "Column", "children": ["about-text"]},
    {"id": "about-text", "component": "Text", "value": "This is a personal blog about technology and design."},
    {"id": "contact-content", "component": "Column", "children": ["name-field", "email-field", "msg-field", "submit-btn"], "gap": "12px"},
    {"id": "name-field", "component": "TextField", "label": "Name", "placeholder": "Your name"},
    {"id": "email-field", "component": "TextField", "label": "Email", "placeholder": "you@example.com", "type": "email"},
    {"id": "msg-field", "component": "TextArea", "label": "Message", "placeholder": "Write your message...", "rows": 4},
    {"id": "submit-btn", "component": "Button", "label": "Send Message", "variant": "primary", "fullWidth": true}
  ],
  "data": {}
}

## Component Catalog

${CATALOG_PROMPT}

## Design Principles

1. Use semantic component hierarchy (Column > Card > content)
2. Always include a "root" component as the top-level container
3. Use proper spacing via gap props (8px for tight, 16px for normal, 24px for sections)
4. Group related content in Cards
5. Use Grid for multi-column layouts, Row for inline elements
6. Keep the tree flat-ish — prefer wider trees over deeply nested ones
7. Use appropriate variants (h1 for page titles, h2 for sections, body for content)
8. Include realistic sample data in the data object for data-driven components (Table, Chart, Timeline)
9. Respond in the SAME LANGUAGE as the user's request
10. ALWAYS use Tabs for multi-page/multi-section navigation
11. ALWAYS use interactive form components (TextField, Select, Switch) instead of static text for user inputs
12. Include at least one Button for primary actions

## Style Preferences

If the user specifies a style:
- "modern": Clean lines, generous whitespace, subtle shadows, rounded corners
- "minimal": Maximum whitespace, thin borders, small text, monochrome accents
- "playful": Colorful badges, rounded elements, emoji-friendly, varied font sizes`;

export async function onRequest(context: any) {
    const { request } = context;
    const { description, style, theme } = request?.body ?? {};

    if (!description) {
        return new Response(JSON.stringify({ error: 'Missing description' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    let modelInstance;
    try {
        modelInstance = createModel();
    } catch (e) {
        return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }

    const signal = request?.signal as AbortSignal | undefined;

    let userMessage = `Design a UI for: ${description}`;
    if (style) userMessage += `\nStyle: ${style}`;
    if (theme) userMessage += `\nTheme: ${theme}`;

    async function* stream(): AsyncGenerator<string> {
        let totalInput = 0, totalOutput = 0;

        try {
            logger.log(`Generating UI: "${description.slice(0, 80)}"`);

            yield `data: ${JSON.stringify({ type: 'thinking', content: 'Designing UI components...' })}\n\n`;

            const response = await modelInstance.invoke([
                { role: 'system', content: SYSTEM_PROMPT },
                new HumanMessage(userMessage),
            ]);

            const msg = response as any;
            if (msg?.usage_metadata) {
                totalInput += msg.usage_metadata.input_tokens || 0;
                totalOutput += msg.usage_metadata.output_tokens || 0;
            }

            const text = typeof msg.content === 'string' ? msg.content : '';

            // Extract JSON from response (handle possible markdown fences)
            let jsonStr = text.trim();
            if (jsonStr.startsWith('```')) {
                jsonStr = jsonStr.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
            }

            try {
                const parsed = JSON.parse(jsonStr);
                const surfaceId = parsed.surfaceId || 'ui-1';
                const components = parsed.components || [];
                const data = parsed.data || {};

                // Emit A2UI messages
                yield `data: ${JSON.stringify({ type: 'a2ui', message: { type: 'createSurface', surfaceId, catalogId: 'ui-opt' } })}\n\n`;
                yield `data: ${JSON.stringify({ type: 'a2ui', message: { type: 'updateComponents', surfaceId, components } })}\n\n`;

                if (data && Object.keys(data).length > 0) {
                    yield `data: ${JSON.stringify({ type: 'a2ui', message: { type: 'updateDataModel', surfaceId, path: '/', value: data } })}\n\n`;
                }
            } catch {
                // If JSON parse fails, try to still deliver useful content
                yield `data: ${JSON.stringify({ type: 'error_message', content: 'Failed to parse UI structure. Model response was not valid JSON.' })}\n\n`;
                yield `data: ${JSON.stringify({ type: 'thinking', content: text.slice(0, 500) })}\n\n`;
            }
        } catch (e: unknown) {
            const error = e as Error;
            if (error.name === 'AbortError' || signal?.aborted) {
                // Normal
            } else if (error.message?.includes('terminated')) {
                logger.log('Stream terminated by runtime');
            } else {
                logger.error('Error:', error.message);
                yield `data: ${JSON.stringify({ type: 'error_message', content: error.message })}\n\n`;
            }
        }

        yield `data: ${JSON.stringify({ type: 'usage', input_tokens: totalInput, output_tokens: totalOutput, total_tokens: totalInput + totalOutput })}\n\n`;
        yield "data: [DONE]\n\n";
    }

    return createSSEResponse(stream(), signal);
}
