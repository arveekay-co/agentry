# Plugins — the authoring guide

How to add a plugin, run your local edits, ship an update, and cut a release. Commands run from the
**repo root**. To *use* a published plugin, see the root [README](../README.md#install).

First-party plugins sit at `<name>/`; `vendor/` holds vendored third-party plugins. This directory
is also the **dev-channel marketplace root** for both hosts.

> **For AI agents:** execution rules, conventions, and boundaries live in [AGENTS.md](../AGENTS.md).

## Contents

| Section | What's in it |
|---|---|
| [**Dev channel**](#dev-channel) | Running your in-progress edits instead of the published release |
| [**Adding a new plugin**](#adding-a-new-plugin) | The end-to-end flow for a plugin that doesn't exist yet |
| [**Host support**](#host-support) | Deciding whether a plugin also ships to Codex |
| [**Registering a plugin in the catalogs**](#registering-a-plugin-in-the-catalogs) | The catalog entries, field by field |
| [**Vendoring**](#vendoring) | Wrapping an upstream project under `vendor/` |
| [**Shipping a plugin update**](#shipping-a-plugin-update) | The path for a plugin that already ships |
| [**Releasing a plugin**](#releasing-a-plugin) | Version bump → merge → automatic tags, and rollback |

## Dev channel

The dev channel (`agentry-dev`) loads plugins from your working tree instead of a release. Its
catalogs list the same plugins as stable, with `./` working-tree sources — the shape per host is in
[Registering a plugin in the catalogs](#registering-a-plugin-in-the-catalogs).

**Dev replaces stable; it does not install alongside it.** Both answer to the same `/<plugin>:`
namespace, so take the stable copy out first: disable it on Claude Code, remove it on Codex.

### Claude Code

```
/plugin marketplace add <path-to-this-repo>/plugins
/plugin disable <plugin>@agentry         # the stable copy, when installed
/plugin install <plugin>@agentry-dev     # choose local scope ("in this repo only")
/reload-plugins                          # after every edit, and after any /plugin change
```

Switch back with `/plugin disable <plugin>@agentry-dev` and `/plugin enable <plugin>@agentry`.

Every checkout names its dev marketplace `agentry-dev`, so only one is registered at a time. To
point it at a git worktree, `/plugin marketplace remove agentry-dev`, then add
`<path-to-worktree>/plugins`.

### Codex

```
codex plugin marketplace add <path-to-this-repo>/plugins
codex plugin remove <plugin>@agentry     # the stable copy, when installed
codex plugin add <plugin>@agentry-dev
```

Codex installs a copy into its cache, keyed by version. After an edit, re-run
`codex plugin add <plugin>@agentry-dev`; to try it without touching your real setup, set
`CODEX_HOME` to a scratch directory first.

## Adding a new plugin

Authoring is human-led and AI-assisted: the human drives intent and approves each step.

1. **Name and goal.** Define what the plugin is for, then name it (kebab-case).
2. **Build it.**
   1. Create `plugins/<name>/build/.claude-plugin/plugin.json` with the manifest fields in
      [AGENTS.md § Per-plugin contract](../AGENTS.md#per-plugin-contract); `license` is `MIT`.
   2. Write the components under `build/`, in the component directories the same contract lists.
      Set `disable-model-invocation: true` on any skill meant to be run by name.
   3. Decide Codex support — [Host support](#host-support).
   4. Test what is worth testing (evals for skills whose output quality matters, fixture tests for
      hooks), kept beside the plugin so a later change can re-run them.
   5. Get a fresh-context review from an agent that did not produce the work.
   6. Write `plugins/<name>/README.md`: what it does, install, usage.
3. **Register** it in the catalogs — [below](#registering-a-plugin-in-the-catalogs) — and add a
   row to the root README's plugin table.
4. **Merge.** `node --test "scripts/test/*.test.mjs" && node scripts/validate.mjs` must pass
   (Node ≥ 24). Without the `claude` CLI on `PATH`, the local run warns and skips
   `claude plugin validate --strict`. CI runs the tests and `node scripts/validate.mjs --ci` on the
   PR, where `--ci` makes the CLI required, and tags the first release on merge.

Set `version` per semver — **MAJOR** breaking, **MINOR** additive, **PATCH** fix/doc, `-rc.N` for a
release candidate. Bumping it is what triggers a release.

## Host support

A plugin ships to Codex when **every** component it ships works there. The rules — what travels,
version parity, user-invoked skills, hooks — are in [AGENTS.md § Host support](../AGENTS.md#host-support).
To make a plugin Codex-hosted:

1. Add `build/.codex-plugin/plugin.json`: the Claude Code manifest's fields with the same values
   ([AGENTS.md § Per-plugin contract](../AGENTS.md#per-plugin-contract)), plus
   `"skills": "./skills/"` (and `mcpServers` / `hooks` paths if it ships them) and an `interface`
   block (`displayName`, `shortDescription`,
   `developerName`, `category`). Model: [`vendor/unslop/build/.codex-plugin/plugin.json`](vendor/unslop/build/.codex-plugin/plugin.json).
2. For each user-invoked skill, add `skills/<skill>/agents/openai.yaml`:

   ```yaml
   interface:
     display_name: "<Display Name>"
   policy:
     allow_implicit_invocation: false
   ```

3. List it in both Codex catalogs.

`scripts/validate.mjs` fails the build when any of these is out of step.

## Registering a plugin in the catalogs

Every plugin goes in both Claude Code catalogs; a Codex-hosted plugin also goes in both Codex
catalogs. Each entry points at the plugin's `build/` directory.

| Catalog | File | `source` |
|---|---|---|
| Claude Code stable | `.claude-plugin/marketplace.json` | `git-subdir` object (below) |
| Claude Code dev | `plugins/.claude-plugin/marketplace.json` | `"./<name>/build"` |
| Codex stable | `.agents/plugins/marketplace.json` | `git-subdir` object (below) |
| Codex dev | `plugins/.agents/plugins/marketplace.json` | `{ "source": "local", "path": "./<name>/build" }` |

Vendored plugins carry the `vendor/` segment: `plugins/vendor/<name>/build`, `./vendor/<name>/build`.

The stable `source`, identical in both hosts' catalogs:

```json
{
  "source": "git-subdir",
  "url": "https://github.com/arveekay-co/agentry.git",
  "path": "plugins/<name>/build",
  "ref": "<name>--stable"
}
```

- `name` — exactly the manifest `name`. Release tags are named after it.
- `ref` — the moving tag CI advances on every release. Set it once; never edit it.
- `description` (Claude Code stable) — copied verbatim from `plugin.json`; the validator checks they
  match.
- `policy` and `category` (Codex) — `{ "installation": "AVAILABLE", "authentication": "ON_INSTALL" }`
  and a category such as `"Coding"`.

Stable catalogs are the release fence: CI tags only plugins listed there.

## Vendoring

Upstream skills without a plugin manifest are wrapped under `vendor/` and rebuilt from a pinned
upstream commit by `scripts/sync-vendored.mjs`. Full guide: [`vendor/README.md`](vendor/README.md).

## Shipping a plugin update

1. Edit the plugin's `build/` (vendored plugins: its `patches/` or `overlay/`, then a sync).
2. Update its `README.md` if what a user sees or runs changed.
3. Bump `version` in every manifest the plugin has — PATCH for a fix or doc change, MINOR additive,
   MAJOR breaking.
4. Open a PR and merge. CI releases on merge.

Substantive changes also re-run the plugin's evals or fixture tests and get a fresh-context review
before merging. Catalogs are never edited per release.

## Releasing a plugin

Releases are automatic. Bump `version`, open a PR, merge. On every push to `main`, CI validates the
tree and then runs `scripts/release.mjs`, which, for each plugin in a stable catalog whose version
has no tag yet, tags the merge commit:

| Tag | Kind | What it's for |
|---|---|---|
| `<plugin>--v<version>` | immutable, one per release | Rollback target, audit history, and the tags Claude Code's [plugin-dependencies resolver](https://code.claude.com/docs/en/plugin-dependencies) matches semver ranges against (the double hyphen is required). |
| `<plugin>--stable` | moving, force-updated | The ref both stable catalogs pin, so users get the latest release without re-pinning. |

A `-rc.N` version gets its `--v` tag but **does not move `--stable`**: stable users never receive a
release candidate. To try one, install from the dev channel at that commit.

The release step is idempotent: a push without a version bump, or a re-run, tags nothing. Preview
it locally with `git fetch --tags && node scripts/release.mjs --dry-run` — the script compares against
local tags.

**State the version in the PR.** CI tags whatever the manifest holds at merge; review is what
catches a PR titled for one version that bumps to another.

**Rollback** a bad release:

```
git tag -f <plugin>--stable <plugin>--v<prior-version>
git push -f origin <plugin>--stable
```

Users pick it up with the normal update flow. The cleaner path is usually a patch release that
reverts the change.
