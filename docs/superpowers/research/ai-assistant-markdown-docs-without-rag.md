---
title: "Embedded AI assistant over Markdown+YAML documentation, without vector RAG"
subtitle: "Reference architecture, model comparison and implementation plan"
type: research
status: draft
audience: [engineering, architecture, product]
tags: [ai, agents, mcp, tool-calling, documentation, markdown, frontmatter, claude-code]
version: 1
last_updated: 2026-08-25
---
 
# Embedded AI assistant over Markdown+YAML documentation, without vector RAG
 
> **Context:** system under development, documentation being born together with the code via Claude Code, in Markdown with YAML frontmatter. Goal: an in-app chatbot that **answers questions** and **executes actions** in the system. Prior decision: avoid vector RAG.
 
---
 
## TL;DR
 
- **Your intuition is right for this case.** For a system whose documentation is born as Markdown+frontmatter in the repository itself, the winning architecture is NOT vector RAG: it is **curated static context (manifest/index + CLAUDE.md/AGENTS.md) loaded with prompt caching + "just-in-time" retrieval via lexical search tools (grep/BM25/SQLite FTS5) + frontmatter filters**. That is exactly the path Anthropic took in Claude Code ("agentic search works better, is simpler and does not have the same security, privacy and staleness problems").
- **The action layer is the heart of the project and it is where the risk lies.** Expose actions as *tools* mapped to your existing REST/GraphQL API (start with direct tool calling; adopt an MCP server only when you need to reuse the tools across several clients). Apply **RBAC in the API with the logged-in user's token (never the service's)** — the LLM is never the security boundary — and require **human confirmation for destructive actions**. Simon Willison's "lethal trifecta" (private data + untrusted content + exfiltration capability) is the central threat model.
- **Recommended model: Anthropic Claude (Sonnet as the workhorse, Haiku for high volume), with a portability plan.** Claude has the most mature agentic ecosystem (it originated MCP and Agent Skills), prompt caching with a ~90% discount and leadership in computer use/coding; GPT-5.x leads tau2-bench by a narrow margin and Gemini offers the largest context. Keep the tools/eval layer portable so you can switch provider without rewriting the agent.
---
 
## Key findings
 
1. **"RAG is dead for agents" is an exaggeration, but for Markdown docs in the repo agentic search wins.** Anthropic describes the *just-in-time* pattern: the agent keeps lightweight identifiers (file paths, queries) and loads the content on demand via tools. Claude Code uses a hybrid model: CLAUDE.md goes into the context up front; glob/grep navigate and bring in files on demand, avoiding the problems of a stale index.
2. **Prompt caching changes the economics.** All three big providers discount input tokens by ~90% on a cache hit (cache read ≈ 10% of the input price at Anthropic). This makes it viable to keep a large static index/documentation at the start of the prompt and pay little on each request.
3. **Progressive disclosure via frontmatter is the emerging pattern.** Anthropic Agent Skills (SKILL.md) load only `name` + `description` (~100 tokens/skill) at startup and the full body only when relevant. Same principle as `llms.txt`/`llms-full.txt` (Jeremy Howard) and as a document manifest in the system prompt.
4. **"Fewer tools is more."** Above ~50 tools, selection accuracy collapses; the RAG-MCP experiment (arXiv:2505.03275, May/2025) measured only **13.62% selection accuracy** with a large tool registry and no mitigation — rising to 43.13% with retrieval and cutting the prompt by more than 50% (from 2,133.84 to 1,084 tokens). Claude Desktop warns that some models do not respect more than 80 tools.
5. **Tool search / dynamic loading solves tool overload.** Anthropic's Tool Search Tool (Nov/2025) delivers an **85% reduction in token usage** while keeping access to the full tool library, raising **Opus 4 from 49% to 74%** and **Opus 4.5 from 79.5% to 88.1%** on MCP evaluations.
6. **Code execution with MCP is the frontier.** Instead of N tool calls, the agent writes code that calls the tools as an API in a sandbox: Anthropic reports that **token usage drops from 150,000+ to about 2,000 — a 98.7% reduction** and ~60% faster execution.
7. **Security: the LLM is never the boundary.** RBAC/authorization live in the API; OAuth 2.1 + PKCE in MCP; **token passthrough is an explicit anti-pattern** in the MCP spec. Human confirmation, dry-run, idempotency and an audit log for consequential actions.
---
 
## 1. Knowledge architecture without vector RAG
 
### Why not vector RAG here
 
