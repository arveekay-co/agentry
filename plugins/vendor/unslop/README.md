# unslop (vendored)

Three anti-slop guardrail skills by [J. Carter Johnson](https://github.com/JCarterJohnson), each
weighted by a Reddit analysis of what people actually name as a giveaway that something was made by
a model:

- **`unslop-ui`** — websites, landing pages, web app UI, dashboards, components. Removes the
  cues that read as AI-generated (default shadcn/Tailwind, AI-purple gradients, gradient heading
  text, emoji-as-icons, the centered hero plus three feature cards) *and* the newer
  cream-plus-serif-plus-sage "tasteful default" that trading one default for another creates.
  Ships `devibe_scan.py`. Grounded in ~3.2M posts across 47 subreddits.
- **`unslop-code`** — source code. Removes the surface tells (leftover chat artifacts,
  placeholder comments, emoji, swallowed errors, generic names like `process_data`) and points at
  the structural ones a linter passes: tutorial-shaped boilerplate, hallucinated APIs,
  over-engineering, code that ignores the surrounding codebase. Ships `unslop_code_scan.py`.
  Grounded in 11,906 posts and 11,306 comments across 55 subreddits.
- **`unslop-text`** — prose for a reader. Removes the cited tells (the em dash, the "it's not
  just X, it's Y" cadence, assistant boilerplate, `delve`/`tapestry` diction, listicle scaffolding,
  the "in conclusion" wrap-up) and warns against the over-corrected anti-AI register. Ships
  `unslop_text_scan.py`. Grounded in 89,239 posts across roughly 50 subreddits.

None of them hands you taste. Each does two narrow things: strip the mechanical cues, then force a
deliberate project-specific choice where the model would otherwise reach for its default.

**These skills are user-invoked only**, on both hosts. Upstream ships them auto-triggering ("Trigger
even if they never say vibe-coded"), which would fire them on most UI, code, and prose work.

## Install

| Host | Install | Invoke |
|---|---|---|
| Claude Code | `/plugin marketplace add arveekay-co/agentry`, then `/plugin install unslop@agentry`, then `/reload-plugins` | `/unslop:unslop-ui`, `/unslop:unslop-code`, `/unslop:unslop-text` |
| Codex | `codex plugin marketplace add arveekay-co/agentry`, then `codex plugin add unslop@agentry` | Pick the skill from `/skills`, or mention it by name |

No runtime dependencies beyond Python 3 — the scanners use the standard library only.

To run your in-progress edits instead of the published release, use the dev channel — see
[`plugins/README.md`](../../README.md#dev-channel).

## Usage

Each `SKILL.md` documents a build mode (before you write) and an audit mode (on existing work), and
carries its own ranked `references/tells.md`.

The skills document their scanners as `python3 scripts/<scanner>.py <path>`, relative to the skill
directory. In audit mode the agent runs the scanner for you. To run one yourself, give the installed
path — on Claude Code, the plugin cache, under the installed version:

```bash
UNSLOP=~/.claude/plugins/cache/agentry/unslop/<version>
python3 "$UNSLOP/skills/unslop-ui/scripts/devibe_scan.py" ./src
python3 "$UNSLOP/skills/unslop-code/scripts/unslop_code_scan.py" ./src
python3 "$UNSLOP/skills/unslop-text/scripts/unslop_text_scan.py" ./drafts
```

Each takes `--severity high` and `--json`, and exits with the count of high-severity findings, so a
CI step can gate on it.

## Provenance

| | |
|---|---|
| Upstream | <https://github.com/JCarterJohnson/vibecoded-design-tells> — a research repo, not a plugin |
| Pin, sync date, file map, content hash | [`vendor.json`](vendor.json) — the single source of truth, kept current by the sync script |
| License | MIT, with upstream's carve-out for harvested Reddit text (`licenseNote` in `vendor.json`). Upstream's `LICENSE` ships inside each skill directory. The quotes in each `references/tells.md` belong to their original Reddit authors and carry no usernames |

**What differs from upstream** — all of it reviewable here:

1. **Layout** (`files` in `vendor.json`): upstream's `skill/`, `unslop-ai-code/skill/`, and
   `unslop-ai-text/skill/` become `skills/unslop-ui/`, `skills/unslop-code/`, and
   `skills/unslop-text/`, so each directory name matches its skill name. Only each skill's
   `SKILL.md`, `references/`, and `scripts/`, plus upstream's `LICENSE`, are vendored; the `.skill`
   zips, per-skill READMEs, and the research corpus are not.
2. **User-invoked on Claude Code** ([`patches/0001-user-invoked-only.patch`](patches/0001-user-invoked-only.patch)):
   adds `disable-model-invocation: true` to each `SKILL.md`.
3. **User-invoked on Codex** ([`overlay/`](overlay/)): an `agents/openai.yaml` per skill with
   `policy.allow_implicit_invocation: false`.

## Updating from upstream

```bash
node scripts/sync-vendored.mjs --root plugins/vendor/unslop --check   # OK or STALE
node scripts/sync-vendored.mjs --root plugins/vendor/unslop           # rebuild at upstream HEAD, bump version
```

The map lists each skill's parts individually, so a file or skill that upstream *adds* is left out
rather than failing the sync. Read the printed upstream log before each sync and extend `files` if
something new belongs in the plugin. Then open a PR and merge; CI releases. Full pattern:
[`plugins/vendor/README.md`](../README.md).
