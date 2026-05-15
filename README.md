# UI Optimization Agent

AI-powered UI design and optimization tool with live A2UI protocol preview. Describe your UI needs in natural language, get real-time interactive previews, iterate with AI assistance, and export production-ready code.

## Features

- **Describe → Generate → Preview → Iterate** — Natural language to live UI in seconds
- **Code Optimization** — Paste existing React/HTML/Vue code, get accessibility and design improvement suggestions
- **Live Interactive Preview** — Generated UI is fully interactive (tabs switch, forms accept input, buttons click)
- **Dual Preview Mode** — Design Mode for AI-assisted editing, Experience Mode for real user interaction
- **25 Component Catalog** — Display, layout, interactive, and business components
- **Project Management** — Multiple projects with version history, persisted to EdgeOne Blob storage
- **Code Export** — One-click export to React JSX or HTML with Tailwind CSS
- **i18n** — Chinese and English interface

## Tech Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Frontend Framework | Next.js 16 + React 19 | App Router, Turbopack |
| Styling | Tailwind CSS 3.4 | Utility-first, CSS variables for theming |
| Agent Framework | LangChain.js (`@langchain/openai`) | Manual agent loop, no deepagents overhead |
| UI Protocol | A2UI v0.9 | Self-implemented, no CopilotKit dependency |
| Storage | `@edgeone/pages-blob` | Project + version persistence |
| Runtime | EdgeOne Pages Cloud Functions | `agents/` directory convention |
| Language | TypeScript 5.6 | Strict mode, ESM modules |
| Deployment | EdgeOne Pages | Zero-config serverless |

## Quick Start

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env
# Edit .env with your AI Gateway credentials

# Start development (requires EdgeOne CLI)
edgeone dev
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `AI_GATEWAY_API_KEY` | Yes | AI Gateway API key |
| `AI_GATEWAY_BASE_URL` | Yes | AI Gateway base URL |
| `AI_MODEL` | No | Model name (default: `@Pages/deepseek-v4-flash`) |
| `BLOB_PROJECT_ID` | No | Blob storage project ID (auto-injected on EdgeOne Pages) |
| `BLOB_TOKEN` | No | Blob storage token (auto-injected on EdgeOne Pages) |

## Architecture

```
┌─────────── Frontend (Next.js) ───────────┐
│  ChatPanel → Agent Endpoints (SSE)       │
│  A2UI Renderer ← JSONL Stream            │
│    ├─ Component Catalog (25 components)  │
│    ├─ Data Model (JSON Pointer binding)  │
│    └─ Preview Mode (Design/Experience)   │
│  Code Exporter (React/HTML + Tailwind)   │
└──────────────────────────────────────────┘

┌─────────── Backend (agents/) ────────────┐
│  generate.ts  — Description → A2UI       │
│  optimize.ts  — Code analysis → A2UI     │
│  iterate.ts   — Feedback → A2UI update   │
│  projects.ts  — Blob persistence         │
│  _shared.ts   — Model init + utilities   │
└──────────────────────────────────────────┘
```

## A2UI Protocol

This template implements a lightweight subset of the [A2UI v0.9 specification](https://a2ui.org/specification/v0.9-a2ui/) — a declarative, streaming UI protocol where agents emit structured component definitions and the frontend renders them in real-time.

**Key differences from the full spec:**
- No CopilotKit dependency — self-contained renderer (~800 lines)
- SSE transport (not AG-UI or WebSocket)
- Simplified catalog (Zod schemas in code, not JSON Schema files)
- Client-side only state (no server-managed data model sync)

### Message Flow

```
Agent outputs JSON:
{
  "surfaceId": "ui-1",
  "components": [
    {"id": "root", "component": "Column", "children": ["title", "card"], ...},
    {"id": "title", "component": "Text", "value": "Hello", "variant": "h1"},
    ...
  ],
  "data": { "items": [...] }
}

Frontend receives via SSE:
data: {"type":"a2ui","message":{"type":"createSurface","surfaceId":"ui-1","catalogId":"ui-opt"}}
data: {"type":"a2ui","message":{"type":"updateComponents","surfaceId":"ui-1","components":[...]}}
data: {"type":"a2ui","message":{"type":"updateDataModel","surfaceId":"ui-1","path":"/","value":{...}}}
data: [DONE]
```

## Component Catalog

### Display
`Text` · `Image` · `Icon` · `Badge` · `Metric` · `CodeBlock`

### Layout
`Row` · `Column` · `Card` · `List` · `Grid` · `Tabs` · `Modal` · `Divider`

### Interactive
`Button` · `TextField` · `TextArea` · `Select` · `Checkbox` · `Switch` · `Slider`

### Business
`Table` · `Timeline` · `Chart` · `Avatar` · `Progress`

## Project Structure

```
ui-optimization-edgeone/
├── agents/
│   ├── _shared.ts          # Model init, SSE helpers, catalog prompt
│   ├── generate.ts         # Description → A2UI generation
│   ├── optimize.ts         # Code → analysis + optimized A2UI
│   ├── iterate.ts          # Feedback → A2UI incremental update
│   └── projects.ts         # Blob-based project persistence
├── app/
│   ├── layout.tsx          # Root layout with i18n provider
│   ├── page.tsx            # Main page (state management, SSE handling)
│   └── globals.css         # CSS variables, scrollbar, animations
├── components/
│   ├── ChatPanel.tsx       # Chat + project/version management
│   ├── PreviewPanel.tsx    # Live preview with dual mode
│   ├── A2UIRenderer.tsx    # Re-export wrapper
│   ├── ComponentInspector.tsx  # Props inspector + AI feedback
│   ├── CodeExporter.tsx    # React/HTML export modal
│   └── InputModal.tsx      # Reusable input dialog
├── lib/
│   ├── a2ui/
│   │   ├── protocol.ts    # Message types, JSONL parser, surface state
│   │   ├── catalog.ts     # 25 component schemas + prompt generator
│   │   ├── renderer.tsx   # Catalog → React component mapping
│   │   ├── data-model.ts  # JSON Pointer reactive store
│   │   └── code-gen.ts    # React/HTML code generation
│   ├── i18n.tsx           # Chinese/English translations
│   ├── types.ts           # Shared TypeScript types
│   └── utils.ts           # cn() utility
├── edgeone.json           # EdgeOne deployment config
├── .env.example           # Environment variable template
└── package.json
```

## Deployment

```bash
# Deploy to EdgeOne Pages
edgeone deploy
```

Once deployed, the `agents/` directory is automatically mapped to Cloud Function endpoints (`/generate`, `/optimize`, `/iterate`, `/projects`), and Blob storage is available without additional configuration.

## License

MIT
