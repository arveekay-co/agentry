# scripts/

Repo tooling — zero-dependency Node ≥ 24, run from the repo root. Nothing here ships in a plugin.
Each script's header comment documents its flags.

| Script | Purpose | Run by |
|---|---|---|
| `validate.mjs` | Checks manifests (both hosts), the four catalogs, skill frontmatter, vendored integrity, and `claude plugin validate --strict` | you, and CI on every PR and before every release |
| `release.mjs` | Tags each shipping plugin whose version has no `<plugin>--v<version>` tag yet and moves `<plugin>--stable` (not for `-rc.N`) | CI on push to `main`; `--dry-run` locally |
| `sync-vendored.mjs` | Rebuilds a vendored plugin from its pinned upstream (map → patch → overlay), checks staleness, verifies integrity | you, on demand ([`plugins/vendor/README.md`](../plugins/vendor/README.md)) |

`test/` holds the tests for this tooling and for the scripts that plugins ship. They build their
fixtures in temp directories:

```bash
node --test "scripts/test/*.test.mjs"
```
