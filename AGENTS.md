# AGENTS.md — agentry

## Mission

`agentry` is a public plugin marketplace for **Claude Code and OpenAI Codex**. The repo itself is
the marketplace — one catalog per host — and each directory under `plugins/` is an installable
bundle of skills, agents, hooks, and scripts. Work here is markdown, JSON, and zero-dependency Node
tooling — layout in §Structure.

## Operating principles

Cross-cutting rules for every task in this repo. Apply unless the user explicitly says otherwise.

- **Parallelize independent work — never at the cost of quality.** Run independent operations concurrently: multiple tool calls per response, parallel subagents, batched reads. Sequence only when one step's output feeds the next.
- **Substantive work gets a fresh-context review before it is reported done** — by an agent that did not produce it, working from the artifact and the stated criteria rather than the producing session's reasoning. Capability tiers to dispatch ship in this repo's `crew` plugin, addressed as `crew:<tier>` (which tier: `plugins/crew/README.md > ## The tiers`; review runs at `crew:balanced`). Escalation above any tier goes to the HUMAN.

## Setup

- **No application build** — markdown, JSON, and zero-dependency Node ≥ 24 scripts under `scripts/` (index: `scripts/README.md`).
- **The gate:** `node --test "scripts/test/*.test.mjs" && node scripts/validate.mjs`. CI runs the same two commands on every PR and before every release; run them before reporting any change done.
- **Versioning & release:** semver — MAJOR=breaking, MINOR=additive, PATCH=fix/doc, `-rc.N` for release candidates. The manifest `version` bump is the release trigger; CI tags on merge to `main`. Mechanics: `plugins/README.md > ## Releasing a plugin`.

## Authoring a plugin

A plugin is a `build/.claude-plugin/plugin.json` manifest plus the components it ships — write both directly. Shapes and required files: §Per-plugin contract; which host gets what: §Host support. End-to-end flow, from naming through first release: `plugins/README.md`.

Test what is worth testing — evals for skills whose output quality matters, fixture tests for hooks — and keep the sets beside the plugin so a later change can re-run them. Tests for a script a plugin ships go in `scripts/test/`, where the gate runs them.

**Small updates** (bug fix, doc tweak, minor change): edit `build/`, bump `version` (PATCH) in every manifest the plugin has, open PR, merge — CI auto-releases.

## Host support

Claude Code reads only `.claude-plugin/`. Codex reads `.codex-plugin/` first and falls back to `.claude-plugin/`; its catalog is `.agents/plugins/marketplace.json`.

- **What travels to Codex:** skills, MCP servers, and hooks. `commands/*.md` are auto-converted to skills. Subagents (`agents/*.md`) are Claude Code only — Codex plugins cannot ship them.
- **Ship `build/.codex-plugin/plugin.json` only when every component the plugin ships works on Codex**, and list the plugin in both Codex catalogs. A plugin without it is Claude Code only and stays out of the Codex catalogs. The validator enforces both directions.
- **One version, every manifest.** `.claude-plugin` and `.codex-plugin` carry the same `version`; bump both together.
- **User-invoked skills** set `disable-model-invocation: true` in `SKILL.md` (Claude Code) **and**, in a Codex plugin, ship `agents/openai.yaml` with `policy.allow_implicit_invocation: false` (Codex ignores the frontmatter key).
- **Skill frontmatter** follows the Agent Skills spec (agentskills.io) so it loads on both hosts: `name` equals the directory name, kebab-case, ≤ 64 chars; `description` ≤ 1024 chars. Claude-only keys (`context`, `agent`, `allowed-tools`, …) are extensions Codex ignores — a skill that depends on them is Claude Code only.
- **Hooks load on both hosts** from `hooks/hooks.json` in a Codex plugin; keep hook commands portable (both hosts export `CLAUDE_PLUGIN_ROOT`).

## Writing conventions

Apply to all written output — authored content (governance docs, plugin components, READMEs) and assistant conversational output to the user:

- **Cover what's required, then stop.** Concise, but never at the cost of correctness or completeness the artifact needs to function; no hypothetical scenarios, defensive abstractions, or speculative future features.
- **State what is, not what isn't.** Mention an absence only when an agent would otherwise attempt the thing — and then name the replacement.
- **Positively-framed rules in AI-directed text.** Write the behavior wanted; name an anti-pattern only paired with the replacement action ("X, never Y"; "NOT for X — use Y"). Hard fences (§Boundaries → NEVER) stay explicit prohibitions.
- **Cite inventories, never restate them.** Skill lists, filenames, agent lineups, schema fields live in the filesystem and the READMEs — a restated inventory dates on the next rename.
- **Plugins are self-contained.** Shipped files (`build/`) read correctly at any install site: no "this repo" phrasing, no paths an installed copy cannot resolve. A plugin names another plugin only where it declares it as a dependency.
- **Audience tiers — pick one before writing:** agents-first (the default: `AGENTS.md`, skills, agents, hooks) or operator docs (humans-first, technical: `README.md`s). Assistant conversational output takes the operator-doc register.

