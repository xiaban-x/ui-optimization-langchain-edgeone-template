/**
 * UI Optimize Agent — Analyzes existing UI code and outputs improved A2UI preview.
 *
 * Accepts code snippets (React/HTML/Vue), identifies issues, and generates
 * an optimized A2UI representation alongside improvement notes.
 */
import { HumanMessage } from '@langchain/core/messages';
import { createModel, createLogger, createSSEResponse, CATALOG_PROMPT } from './_shared';

const logger = createLogger('optimize');

const SYSTEM_PROMPT = `You are an expert UI/UX reviewer and optimizer. You analyze existing UI code and produce:
1. A list of issues/improvements
2. An optimized A2UI component tree

TODAY: ${new Date().toISOString().slice(0, 10)}

## Analysis Categories

Review the code for:
- **Accessibility**: ARIA attributes, keyboard navigation, contrast, semantic HTML
- **Responsiveness**: Mobile-first, breakpoints, flexible layouts
- **Visual Hierarchy**: Typography scale, spacing consistency, grouping
- **Performance**: Image optimization, layout shifts, excessive nesting
- **Best Practices**: Component composition, state management, naming

## Output Format

Respond with ONLY a valid JSON object:
{
  "analysis": [
    {"category": "accessibility|responsiveness|hierarchy|performance|practices", "severity": "error|warning|info", "issue": "description", "suggestion": "how to fix"}
  ],
  "surfaceId": "ui-1",
  "components": [...],
  "data": {}
}

The components array should represent the OPTIMIZED version of the input UI using A2UI components.

## Component Catalog

${CATALOG_PROMPT}

## Rules

- Respond in the SAME LANGUAGE as the user
- Keep analysis concise (max 8 items, prioritize high-impact issues)
- The optimized components should preserve the original intent while fixing issues
- Include realistic sample data matching the original`;

export async function onRequest(context: any) {
    const { request } = context;
    const { code, language, feedback } = request?.body ?? {};

    if (!code) {
        return new Response(JSON.stringify({ error: 'Missing code' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    let modelInstance;
    try {
        modelInstance = createModel();
    } catch (e) {
        return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }

    const signal = request?.signal as AbortSignal | undefined;

    let userMessage = `Analyze and optimize this ${language || 'UI'} code:\n\n\`\`\`${language || ''}\n${code}\n\`\`\``;
    if (feedback) userMessage += `\n\nAdditional context: ${feedback}`;

    async function* stream(): AsyncGenerator<string> {
        let totalInput = 0, totalOutput = 0;

        try {
            logger.log(`Optimizing ${language || 'UI'} code (${code.length} chars)`);
            yield `data: ${JSON.stringify({ type: 'thinking', content: 'Analyzing UI code...' })}\n\n`;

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

                // Emit analysis
                if (parsed.analysis && Array.isArray(parsed.analysis)) {
                    yield `data: ${JSON.stringify({ type: 'analysis', content: JSON.stringify(parsed.analysis) })}\n\n`;
                }

                // Emit optimized A2UI
                const surfaceId = parsed.surfaceId || 'ui-1';
                const components = parsed.components || [];
                const data = parsed.data || {};

                yield `data: ${JSON.stringify({ type: 'a2ui', message: { type: 'createSurface', surfaceId, catalogId: 'ui-opt' } })}\n\n`;
                yield `data: ${JSON.stringify({ type: 'a2ui', message: { type: 'updateComponents', surfaceId, components } })}\n\n`;

                if (data && Object.keys(data).length > 0) {
                    yield `data: ${JSON.stringify({ type: 'a2ui', message: { type: 'updateDataModel', surfaceId, path: '/', value: data } })}\n\n`;
                }
            } catch {
                yield `data: ${JSON.stringify({ type: 'error_message', content: 'Failed to parse optimization result.' })}\n\n`;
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
