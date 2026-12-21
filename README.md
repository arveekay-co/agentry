# agentry

Reusable plugins for AI coding agents — **Claude Code** and **OpenAI Codex** — from one
marketplace: capability-tier subagents, day-to-day workflow skills, and vendored third-party skills.

**Built for Claude Code first.** Day-to-day development targets Claude Code and Claude models; where
a plugin pins a model it pins a Claude model (`crew`'s tiers run Claude Opus and Sonnet). The Codex
groundwork is in place: a Codex catalog, Codex manifests for plugins that can run there, and a
validator that checks both hosts. Codex support is added one plugin at a time, and the table below
shows where each plugin stands.

## Plugins

| Plugin | What it does | Claude Code | Codex |
|---|---|:-:|:-:|
| [`crew`](plugins/crew/) | Five generic capability-tier subagents (minimal → exhaustive) that differ only in the model and effort each pins. A session picks one by the shape of the work, a `tier` skill picks one for a plugin step, and other plugins dispatch them by name. Needs Claude Code ≥ 2.1.354 ([requirements](plugins/crew/README.md#requirements)). | ✓ | — |
| [`productivity`](plugins/productivity/) | Commit with a Conventional Commits message, create branches with Conventional Branch names, open a PR against the branch it was cut from, merge by the `main`/`develop` workflow on a command you type, and hold a session, or rewrite a file, to plain language. Installs `crew` automatically, with its [requirements](plugins/crew/README.md#requirements). | ✓ | — |
| [`unslop`](plugins/vendor/unslop/) | Three user-invoked guardrails that strip the tells making UI, code, and prose read as AI-generated. Vendored from [JCarterJohnson/vibecoded-design-tells](https://github.com/JCarterJohnson/vibecoded-design-tells). | ✓ | ✓ |

A dash means the plugin relies on something that host does not support: Codex plugins cannot ship
subagents, and `productivity`'s `git` skill dispatches a `crew` subagent and pre-approves its
commands with the Claude-only `allowed-tools` setting.

## Install

### Claude Code

```
/plugin marketplace add arveekay-co/agentry
/plugin install <plugin>@agentry
/reload-plugins
```

To make a repo's collaborators get the marketplace automatically, commit it to the repo's
`.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "agentry": { "source": { "source": "github", "repo": "arveekay-co/agentry" } }
  },
  "enabledPlugins": { "productivity@agentry": true }
}
```

### Codex

```
codex plugin marketplace add arveekay-co/agentry
codex plugin add <plugin>@agentry
```

Or browse with `/plugins` inside Codex.

## Update

Each plugin releases independently; the catalogs always point at each plugin's latest stable
release.

| Host | Command |
|---|---|
| Claude Code | `/plugin marketplace update agentry`, then `/plugin update <plugin>@agentry`, then `/reload-plugins` |
| Codex | `codex plugin marketplace upgrade agentry`, then `codex plugin add <plugin>@agentry` |

## Contributing

Authoring, the local dev channel, and the release flow: [`plugins/README.md`](plugins/README.md).
Conventions for AI agents working in this repo: [`AGENTS.md`](AGENTS.md).

## License

[MIT](LICENSE) for everything first-party. Vendored plugins keep their upstream license, shipped
beside the code — see each plugin's README.
