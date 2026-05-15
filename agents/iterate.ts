/**
 * UI Iterate Agent — Accepts feedback + current component tree, outputs updates.
 *
 * Enables the feedback loop: user sees preview → provides feedback → agent updates.
 */
import { HumanMessage } from '@langchain/core/messages';
import { createModel, createLogger, createSSEResponse, CATALOG_PROMPT } from './_shared';

const logger = createLogger('iterate');

const SYSTEM_PROMPT = `You are an expert UI designer iterating on an existing A2UI component tree based on user feedback.

TODAY: ${new Date().toISOString().slice(0, 10)}

## Your Task

You receive:
1. The current component tree (JSON array)
2. The current data model (JSON object)
3. User feedback describing what to change

You must output the COMPLETE updated component tree and data model incorporating the feedback.

## Output Format

Respond with ONLY a valid JSON object:
{
  "surfaceId": "ui-1",
  "components": [...],
  "data": {}
}

## Component Catalog

${CATALOG_PROMPT}

## Rules

- Preserve the surfaceId from the input
- Keep components that don't need changing as-is
- You may add, modify, or remove components based on feedback
- Maintain valid parent-child relationships (children IDs must exist)
- Always keep a "root" component
- Respond in the SAME LANGUAGE as the user's feedback
- Be precise: if the user says "make the title bigger", just change the variant, don't redesign everything
- Use interactive components (Tabs, Switch, Button, TextField, Select, Slider) where appropriate — the preview is LIVE and users can interact with these
- For navigation between sections/pages, use Tabs (not static links)`;

export async function onRequest(context: any) {
    const { request } = context;
    const { surfaceId, components, data, feedback } = request?.body ?? {};

    if (!feedback) {
        return new Response(JSON.stringify({ error: 'Missing feedback' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }
    if (!components || !Array.isArray(components)) {
        return new Response(JSON.stringify({ error: 'Missing components array' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    let modelInstance;
    try {
        modelInstance = createModel();
    } catch (e) {
        return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }

    const signal = request?.signal as AbortSignal | undefined;

    const userMessage = `Current component tree:
\`\`\`json
${JSON.stringify(components, null, 2)}
\`\`\`

Current data model:
\`\`\`json
${JSON.stringify(data || {}, null, 2)}
\`\`\`

User feedback: ${feedback}`;

    async function* stream(): AsyncGenerator<string> {
        let totalInput = 0, totalOutput = 0;

        try {
            logger.log(`Iterating on "${feedback.slice(0, 80)}"`);
            yield `data: ${JSON.stringify({ type: 'thinking', content: 'Applying changes...' })}\n\n`;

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
            let jsonStr = text.trim();
            if (jsonStr.startsWith('```')) {
                jsonStr = jsonStr.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
            }

            try {
                const parsed = JSON.parse(jsonStr);
                const sid = parsed.surfaceId || surfaceId || 'ui-1';
                const updatedComponents = parsed.components || [];
                const updatedData = parsed.data || {};

                yield `data: ${JSON.stringify({ type: 'a2ui', message: { type: 'updateComponents', surfaceId: sid, components: updatedComponents } })}\n\n`;

                if (updatedData && Object.keys(updatedData).length > 0) {
                    yield `data: ${JSON.stringify({ type: 'a2ui', message: { type: 'updateDataModel', surfaceId: sid, path: '/', value: updatedData } })}\n\n`;
                }
            } catch {
                yield `data: ${JSON.stringify({ type: 'error_message', content: 'Failed to parse iteration result.' })}\n\n`;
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
