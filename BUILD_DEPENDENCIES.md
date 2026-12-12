# Build Dependencies & Secrets

This document lists the CI workflows and the secrets they use. All workflow files are under `.github/workflows/`.

---

## Releases

Releases need no secrets: they use the automatic `GITHUB_TOKEN` and publish only to GitHub Releases.

| Workflow            | Trigger                         | Publishes                                                         |
| ------------------- | ------------------------------- | ----------------------------------------------------------------- |
| `release.yml`       | Push a `v*` tag                 | A release (`v1.4.0`) or pre-release (any tag with a `-suffix`)    |
| `snapshot.yml`      | Push to `main`, or run manually | The rolling `snapshot` pre-release, replaced on each run          |
| `release-build.yml` | Called by the two above         | VS Code `.vsix` per platform, JetBrains `.zip`, CLI `.tgz`, sums |

To cut a release:

```bash
git tag v1.4.0 && git push origin v1.4.0          # stable
git tag v1.4.0-beta.1 && git push origin v1.4.0-beta.1  # pre-release
```

The tag's version is stamped into all three artifacts.

---

## PR Checks

`pr-checks.yaml` and `cli-pr-checks.yml`. Tests that need a provider key skip or fail without it; add only the keys for providers you want tested.

| Secret                                                              | Purpose                                          |
| ------------------------------------------------------------------- | ------------------------------------------------ |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`             | Provider integration tests                       |
| `MISTRAL_API_KEY`, `VOYAGE_API_KEY`, `RELACE_API_KEY`               | Provider integration tests                       |
| `INCEPTION_API_KEY`, `AZURE_OPENAI_API_KEY`                         | Provider integration tests                       |
| `AZURE_FOUNDRY_CODESTRAL_API_KEY`, `AZURE_FOUNDRY_MISTRAL_SMALL_API_KEY` | Provider integration tests                  |
| `AZURE_OPENAI_GPT41_API_KEY`                                        | Provider integration tests                       |
| `CI_GITHUB_TOKEN`                                                   | Downloading ripgrep without rate limits          |
| `GH_ACTIONS_SSH_TEST_KEY_PEM`, `GH_ACTIONS_SSH_TEST_DNS_NAME`       | SSH remote connection tests                      |

---

## Other

| Workflow                             | Purpose                                              |
| ------------------------------------ | ---------------------------------------------------- |
| `docs-gh-pages.yml`                  | Builds `docs-site` and deploys it to GitHub Pages    |
| `submit-github-dependency-graph.yml` | Submits the Gradle dependency graph for Dependabot   |
