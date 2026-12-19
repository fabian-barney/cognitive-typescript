# Runtime and dependency baseline

Maintenance versions refreshed on 2026-12-19 for #105.

Updated on 2026-10-24 for [#91](https://github.com/fabian-barney/cognitive-typescript/issues/91),
on top of compatible-dependency PR #93. Historical changelog entries retain their original release context.

## Support policy

Official support covers maintained Node.js LTS lines and released lines officially scheduled to become LTS.
Node 22, 24, and 26 are maintained LTS lines and receive full support on Windows, macOS, and Linux.
Use current security patches in each supported line.
See the [Node release schedule](https://github.com/nodejs/Release/blob/main/schedule.json).

Published packages retain `engines.node: >=22.13.0`. This broad expression is an installation floor,
not an official support commitment for EOL, odd-numbered, or otherwise unverified lines.
The private source-build toolchain requires npm 12.2.3 and Node `^22.22.2 || ^24.15.0 || >=26.0.0`,
the intersection of selected direct build-tool requirements, including npm 12, ESLint, and Vitest 5.

Required build, unit-test, and packaged-consumer CI covers Node 22.24.0, 24.24.0, and 26.15.1 on all
three operating systems. Quality, packaging, and release jobs use Node 24.24.0/npm 12.2.3.
Separate Ubuntu consumer checks use npm 11.21.3 to install built archives on Node 22.13.0, 24.0.0,
and 26.0.0 without installing the private source workspace.

## Selected versions and compatibility decisions

The table records resolved lockfile versions. Manifest caret ranges intentionally retain compatible
minimums; their lower bounds are not claims about the version selected by a frozen install.

| Component | Selected lockfile version |
| --- | --- |
| npm / Node definitions | 12.2.3 / 22.20.8 |
| TypeScript | 6.0.3 |
| Vitest / coverage-v8 / Vite | 5.1.2 / 5.1.2 / 8.4.4 |
| Jest / ts-jest | 30.5.2 / 29.4.15 |
| ESLint / typescript-eslint | 10.17.0 / 8.76.0 |
| Prettier / eslint-config-prettier / @eslint/js | 3.10.3 / 10.2.0 / 10.0.1 |
| globals / fast-xml-parser | 17.15.0 / 5.12.1 |
| CRAP Vitest gate | 2.0.2, retaining its native threshold of 6 |
| setup-node | 7.2.0, pinned to its immutable commit |

- TypeScript 7.0.2 does not expose the existing Program, type-checker, symbol, and AST APIs used by the
  analyzer. typescript-eslint requires TypeScript below 6.1; ts-jest requires below 7. Retain TypeScript
  6.0.3 until stable 7.1 API and tooling readiness are evaluated in
  [#90](https://github.com/fabian-barney/cognitive-typescript/issues/90).
- Node definitions intentionally follow the oldest supported runtime rather than latest Node 26 types,
  preventing compilation against APIs absent from Node 22. Runtime tests cover all supported lines.
- The Vitest adapter accepts `^4.0.0 || ^5.0.0`. Isolated consumers install Vitest 4.1.12 and 5.1.2,
  with identically versioned coverage providers and explicit Vite. Jest stays on major 30.
- Vite 8.4.4 resolves Rolldown 1.5.1. Native Rolldown bindings cover every supported CI lane, and native
  validation passes. The optional `@rolldown/binding-wasm32-wasi` fallback is not supported: forced WASI
  tests on Windows still fail drive-letter config resolution.
- Cognitive Complexity remains static analysis: coverage is optional, completion callbacks publish once,
  and the threshold remains 8. The CRAP gate retains threshold 6 and supplies its own TOON 4.4 dependency.
- Repository unit tests resolve the core workspace import to its source entrypoint, avoiding duplicated
  source/compiled coverage identities. Coverage includes package sources explicitly; separate packaged
  consumers verify built exports. Regression tests cover empty property names and omitted loop clauses
  exposed by the precise source-only coverage run, without changing production scoring or naming behavior.
- The production analyzer retains its own TOON encoder. Upgrading the development CRAP dependency does
  not change published Cognitive Complexity report fields, serialization, scoring, or exit codes.
- PostCSS requires nanoid `^3.3.20`; the compatible patched resolution is 3.3.20 rather than nanoid 6.
  The redundant nanoid override and obsolete TOON 2.3.1 override have been removed.
- checkout 7.0.1, upload-artifact 7.0.2, download-artifact 8.0.2, and attest 4.2.2 remain current.
  These changes are included in the aligned 1.1.0 release of all four public packages.

## Advisory status

The October 24 baseline audit reported zero vulnerabilities. The locked workspace audit
(`npm audit --package-lock-only`) with npm 12.2.3 on 2026-12-12 reports 18 affected-package entries, all
moderate, with no low, high, or critical findings. Counts include propagated dependents and are a dated
snapshot, not a continuing security guarantee. The entries propagate from five advisories:

- [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), glob 9.0.0 up to 13.0.7: glob
  10.5.0 through Istanbul's `test-exclude`.
- [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c), glob 13.0.5 through 14.0.5: glob
  13.0.7 through `@jest/reporters`, `jest-config`, and `jest-runtime`.
- [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g), glob through 14.0.5: both glob
  13.0.7 and glob 10.5.0.
- [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), minimatch 7.0.0 up to 11.0.1,
  and [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4), minimatch 7.4.0 through
  11.0.7: minimatch 10.2.6 through glob 13 and `test-exclude`, and minimatch 9.0.9 through glob 10. ESLint
  and typescript-eslint resolve the patched minimatch 11.0.12.

Every path runs through Jest: glob 13 directly through its packages, and `test-exclude` through its Istanbul
coverage instrumentation (`babel-plugin-istanbul`). This is repository test tooling that reads trusted
repository globs and configuration; restrict test and coverage configuration to trusted sources. Jest is
also a host-runner peer of the published Jest adapter, so these residuals appear in that adapter's peer
dependency closure. Core, CLI, and Vitest runtime/peer SBOM closures contain none of the affected packages.
Consumer resolution can differ within published ranges. Re-audit the selected graph during dependency
maintenance.

With the pinned npm 12.2.3, `npm audit` reports a fix via `npm audit fix`, but that only moves
`babel-plugin-istanbul` to 8.0.2 and leaves all 18 entries; older npm releases may instead propose
downgrading Jest. Do not apply such downgrades or force glob or minimatch majors into the existing Jest and
Istanbul ranges to obtain an apparently clean audit.

The [deepmerge prototype poisoning](https://github.com/advisories/GHSA-gcqx-w48m-w2h4) advisory recorded by
the 2026-11-15 maintenance audit is no longer reported.
[fast-xml-parser stop-node scanning](https://github.com/advisories/GHSA-474x-hrwr-fgx4) affected version
5.11.2 and is resolved by the locked 5.12.1 from #99, released in 1.1.1. The analyzer uses XMLBuilder for
JUnit output; it never invoked the affected XMLParser path with the non-default stopNodes option.

The October 18 assessment recorded sprintf-js through Jest/Istanbul -> `@istanbuljs/load-nyc-config`
-> js-yaml -> argparse. CVE-2026-97058 was rejected on October 12, and GitHub subsequently
[withdrew GHSA-hp3w-g68c-fv3c](https://github.com/advisories/GHSA-hp3w-g68c-fv3c) on October 22.
It is no longer an active residual advisory or audit discrepancy. No incompatible override or Jest downgrade
was used to change that status. The dependency chain remains in Jest's host-tool graph; it is absent from
the assessed core/CLI and Vitest runtime/peer closures.

## Licenses and release artifacts

Vitest, Vite, TOON, and fast-xml-parser retain MIT licenses; TypeScript and the analyzer are Apache-2.0.
The separately installed Vite host-tool graph includes Lightning CSS 1.33.0 and platform bindings under
MPL-2.0, unchanged from the previous graph. Preserve license/notices and corresponding-source availability
when redistributing that component or a bundled host application; this change modifies none of its source.
Its upstream source is [Lightning CSS](https://github.com/parcel-bundler/lightningcss).

Analyzer archives contain their own Apache-2.0 license and external dependency declarations. Dependency
packages retain their licenses and notices. Per-package SBOMs retain locked runtime/peer identities,
package URLs, aliases, and dependency edges, including optional platform components. Unrelated development
tools and the private parent are excluded. Missing/ambiguous roots, duplicate references, incomplete
closures, incorrect archive contents, and checksum mismatches fail verification.

The Node 24/npm 12 packaging job builds archives/SBOMs once. Every consumer job verifies those exact
artifacts with its installed runners; published engine and peer declarations are checked after installation.
Existing provenance/SBOM attestations and trusted-publisher identity remain unchanged. An unchanged-version
main merge is a successful release no-op and does not create tags or publish packages.
