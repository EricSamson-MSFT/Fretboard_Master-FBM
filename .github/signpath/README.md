# SignPath Foundation setup for FBM

This is a pre-enrollment integration, not evidence of a certificate or an endorsement. The [workflow](../workflows/signpath.yml) runs manually on `main`, on a GitHub-hosted Windows runner. It never publishes a release.

## Before applying

1. Review the [Foundation conditions](https://signpath.org/terms.html), including project reputation, OSS-only components, dependency licensing, MFA for all team members on GitHub and SignPath, review of external changes and manual signing approvals. Approval is discretionary, especially for a new repository.
2. Confirm the [Code signing policy](../../README.md#code-signing-policy), maintainer roles and privacy disclosure. Include the complete Apache-2.0 license in the repository before applying; the current Cargo and README declarations alone do not give GitHub a detected license. Check dependency notices and distribution rights. If the Foundation considers the automatic GitHub update check subject to its data-transfer conditions, resolve its installer disclosure and opt-out requirements before requesting production signatures.
3. After merging the workflow into `main`, choose **Actions → Windows SignPath → Run workflow**, leave **Submit both signing requests** unchecked and select `main`. This needs no SignPath credentials. Inspect `unsigned-apps` and `unsigned-installers` as sample ZIPs for onboarding. **Do not distribute these samples.**
4. Use the [Foundation application](https://signpath.org/apply). Provide your own contact details, actual release/download history and the following project information:

   - **Project:** Fretboard Master (FBM), an offline Windows guitar and bass fretboard learning app with scales, chords and saved practice diagrams.
   - **Repository:** https://github.com/EricSamson-MSFT/Fretboard_Master-FBM
   - **Downloads:** https://github.com/EricSamson-MSFT/Fretboard_Master-FBM/releases
   - **License:** Apache-2.0. **Build:** GitHub Actions on Windows x64, Rust/Tauri and React. Request two artifact configurations for one project and two manual approvals per release: first the app variants and uninstaller, then the NSIS and MSI packages.

## After approval

1. Install the [SignPath GitHub App](https://github.com/apps/signpath) for this repository only. In SignPath link the project to the [GitHub.com Trusted Build System](https://docs.signpath.io/trusted-build-systems/github). Restrict signing to this repository's reviewed `main` workflow. Require manual approval and timestamped SHA-256 Authenticode signatures. Use a submitter-only API token, not an approver's credentials.
2. In the SignPath project create `fbm-apps` from [fbm-apps.xml](fbm-apps.xml) and `fbm-installers` from [fbm-installers.xml](fbm-installers.xml). Enable both for the policy. SignPath does not automatically import repository XML. If names, product metadata or the MSI manufacturer change, review the rules and update both copies. The workflow supplies `version`.
3. In GitHub **Settings → Environments**, create `signpath`, restrict deployments to the `main` branch, and protect changes to that branch and workflow. Add environment **secret** `SIGNPATH_API_TOKEN` and environment **variables** `SIGNPATH_ORGANIZATION_ID`, `SIGNPATH_PROJECT_SLUG`, `SIGNPATH_SIGNING_POLICY_SLUG` and `SIGNPATH_CERT_SHA256`. Use the 64 hexadecimal digits of the signing certificate's SHA-256 fingerprint, without separators. Confirm it independently with SignPath, not from a downloaded installer. Review rotations before changing the pin. Never put the Tauri private key in GitHub.
4. Update the policy status in the main README once approved. Link `[Code signing policy](https://github.com/EricSamson-MSFT/Fretboard_Master-FBM#code-signing-policy)` from each signed release and identify the Windows publisher as **SignPath Foundation**. Do not retroactively label old releases as signed.

## Produce a signed release

1. Set matching stable versions in npm, Tauri and the Cargo workspace, including both lockfiles. Push the reviewed release commit to `main`. Run **Windows SignPath** on `main` with signing enabled. This starts a universal Mac build in parallel; unsigned rehearsals remain Windows-only. Check the commit, workflow, artifact paths and version in SignPath before approving **each** request. Each waits up to one hour. A missing, invalid, untimestamped or unexpected certificate stops the process.
2. On the trusted Windows x64 signing PC, use PowerShell 7, GitHub CLI, a clean checkout of that exact commit, `npm ci` and the original FBM updater key pair. Start with a fresh `target\signpath` directory. Obtain the run ID from the successful workflow and the certificate fingerprint from your trusted SignPath configuration.

   ```powershell
   $run = Read-Host 'Approved Windows SignPath run ID'
   $sha = git rev-parse HEAD
   $version = (Get-Content -Raw .\package.json | ConvertFrom-Json).version
   $env:SIGNPATH_CERT_SHA256 = Read-Host 'Approved signing certificate SHA-256'
   $build = gh run view $run --json headSha,headBranch,workflowName,conclusion | ConvertFrom-Json
   if ($LASTEXITCODE -ne 0 -or $build.headSha -ne $sha -or $build.headBranch -ne 'main' -or
       $build.workflowName -ne 'Windows SignPath' -or $build.conclusion -ne 'success') {
       throw 'Expected a successful Windows SignPath build of this exact main commit'
   }
   if (Test-Path .\target\signpath\signed-installers) { throw 'Use a fresh download directory' }
   gh run download $run -n "fbm-signed-$version-$sha" -D .\target\signpath\signed-installers
   if ($LASTEXITCODE -ne 0) { throw 'Signed download failed' }
   if (Test-Path ".\target\macos\$sha") { throw 'Use a fresh Mac download directory' }
   gh run download $run -n "fbm-macos-$sha" -D ".\target\macos\$sha"
   if ($LASTEXITCODE -ne 0) { throw 'Mac download failed' }
   Get-FileHash ".\target\macos\$sha\*"
   # Compare with the SHA-256 values in the Mac job before continuing.
   npm run release:signpath -- --include-macos
   if ($LASTEXITCODE -ne 0) { throw 'Release preparation failed' }
   ```

3. This verifies both Windows installers again and signs the final update files with the original Tauri key and `--app-version`. **Do not run `release:windows` here**: it rebuilds without Authenticode. Smoke-test both installation types, the installed app's publisher and the updater on clean Windows machines. Attach the EXE, MSI, DMG, `.app.tar.gz` and `latest.json` from `target\signpath\fbm-vX.Y.Z` to the corresponding draft release. Check hashes, updater signatures, policy link and tag before publishing as latest stable.

If a request fails, do not substitute rehearsal artifacts or rebuild locally. Investigate and restart the workflow. Use a fresh download directory for retries; do not mix artifacts from different runs.
