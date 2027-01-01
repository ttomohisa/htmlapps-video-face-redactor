# PR preview security

For a same-repository pull request targeting `main`, [the preview build](../.github/workflows/preview.yml) runs on a read-only token without Cloudflare credentials or persisted checkout credentials. It builds the regular standalone HTML, runs Chromium checks against the local build, and uploads the static site and layout evidence as separate artifacts. A second read-only [media job](../.github/workflows/verify-media.yml) opens the HTML from that same artifact in an H.264-capable browser and inspects exported files. A failed media check fails the preview build; it does not run with deployment credentials.

[The publishing workflow](../.github/workflows/preview-deploy.yml) uses trusted code from the default branch. It validates the source run, repository, open PR, current head SHA and named artifact before deploying static files. The deployment job uses its own trusted configuration and tooling. It does not run code or npm configuration from the artifact.

A separate job with read-only repository access and no Cloudflare credentials probes the public URL for HTTP 200. The check named **PR preview browser tests** reports that public probe. The Chromium checks run before deployment. [Cleanup](../.github/workflows/preview-cleanup.yml) uses the trusted base workflow.

Changes to trusted preview configuration take effect after merging into the default branch. Limit Cloudflare permissions to the deployment scope, and use branch protection and review for changes to workflows.

## Public browser checks

The header check verifies the language switch followed by Help, their localized names and tooltips, 44 × 44 px targets, a 20 px Help icon and an 8 px gap on narrow screens or coarse pointers (16 px otherwise). It also verifies that Escape closes Help and restores keyboard focus.

The trusted read-only check compares the served HTML with the SHA-256 of the uploaded document. Chromium, Firefox and WebKit use fresh profiles at 320, 390 and 1360 px to check Japanese and English, opening and closing Help, horizontal overflow, browser errors and unexpected network requests. See **PR preview browser tests** on the PR head commit and the linked Actions run. Failed browser cases save available screenshots for seven days. Trusted workflow changes apply to subsequent PRs after landing on the default branch.

## Close and retry

A same-repository PR closure triggers **PR preview closed** without credentials or checkout. **Cleanup PR preview** runs from the default branch. It verifies the PR, repository, base branch and head or merge commit, waits for the per-PR deployment queue, then checks the PR again before deleting only its preview. For an earlier missed event, select **Cleanup PR preview → Run workflow** on main and enter the closed PR number. Allow time for the original URL to return HTTP 404.