## Boundaries

### ALWAYS

- Get substantive work reviewed in fresh context before reporting it done — §Operating principles.
- Run the gate (§Setup) and keep it green.
- Update affected `README.md`(s) — plugin-level and root — when changing skills/agents/hooks/scripts, and this `AGENTS.md` if repo structure or rules shift.
- Write temporary/scratch output to `.tmp*` — see §Scratch space.

### ASK FIRST

- Before registering a new plugin in the catalogs.
- Before authoring a slash command (`commands/` component). Skills are the user-invoked default (`disable-model-invocation: true` where user-invocation is wanted), so a command is a deliberate exception — no need to ask when the user requested one.

### NEVER

- **Never commit business data, credentials, or personal data.** This repo is public. Use placeholders (`<business-name>`, `<location>`) or clearly fictional values.
- **Never edit a vendored plugin's managed files in place** (`plugins/vendor/<name>/build/` outside the host manifests) — CI verifies a recorded tree hash. Change them through that plugin's `patches/` or `overlay/` and a sync. Procedure: `plugins/vendor/README.md`.
- **Never create in-tree versioned filenames** (`Design_v2.md`). Git history is authoritative.
- **Never hand-edit a stable catalog's `ref` after a plugin is registered**, and **never push `<plugin>--v<version>` or `<plugin>--stable` tags manually** — releases are CI-driven. The only manual case is rollback (`plugins/README.md > ## Releasing a plugin`).

## Scratch space

`.tmp/` and any `.tmp`-prefixed sibling are the agents' scratch space: gitignored, never committed, nothing archival. Read, write, and delete freely; create it if missing. It is gitignored, so repo-wide searches skip it — pass the directory explicitly to search it. Anything a future session must read goes in a proper named location instead.

## Structure

Source of truth: `plugins/` for what exists, the catalogs for what is registered. Operator view: root `README.md`.

- `.claude-plugin/marketplace.json` — Claude Code stable catalog (`agentry`). Entries are `git-subdir` sources pinned to the moving tag `<plugin>--stable`.
- `.agents/plugins/marketplace.json` — Codex stable catalog (`agentry`), same entry shape, Codex-hosted plugins only.
- `plugins/.claude-plugin/marketplace.json`, `plugins/.agents/plugins/marketplace.json` — the dev catalogs (`agentry-dev`), one per host, with `./` working-tree sources. They sit inside `plugins/` because both hosts resolve `./` sources against the marketplace root.
- `plugins/<name>/` — first-party plugins. `plugins/vendor/<name>/` — vendored third-party plugins. A plugin's manifest `name` equals its catalog `name`; the directory basename matches by convention.
- `scripts/` — repo tooling (validate, release, vendored sync) and its tests; `scripts/test/` also holds the tests for scripts that plugins ship. Nothing here ships.
- `.github/workflows/` — `validate.yml` (every PR) and `release.yml` (push to `main`: validate, then tag).
- `.claude/settings.json` — permission rules for this repo's own sessions.
- `.tmp*/` — agent scratch space (§Scratch space).

### Per-plugin contract

A plugin is rooted at its directory under `plugins/`. `build/` is the shipped payload — the directory catalogs point at; everything else is repo-side.

**Standard contract** (first-party):

- `build/.claude-plugin/plugin.json` — manifest: `name`, `description`, `version`, `license`, `author`, `homepage`, `repository`.
- `build/.codex-plugin/plugin.json` — when Codex-hosted (§Host support): same identity fields plus `interface` and `./`-relative component paths.
- `build/{skills,agents,hooks,commands,scripts}/` — the components it ships.
- `README.md` — install / usage / public-facing docs.
- `docs/`, `evals/` — optional maintainer material and durable regression sets.

**Vendored contract** (`plugins/vendor/<name>/`): the standard `build/` manifests and `README.md`, plus the repo-side vendoring inputs — `vendor.json` (upstream, pin, license, file map, tree hash), optional `patches/*.patch`, and optional `overlay/`. `scripts/sync-vendored.mjs` rebuilds `build/` from them; procedure in `plugins/vendor/README.md`.