Claude Code's creator, Boris Cherny, was blunt: early versions of Claude Code used RAG + a local vector DB, but agentic search proved better — as well as simpler and free of the same security, privacy, *staleness* and reliability problems.
 
Mintlify, the docs platform, moved from traditional RAG to *agentic retrieval*: instead of a pre-built context window, the model has access to tool calling and chooses on its own how to search and which context to retrieve.
 
### When everything still fits in context (with caching) vs. when to move to RAG
 
The report "Context Rot: How Increasing Input Tokens Impacts LLM Performance" (Chroma — Kelly Hong, Anton Troynikov, Jeff Huber, Jul 14, 2025), testing 18 models (GPT-4.1, Claude 4, Gemini 2.5, Qwen3), shows that models **do not use context uniformly**: performance becomes less and less reliable as the input grows. Focused prompts (~300 tokens) beat full prompts (~113k tokens) with irrelevant context. **The effective window is much smaller than the advertised one.**
 
Rules of thumb:
 
| Situation | Decision |
|---|---|
| Small, static, reused corpus | **Fits in context + caching.** But watch out: ~127k tokens is still ~12% of a 1M window and already suffers context rot; it costs >10x and 30–60x more latency than RAG at 1M tokens |
| Large/dynamic corpus, access control, auditing, multi-fact retrieval | **Move to retrieval** (lexical or vector). Practical alert at 80% of the window |
| General case | **Hybrid / just-in-time** — static core in the system prompt + grep/tools on demand (**recommended**) |
 
### Intermediate strategy (the recommended one)
 
1. **Document manifest in the system prompt** — a list generated from the frontmatter (`id`, `title`, `type`, `tags`, one-line description) of each doc. It is the cheap "index" (tens of tokens per doc), cacheable.
2. **`search_docs` tool** — BM25 lexical search via **SQLite FTS5** (offline, no embeddings, sub-millisecond, frontmatter filters). FTS5 provides native BM25, boolean, prefix and proximity search.
3. **`read_doc(id)` tool** — loads the full Markdown only when needed (*progressive disclosure*).
4. **Frontmatter filters** — `type`, `audience`, `permissions` narrow the search space before ranking.
### Caching (always confirm on the official pages before closing a budget)
 
The big three discount ~90% on a cache hit. Anthropic: ~1.25x the input for cache writes (5 min TTL), 2x (1 h) and ~0.10x for reads. Gemini adds an hourly storage fee on explicit caching. OpenAI caches automatically.
 
> **Golden rule:** structure the prompt with the **static part first** (system + tools + manifest). The cache works by **exact prefix** — if the question comes first, every request is a cache miss.
 
---
 
## 2. Markdown + frontmatter schema for LLM consumption
 
### Recommended frontmatter (real example for an action)
 
```yaml
---
id: invoices.issue
title: Issue invoice
type: action            # action | entity | concept | guide | faq
audience: [end_user, admin]
entities: [invoice, customer]
permissions: [invoices:create]
related_actions: [invoices.cancel, invoices.send_email]
related_docs: [invoices.concept, customers.registration]
tags: [finance, invoicing, billing]
api:
  method: POST
  path: /v1/invoices
  operationId: createInvoice
destructive: false
version: 3
last_updated: 2026-08-20
---
# Issue invoice
When the user wants to generate a new charge...
```
 
### Conventions that matter
 
- **`llms.txt` / `llms-full.txt`** (Jeremy Howard, v2 in Aug/2026): a curated Markdown index at the root + a file with all the content inline. Adopted by Anthropic, Stripe, Cursor, Cloudflare, Vercel via Mintlify.
  - **Honest caveat:** there is no confirmation that the big LLMs' crawlers read `llms.txt` in production. The real value today is serving **tools/agents** that fetch docs on demand — exactly your use case. Do not treat it as an SEO/GEO channel.
- **AGENTS.md vs CLAUDE.md**: AGENTS.md is the multi-tool standard (Linux Foundation; read by Codex, Cursor, Copilot, Gemini CLI, Windsurf); CLAUDE.md is Claude Code's native one, with `@path` imports and *path-scoped* rules. Claude Code still does not read AGENTS.md natively (Aug/2026) — use `@AGENTS.md` inside CLAUDE.md or a symlink.
  - **Recommendation:** AGENTS.md as the source of truth + a thin CLAUDE.md that imports it.
- **Agent Skills (SKILL.md)**: became an open standard (Dec/2025, agentskills.io), adopted by Codex, Cursor, Copilot, Gemini CLI. Recommended SKILL.md body **< 5,000 tokens**; only `name` + `description` (~100 tokens) load at startup.
### Frontmatter validation/lint (mandatory)
 
