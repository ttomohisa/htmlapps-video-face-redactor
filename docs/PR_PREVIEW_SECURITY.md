# PR preview security

For a same-repository pull request targeting `main`, [the preview build](../.github/workflows/preview.yml) runs on a read-only token without Cloudflare credentials or persisted checkout credentials. It builds the regular standalone HTML, runs Chromium checks against the local build, and uploads the static site and layout evidence as separate artifacts.

[The publishing workflow](../.github/workflows/preview-deploy.yml) uses trusted code from the default branch. It validates the source run, repository, open PR, current head SHA and named artifact before deploying static files. The deployment job uses its own trusted configuration and tooling. It does not run code or npm configuration from the artifact.

A separate job with read-only repository access and no Cloudflare credentials probes the public URL for HTTP 200. The check named **PR preview browser tests** reports that public probe. The Chromium checks run before deployment. [Cleanup](../.github/workflows/preview-cleanup.yml) uses the trusted base workflow.

Changes to trusted preview configuration take effect after merging into the default branch. Limit Cloudflare permissions to the deployment scope, and use branch protection and review for changes to workflows.
