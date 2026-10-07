# plugins/vendor/ — vendored third-party plugins

Every directory here wraps an **upstream third-party skill set** as a shipping plugin. Vendored
plugins install like first-party ones (`<name>@agentry`); the difference is where their files come
from. `build/` — everything except the host manifests — is **rebuilt from a pinned upstream commit
by `scripts/sync-vendored.mjs`**, never edited in place. CI recomputes its tree hash on every PR.

## When to vendor

Vendor any third-party skill set the marketplace should offer, whether or not upstream ships a
plugin manifest. Stable catalog entries resolve only to this repository (`scripts/validate.mjs`
enforces the URL), so a vendored copy is how upstream code gets listed. It survives upstream
deletion or force-push and releases through this repo's tags.

Only vendor what the license permits us to redistribute (MIT, Apache-2.0, BSD). The upstream
license file must travel with the code.

## Anatomy

```
plugins/vendor/<name>/
├── README.md              provenance, what changed vs upstream, install, usage
├── vendor.json            vendoring inputs — fields in the table below
├── patches/*.patch        optional — edits to upstream files
├── overlay/               optional — files we author, added to build/
└── build/
    ├── .claude-plugin/plugin.json   our manifest (never touched by the sync, except version)
    ├── .codex-plugin/plugin.json    when Codex-hosted
    └── …                            managed: produced by the sync
```

The sync builds the managed tree in three stages, then mirrors it into `build/` (deleting files that
are no longer produced):

1. **Map** — copy each `files` entry from upstream: `"dest under build/": "upstream src"`. A src may
   be a file or a directory; one src may feed several dests (e.g. the repo `LICENSE` into every
   skill directory). Anything not mapped is not vendored.
2. **Patch** — apply `patches/*.patch` in name order with `git apply`. Patches are unified diffs
   whose paths are relative to `build/` (`a/skills/<skill>/SKILL.md`). A patch that no longer
   applies stops the sync.
3. **Overlay** — copy `overlay/` into the tree, same layout as `build/`. An overlay file may only
   add; a change to an upstream file belongs in a patch.

### `vendor.json`

| Field | Value |
|---|---|
| `upstream` | Upstream git URL (public HTTPS) |
| `commit` | Pinned upstream SHA — written by the sync |
| `syncedAt` | Date of the last content change — written by the sync |
| `license` | Upstream license identifier |
| `licenseNote` | *Optional.* Anything a redistributor must know beyond the identifier |
| `files` | The `dest → src` map above |
| `smoke` | *Optional.* Sanity command run from `build/` after each sync |
| `treeHash` | SHA-256 over the managed tree — written by the sync, verified by CI |

## Vendoring a new plugin

1. Check the license permits redistribution.
2. Create `plugins/vendor/<name>/` with `README.md`, `vendor.json` (`upstream`, `commit` set to the
   SHA to pin, `license`, `files`, optional `smoke`), and `build/.claude-plugin/plugin.json`. Add
   `patches/` and `overlay/` only if needed — e.g. a patch adding `disable-model-invocation: true`,
   and an overlay `agents/openai.yaml` per user-invoked skill for Codex
   ([Host support](../README.md#host-support)).
3. Bootstrap: `node scripts/sync-vendored.mjs --root plugins/vendor/<name> --ref <sha>`. The first
   sync leaves `version` as you wrote it; later syncs bump it.
4. Register in the catalogs and merge — [`plugins/README.md`](../README.md#registering-a-plugin-in-the-catalogs).

Worked example: [`unslop/`](unslop/) — maps three skills out of a research repo, patches them to
user-invoked, and overlays the Codex policy.

## Keeping a vendored plugin current

```bash
node scripts/sync-vendored.mjs --all --check                          # integrity + OK/STALE per plugin
node scripts/sync-vendored.mjs --root plugins/vendor/<name>           # sync to upstream HEAD
node scripts/sync-vendored.mjs --root plugins/vendor/<name> --ref <sha>   # sync to a specific commit
```

After editing `patches/` or `overlay/`, rebuild at the current pin with `--ref <pinned commit>`.

| Step | Who |
|---|---|
| Detect that upstream moved (`--check`) | **script**, run on demand |
| Fetch, map, patch, overlay, mirror; update `commit` / `syncedAt` / `treeHash` | **script** |
| Bump `version` in every manifest (MINOR by default; `--bump patch\|major`) | **script** — amend if the severity differs |
| Run `smoke` | **script** |
| Read the printed upstream log and the diff — including files upstream added that the map does not cover | **you** |
| Commit, open the PR | **you** — the script never touches git state |
| Tag the release on merge | **CI** |

The sync refuses to run when the managed tree was edited in place (`--force` rebuilds it), when a
patch no longer applies, when an overlay would overwrite a mapped file, or when an upstream license
file changed (`--accept-license-change`, after a human has read it).

Sync is manual on purpose: an automated job would run unreviewed upstream code (the smoke command)
under a write-capable CI token. The CI integrity check — `sync-vendored.mjs --all --verify-integrity`,
run by `scripts/validate.mjs` — is offline and executes nothing vendored.
