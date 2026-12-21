# GitHub Pages deployment guide

This repository builds the fully embedded Video Face Redactor HTML with GitHub Actions and publishes `dist/` to GitHub Pages.

Expected URL:

```text
https://ttomohisa.github.io/htmlapps-video-face-redactor/
```

## 1. Enable GitHub Pages once

1. Open the repository on GitHub.
2. Open **Settings -> Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.

Use the generated `dist/` artifact. Publishing the repository root or the `docs/` folder from a branch would bypass the build.

## 2. Deploy

Push to `main` or select **Actions → Deploy standalone app to GitHub Pages → Run workflow** on `main`.

1. The workflow checks out the source, restores the pinned MP4Box.js cache when available and runs the repository checks.
2. It builds `dist/index.html` and `dist/index.self-extract.html`. The artifact tests check both files and verify that decompression restores exactly the standalone HTML.
3. If Pages is enabled, it uploads `dist/` as a Pages artifact and deploys to the `github-pages` environment.

If Pages has not been enabled yet, the build still succeeds and the deployment is skipped with setup instructions in the workflow summary.

## 3. Verify the deployment

After the deploy job succeeds, open:

```text
https://ttomohisa.github.io/htmlapps-video-face-redactor/
```

Check **How to use & notes → App information** for the version and UTC build time. The first page load comes from GitHub Pages. Videos selected afterward are processed locally in the browser and are not uploaded by the app.

## Updates

Normal updates only require a push to `main`. The Pages workflow rebuilds the generated HTML from source and pinned dependencies, so `dist/index.html` does not need to be committed manually.

Pull requests run [build checks](../.github/workflows/build-standalone.yml). Same-repository PRs targeting `main` also get a [temporary preview](PR_PREVIEW_SECURITY.md).

## GitHub Releases

The [release workflow](../.github/workflows/release.yml) runs separately on pushes to `main`. For a new stable version it verifies the build, creates a tag at the merged commit and publishes both HTML files and their manifests. A Pages deployment can succeed even when the version already has a release. Check the [release instructions](../README.md#publish-a-github-release) and [workflow runs](https://github.com/ttomohisa/htmlapps-video-face-redactor/actions/workflows/release.yml) for publication status.

## Troubleshooting

### The Pages URL returns 404

- Confirm **Settings -> Pages -> Source** is **GitHub Actions**.
- Confirm **Deploy standalone app to GitHub Pages** completed successfully.
- Wait briefly after the first deployment and reload the page.

### `configure-pages` reports that the Pages site does not exist

Enable Pages once from **Settings -> Pages -> GitHub Actions**, then rerun the workflow. The deployment workflow checks this before calling `configure-pages` so a missing one-time setting does not make the build itself fail.

### Dependency download fails

The build downloads the exact MP4Box.js version pinned in `dependencies.json`. A transient network error can usually be handled by rerunning the workflow.