- **Node/TS:** `remark-frontmatter` + `remark-lint-frontmatter-schema` (validates YAML against JSON Schema, with `$schema` in the file itself) or `zod` in the loader.
- **Python:** `python-frontmatter` + `pydantic`/`jsonschema`.
- **CI:** run the lint in GitHub Actions with a non-zero exit code on failure; **block merging a malformed doc**.
### Generation/update with Claude Code during development
 
Use hooks / slash commands / subagents to generate and update docs along with the code, and a CI job that flags a doc that is out of date relative to the code (e.g.: if the `operationId` disappeared from the OpenAPI, the build breaks).
 
> **Caution:** one study observed that LLM-generated AGENTS.md **reduced the success rate by 2% and increased cost by 23%**, by duplicating content already inferable from the repo. **Generate it as a draft, then edit and trim it aggressively.**
 
### Ideal granularity
 
One file per **action** and per **entity/concept** (not a mega-file). It fits progressive disclosure, improves caching and makes the doc↔tool mapping easier. Target: body under ~5,000 tokens per file.
 
---
 
## 3. Action layer (the actual agent)
 
### Tool design
 
Clear, non-overlapping descriptions. If a human engineer does not know which tool to use, the model will not know either. Each tool definition costs **550–1,400 tokens**.
 
Keep the active set small: above ~50 tools accuracy degrades non-linearly (13.62% in the RAG-MCP no-mitigation baseline); from ~50+ on, **tool search / dynamic loading** is practically mandatory.
 
Real ecosystem context: according to Thariq Shihipar (Anthropic), MCP servers can have more than 50 tools; users have documented setups with 7+ servers consuming more than 67k tokens. In an internal Anthropic test, Tool Search cut consumption from ~134k to ~5k tokens.
 
### Dedicated MCP server vs. direct tool calling against the API
 
| Criterion | Direct tool calling (REST/GraphQL) | Dedicated MCP server |
|---|---|---|
| Time-to-market | **Faster** — just define schemas and call the API | Slower — server deployment, handshake, auth |
| Best when | 1 app, 1 session, few tools, one provider | Reuse across several clients/agents; multi-tenant; central governance |
| Overhead | Minimal | ~500–2,000 tokens/tool + protocol latency |
| Portability | Tied to the provider (tool format) | Open standard, provider-agnostic |
| Recommendation | **Start here (MVP)** | **Adopt when reuse justifies it** |
 
In almost every case, the MCP server is a thin layer that calls the same REST APIs you already have.
 
> **Rule of thumb:** start with direct tool calling; promote to MCP when **≥3 integrations/clients** need the same tools.
 
### Generating tools from OpenAPI/Swagger
 
FastMCP (Python) and `openapi-mcp-generator` (TS) convert specs into MCP servers.
 
**Real risk:** it generates too many tools, with poor descriptions, causing hallucination and tool overload. FastMCP itself recommends using automatic conversion for *bootstrapping*, not for mirroring your API to LLM clients. **Manual curation of the most-used tools beats automatic conversion.**
 
### Security and authorization (non-negotiable)
 
