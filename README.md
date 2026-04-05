# Revolve

Revolve is an MCP server that writes hyper-personalized cold outreach and improves its own system prompt over time.

## Install

```bash
npx revolve-mcp
```

## Claude Desktop

```json
{
  "mcpServers": {
    "revolve": {
      "command": "npx",
      "args": ["-y", "revolve-mcp"],
      "env": {
        "ANTHROPIC_API_KEY": "sk-ant-..."
      }
    }
  }
}
```

## Prerequisites

- Node.js 20+
- An Anthropic API key in `ANTHROPIC_API_KEY`
- SQLite is embedded automatically through `better-sqlite3`
- Ollama is optional but recommended for lower-cost drafting:
  - install Ollama
  - run `ollama pull qwen3:4b`
  - keep Ollama running on `http://localhost:11434`

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Configure environment variables:

```bash
cp .env.example .env
```

Revolve auto-loads `.env` when you run it from the project directory, including the nightly improvement script.

3. Start the MCP server:

```bash
npm start
```

4. In your MCP client:
   - call `import_leads`
   - call `generate_outreach`
   - send the message using your existing sequencer
   - call `log_engagement`
   - call `get_performance`

## Environment

- `ANTHROPIC_API_KEY`: required for polishing, evaluation, and improvement
- `OLLAMA_BASE_URL`: defaults to `http://localhost:11434`
- `OLLAMA_MODEL`: defaults to `qwen3:4b`
- `CLAUDE_MODEL`: defaults to `claude-sonnet-4-20250514`
- `DB_PATH`: defaults to `~/.revolve/revolve.db`
- `LOG_LEVEL`: defaults to `info`

## Nightly Improvement

Run the improvement loop manually:

```bash
npm run improve
```

Set up a nightly schedule with cron:

```bash
crontab -e
```

Add:

```cron
0 2 * * * cd /path/to/revolve && npm run improve
```

Or use the helper:

```bash
./scripts/setup-cron.sh
```

If you are running from source, keep `ANTHROPIC_API_KEY` in the project's `.env` so the scheduled improvement job can authenticate without extra shell setup.

## Build

```bash
npm run build
```

The server runs over stdio for Claude Desktop, Cursor, and Claude Code. On first start it creates the SQLite database, runs migrations, and seeds prompt version `v1`.
