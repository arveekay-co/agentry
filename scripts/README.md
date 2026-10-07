# scripts/

Repo tooling — zero-dependency Node ≥ 24, run from the repo root. Nothing here ships in a plugin.
Each script's header comment documents its flags.

| Script | Purpose | Run by |
|---|---|---|
| `validate.mjs` | Checks manifests (both hosts), the four catalogs, skill frontmatter, vendored integrity, and `claude plugin validate --strict` | you, and CI on every PR and before every release |
| `release.mjs` | Tags each shipping plugin whose version has no `<plugin>--v<version>` tag yet and moves `<plugin>--stable` (not for `-rc.N`) | CI on push to `main`; `--dry-run` locally |
| `sync-vendored.mjs` | Rebuilds a vendored plugin from its pinned upstream (map → patch → overlay), checks staleness, verifies integrity | you, on demand ([`plugins/vendor/README.md`](../plugins/vendor/README.md)) |

`test/` holds the tests for this tooling, for the scripts that plugins ship, and for the repo-side
eval code and task data of a plugin (`crew-evals.test.mjs`). They build their fixtures in temp
directories and start no Claude session.

## The gate

```bash
node --test "scripts/test/*.test.mjs" && node scripts/validate.mjs
```

`validate.mjs` runs `claude plugin validate --strict` only when `claude` is on `PATH`; without it
the step is skipped with a warning. `--ci` makes the CLI required, and CI runs the gate with it.