- **RBAC at the API layer, with the logged-in user's token — never the service token.** The agent must operate with exactly the human's permissions. *The LLM is never the security boundary.*
- **MCP: OAuth 2.1 + PKCE mandatory**; validate the token's `audience` (RFC 8707); `redirect_uri` by exact match.
- **Token passthrough** (forwarding the client's token straight to the downstream without validation) **is an explicit anti-pattern in the spec** — it exposes a *confused deputy*.
- **Lethal trifecta** (Simon Willison, "The lethal trifecta for AI agents", Jun 16, 2025): access to private data + exposure to untrusted content + the ability to communicate externally. If the agent combines all three, an attacker can trick it into accessing private data and exfiltrating it. **Mitigate by removing one of the three** (no free exfiltration; sanitize content returned by tools; treat the documentation and the system's data as potentially poisoned).
- **Human-in-the-loop for destructive actions** (`destructive: true` in the frontmatter triggers mandatory confirmation), **dry-run**, **idempotency** (idempotency keys on mutations), **audit log** of every agent action and **rollback** where possible.
---
 
## 4. Practical implementation
 
### Agent loop (TypeScript, Vercel AI SDK)
 
```typescript
import { generateText, tool, stepCountIs } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import matter from 'gray-matter';
 
// 1. Docs loader + manifest (generated from the frontmatter)
const manifest = docs
  .map(d => `- ${d.id} (${d.type}): ${d.title} [${d.tags}]`)
  .join('\n');
 
const result = await generateText({
  model: anthropic('claude-sonnet-4-5'),
  system: [
    {
      type: 'text',
      text: SYSTEM_PROMPT + '\n\n<docs_index>\n' + manifest + '\n</docs_index>',
      // cached static part: ALWAYS before the dynamic content
      providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } },
    },
  ],
  tools: {
    search_docs: tool({
      description: 'Lexical search (BM25) over the documentation',
      parameters: z.object({ query: z.string(), type: z.string().optional() }),
      execute: async ({ query, type }) => ftsSearch(query, type),
    }),
    read_doc: tool({
      description: 'Reads a full document by id',
      parameters: z.object({ id: z.string() }),
      execute: async ({ id }) => readDoc(id),
    }),
    create_invoice: tool({
      description: 'Issues an invoice',
      parameters: z.object({ customerId: z.string(), amount: z.number() }),
      // action = calls the API with the logged-in user's token
      execute: async (args, { userToken }) =>
        api.post('/v1/invoices', args, userToken),
    }),
  },
  stopWhen: stepCountIs(10), // loop until resolved
});
```
 
### Python
 
Use `python-frontmatter` to load, `pydantic` to validate tool schemas and the Anthropic SDK with `cache_control` on the static block. **Pydantic AI** is great for typed/validated outputs; **LangGraph** for branching flows with human-in-the-loop and durable resumption.
 
### Useful libraries
 
| Layer | Node/TS | Python |
|---|---|---|
| Frontmatter/Markdown | `gray-matter`, `remark`/`unified`, `front-matter` | `python-frontmatter` |
| Agent | Vercel AI SDK, Mastra | Pydantic AI, LangGraph |
| Provider | Anthropic SDK, OpenAI Agents SDK | Anthropic SDK, OpenAI Agents SDK |
| MCP | Official TS SDK | Official Python SDK, FastMCP |
 
### Prompt caching in practice
 
- Static part first (system + tools + manifest); dynamic content (question, screen context) last.
- Invalidate the cache when deploying a new version of the doc (the prefix hash changes on its own).
- Version the doc (`version` in the frontmatter) and treat updating as part of the pipeline.
### In-app chatbot UI/UX
 
- Inject the **current screen context** (route, selected entity, IDs) into the dynamic prompt.
- Render **proposed actions as confirmation cards** ("I'll issue invoice X for R$ Y — confirm?").
- **Stream** the response.
- Show **citations of the doc** used.
- Record **feedback** (👍/👎) to feed the evals.
---
 
## 5. Evaluation and observability
 
- **Retrieval evals:** given a question, was the right doc found? (precision/recall over the FTS).
- **Tool calling evals:** was the right tool called, with the right arguments? Evaluate at the **trajectory level**, not just the final output — agents evaluated only on the final output pass **20–40% more cases** than trajectory evaluation reveals.
- **LLM-as-judge** for quality/tone, combined with **deterministic checks** (exact match, JSON schema, cost/latency thresholds). LLM judges drift and can be fooled by verbose answers.
- **Tools:** promptfoo (YAML, CI, prompt injection red-teaming — 500+ vectors), Langfuse (open-source, observability + online eval), Braintrust (experiments/version diffs), OpenTelemetry GenAI semantic conventions.
- **Metrics that matter:** correct-answer rate, correct-action rate, cost per conversation, latency (TTFT), **human escalation rate**.
---
 
## 6. Model/provider comparison
 
> Prices and benchmarks change fast — **confirm on the official pages before deciding**. 2026 landscape.
 
| Criterion | Anthropic Claude | OpenAI GPT-5.x | Google Gemini | Open-source/self-hosted |
|---|---|---|---|---|
| Tool calling / agentic | Excellent; leads computer use (OSWorld) and coding | **Best multi-turn tool calling** (tau2-bench, ~98.7%) | Strong; leads MCP-Atlas and multimodal | Qwen3/DeepSeek/GLM within 3–4 pts of closed models on BFCL; drop 5–10 pts in multi-turn |
| Context | 200K (1M on Sonnet, no surcharge up to 1M) | Large | **Largest window** (price doubles >200K) | Varies (8K–1M); effective is smaller |
| Prompt caching | ~90% discount (read ~10% of input); write 1.25x/2x | ~90%, automatic caching | ~90% implicit / 75% explicit + storage/hour | Prefix caching in vLLM (self-managed) |
| Native MCP | **Originated MCP and Agent Skills** | Supports (HostedMCPTool) | Supports (Gemini CLI) | Via frameworks |
| Cost (indicative) | Sonnet ~$3/$15; Haiku ~$1/$5 per M | GPT-5.x cheaper on input | Flash very cheap (~$0.10/M) | Infra cost only (GPU) |
| Self-hosting / privacy | No | No | No | **Yes — data never leaves** |
 
### Clear recommendation
 
**Anthropic Claude** for this case. Reasons:
 
1. The agentic ecosystem is the most mature and was designed around exactly these patterns (MCP, Agent Skills, progressive disclosure, tool search, code execution with MCP).
2. Prompt caching with a strong discount and a 1M window on Sonnet cover the "static manifest + docs on demand" pattern.
3. Claude tends to **abstain under ambiguity** (lower hallucination, per Chroma's Context Rot) — critical for an assistant that **executes actions**.
Use **Sonnet** as the workhorse and **Haiku** for classification/routing and high volume.
 
- **GPT-5.x** — the strongest alternative if you are already OpenAI-first (leads tau2-bench).
- **Gemini Flash** — shines on cost/volume and huge context.
- **Open-source (Qwen3, DeepSeek)** — only if data privacy/sovereignty is a hard requirement. Serve via vLLM with prefix caching and tool calling finetunes (Llama-3-Groq-Tool-Use leads BFCL among self-hosted models, ~90.76%).
> **Keep the tools and evals layer portable** so you can switch models without rewriting the agent.
 
---
 
## 7. Case studies and honest counterarguments
 
- **Claude Code (Anthropic):** removed the vector DB/RAG in favour of agentic grep/glob.
  *Caveat:* the "outperformed everything by a lot" is self-reported and, in Cherny's words, based on "vibes"/internal benchmarks; the result is strongest for **code/filesystem** — which is analogous to your structured doc in the repo.
- **Mintlify AI Assistant:** moved from traditional RAG to agentic retrieval on top of Claude, with an MCP server at `/mcp`.
  *Important nuance:* retrieval is **hybrid** — it runs over a "ChromaFs", a virtual filesystem on top of Chroma, cutting session creation from ~46s to ~100ms. In other words, "without vector RAG" in practice becomes "vector exposed as a filesystem" when the corpus grows.
- **Intercom Fin (counterexample):** **doubled down on RAG** — a *bespoke* RAG architecture (retrieval → reranker → summary → escalation → response).
  *Lesson:* for customer support with maximum factual precision and low hallucination at scale (40M+ conversations), engineered RAG still won.
- **Counterpoint (Qdrant/VentureBeat):** "agents don't replace vector search; they make it harder to get right". For non-code domains, with divergent vocabulary, embeddings solve the *vocabulary mismatch* that grep does not.
### When the decision NOT to use vector RAG will prove wrong
 
**Warning signs:**
 
- The corpus grows to thousands of docs.
- Users use vocabulary different from the doc's (grep returns nothing for "sales growth factors" when the doc says "revenue drivers").
- Agentic search latency rises (multiple grep iterations).
- Retrieval accuracy drops in the evals.
- Visible context rot (worse answers with larger prompts).
**Migration plan (without rewriting the agent):**
 
Since retrieval is already behind a **`search_docs` tool**, you swap the implementation (BM25/FTS5 → hybrid BM25+embeddings with rerank) without changing the loop or the prompts. Add embeddings as a *second* ranker (hybrid search), keeping the frontmatter filter.
 
> That is the main reason to put retrieval **behind a tool from day 1**.
 
---
 
## Recommendations
 
### Reference architecture (opinionated)
 
> **Claude Sonnet 4.5** + **cached static system prompt** (instructions + AGENTS.md/CLAUDE.md + doc manifest generated from the frontmatter) + **3 knowledge tools** (`search_docs` via SQLite FTS5/BM25 with frontmatter filtering, `read_doc`, `list_docs`) + **action tools mapped 1:1 to the existing REST API, called with the logged-in user's OAuth token** + **human-in-the-loop for `destructive` actions** + **audit log + idempotency** + **evals in promptfoo/Langfuse**. MCP only when there is multi-client reuse.
 
### Phased plan
 
| Phase | Scope | Benchmark to advance |
|---|---|---|
| **0 — Doc foundations** (wk. 1–2) | Frontmatter JSON Schema; lint in CI; generate `llms.txt`/manifest; one file per action/entity (<5k tokens) | 100% of docs pass the lint |
| **1 — Read-only MVP** (wk. 3–4) | Agent loop with `search_docs` + `read_doc`, prompt caching, streaming, citations. No actions | ≥90% correct on 30–50 *golden* questions |
| **2 — Low-risk actions** (wk. 5–7) | 5–10 non-destructive read/write tools via direct tool calling, with the user's RBAC and an audit log | ≥95% correct tool calling (per trajectory); zero actions above the user's permission |
| **3 — Destructive actions + hardening** (wk. 8–10) | Mandatory human-in-the-loop for `destructive: true`, dry-run, idempotency, prompt injection red-team (promptfoo) | 100% of destructive actions require confirmation; pass the injection suite |
| **4 — Scale** (>50 tools or >2 clients) | Tool Search/dynamic loading and/or a dedicated MCP server; consider code execution with MCP | — |
 
### Thresholds that change the decision
 
- **> ~50 active tools** → tool search / dynamic loading (Anthropic's Tool Search cuts ~85% of definition tokens and improves accuracy).
- **Retrieval accuracy < 85%** or **recurring vocabulary mismatch** → add embeddings (hybrid) behind the same tool.
- **Corpus does not fit comfortably** (visible context rot, alert at 80% of the window) → on-demand retrieval becomes mandatory.
- **≥ 3 clients/agents** consuming the same tools → dedicated MCP server.
- **Corpus > ~1–2 thousand docs** → trigger for migrating to hybrid/vector search.
---
 
## Caveats
 
- **LLM prices and benchmarks change month to month.** All cost/context/benchmark figures here are from 2026 and must be reconfirmed on the official pages (Anthropic, OpenAI, Google) before closing a budget or an architecture.
- **Source biases:** the "Context Rot" research is from Chroma, which sells vector infrastructure (an incentive in favour of RAG); the "grep beats RAG" is self-reported by Anthropic and strongest for code/filesystem. Both are useful, but read them with the incentive in mind.
- **`llms.txt` is not read by the big LLMs' crawlers in production** — its value is for tools/agents that fetch docs on demand (your case).
- **Automatic OpenAPI→MCP conversion is a trap** if used without curation: it generates too many tools with weak descriptions. Use it for bootstrapping, curate by hand.
- **Security is not optional:** without RBAC in the API and without human confirmation, the "lethal trifecta" turns a poisoned doc or a malicious piece of data into exfiltration/a destructive action. No amount of prompt engineering replaces the security boundary at the API layer.
---
 
## Main sources
 
| Source | Link |
|---|---|
| Effective context engineering for AI agents (Anthropic) | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents |
| Introducing advanced tool use on the Claude Developer Platform (Anthropic, Nov 24, 2025) | https://www.anthropic.com/news/advanced-tool-use |
| Code execution with MCP (Anthropic Engineering, Nov/2025) | https://www.anthropic.com/engineering/code-execution-with-mcp |
| Context Rot: How Increasing Input Tokens Impacts LLM Performance (Chroma) | https://research.trychroma.com/context-rot |
| The lethal trifecta for AI agents (Simon Willison, Jun 16, 2025) | https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/ |
| The /llms.txt file, v2 (llmstxt.org) | https://llmstxt.org/ |
| Introducing AI Assistant (Mintlify) | https://www.mintlify.com/blog/introducing-ai-assistant-2025 |
| Inside Mintlify's Agent Stack | https://theairuntime.com/p/inside-mintlifys-agent-stack |
| The Fin AI Engine (Intercom) | https://fin.ai/help/en/articles/10645579-the-fin-ai-engine |
| Agents need vector search more than RAG ever did (VentureBeat) | https://venturebeat.com/data/agents-dont-replace-vector-search-they-make-it-harder-to-get-right |
| RAG-MCP (arXiv:2505.03275, May/2025) | https://arxiv.org/abs/2505.03275 |
| Why Claude Code is special for not doing RAG/Vector Search | https://zerofilter.medium.com/why-claude-code-is-special-for-not-doing-rag-vector-search-agent-search-tool-calling-versus-41b9a6c0f4d9 |
| llms.txt Explained (Codersera, May/2026) | https://codersera.com/blog/llms-txt-complete-guide-2026/ |
| The llms.txt is dead. More precisely: a dud. (Kai Spriestersbach) | https://medium.com/@kaispriestersbach/the-llms-txt-is-dead-more-precisely-a-dud-ab7bee4f469c |
 
