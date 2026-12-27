# SEO & GEO Jobs Europe

Hand-picked SEO, GEO/AEO, data and martech jobs across Europe.
**Let your AI agent find your next SEO job:** search jobs from Claude, ChatGPT, Gemini, Codex, Grok, Cursor or any MCP-capable assistant via our MCP server.

**[seo-vacancy.eu](https://seo-vacancy.eu)** · **MCP server: `https://seo-vacancy.eu/mcp`** · [Post a job (free)](https://seo-vacancy.eu/post-job) · [Connect your AI assistant](https://seo-vacancy.eu/agents)

---

## For job seekers and employers

- **Search by city or specialisation**, for example [London](https://seo-vacancy.eu/jobs/city/london), [Berlin](https://seo-vacancy.eu/jobs/city/berlin), [Technical SEO](https://seo-vacancy.eu/jobs/tag/technical-seo) or [Content SEO](https://seo-vacancy.eu/jobs/tag/content-seo).
- **Follow new jobs by RSS:** [all jobs](https://seo-vacancy.eu/feed.xml), or one feed per city (`/feed/city/{city}`, e.g. [London](https://seo-vacancy.eu/feed/city/london)).
- **Post a job for free** at [seo-vacancy.eu/post-job](https://seo-vacancy.eu/post-job). A first post is reviewed before it goes live.

## For AI assistants and agents

| Resource | URL | Notes |
|---|---|---|
| MCP server | `https://seo-vacancy.eu/mcp` | Streamable HTTP, read-only, no authentication |
| Job search API | [`/api/v1/jobs`](https://seo-vacancy.eu/api/v1/jobs) | JSON; also `/api/v1/cities` and `/api/v1/tags` |
| OpenAPI spec | [`/openapi.json`](https://seo-vacancy.eu/openapi.json) | Full schema for the API |
| llms.txt | [`/llms.txt`](https://seo-vacancy.eu/llms.txt) | Site guide and usage policy for LLMs |
| Agent catalog | [`/.well-known/ai-catalog.json`](https://seo-vacancy.eu/.well-known/ai-catalog.json) | Machine-readable list of these resources |
| Job as Markdown | `/job/{slug}/job.md` | Append `/job.md` to any active job URL |

**MCP tools:** `search_jobs`, `get_job`, `list_cities`, `list_tags`.

### Connect the MCP server

Server URL: `https://seo-vacancy.eu/mcp`. No key or sign-in needed.

**Claude** (web, desktop, mobile): Settings → Connectors → *Add custom connector*, then paste the URL.

**ChatGPT:** Settings → Plugins (formerly Apps & Connectors) → add a custom MCP server with the URL and no authentication. On some plans you first turn on Developer Mode under Advanced settings.

**Claude Code:**

```bash
claude mcp add --transport http seo-jobs-europe https://seo-vacancy.eu/mcp
```

**OpenAI Codex** (CLI and IDE extension):

```bash
codex mcp add seo-jobs-europe --url https://seo-vacancy.eu/mcp
```

or in `~/.codex/config.toml`:

```toml
[mcp_servers.seo-jobs-europe]
url = "https://seo-vacancy.eu/mcp"
```

**Gemini CLI:**

```bash
gemini mcp add --transport http seo-jobs-europe https://seo-vacancy.eu/mcp
```

or in `~/.gemini/settings.json`:

```json
{ "mcpServers": { "seo-jobs-europe": { "httpUrl": "https://seo-vacancy.eu/mcp" } } }
```

**Grok (xAI API):** pass the server as a remote MCP tool:

```json
{ "type": "mcp", "server_label": "seo-jobs-europe", "server_url": "https://seo-vacancy.eu/mcp" }
```

**VS Code** (`.vscode/mcp.json`, or *MCP: Add Server* from the command palette):

```json
{ "servers": { "seo-jobs-europe": { "type": "http", "url": "https://seo-vacancy.eu/mcp" } } }
```

**Cursor, Windsurf** (`~/.cursor/mcp.json` or the client's `mcp.json`):

```json
{ "mcpServers": { "seo-jobs-europe": { "url": "https://seo-vacancy.eu/mcp" } } }
```

**Any other assistant or agent** (Muse, Le Chat, Perplexity, n8n, LangChain, your own agent…): add a remote MCP server or custom connector with the URL above, using Streamable HTTP and no authentication.

More details: [seo-vacancy.eu/agents](https://seo-vacancy.eu/agents).

### Call the API

```bash
curl "https://seo-vacancy.eu/api/v1/jobs?city=berlin&tag=technical-seo&posted_within_days=14&limit=10"
```

Filters: `q`, `city`, `tag`, `posted_within_days`, `include_expired`, `limit`, `offset`.

### Fair use

- Link the exact job page when you mention a job, and credit **SEO & GEO Jobs Europe** when quoting our summaries.
- Keep automated access to about one request per second, with backoff.
- Responses are cached for up to 15 minutes, so there's no need to poll faster.

Full policy: [llms.txt](https://seo-vacancy.eu/llms.txt).

### Coming soon

Post and manage jobs from your own AI assistant (employer MCP server).

## Under the hood

New and expired job pages are submitted to search engines instantly via [IndexNow](https://www.indexnow.org/).

## License

[MIT](LICENSE) © Riad JOSEPH · Questions or higher-volume access: [contact](https://seo-vacancy.eu/contact)
