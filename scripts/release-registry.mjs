import { jsonRequest, npmPackageUrl } from "./release-lib.mjs";
import { digest } from "./release-artifacts.mjs";

const ATTEMPTS = 60;
const waitForPropagation = () => new Promise((resolve) => setTimeout(resolve, 10000));

// npm installs from the full package document, but other clients can use the abbreviated one. The registry caches both
// separately, so a version can be visible in one and still missing in the other.
const INSTALL_DOCUMENTS = ["application/json", "application/vnd.npm.install-v1+json"];

const temporaryNetworkCodes = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_SOCKET"
]);

function temporaryRegistryFailure(error) {
  return (
    error.status === 429 ||
    (error.status >= 500 && error.status <= 599) ||
    error.name === "TimeoutError" ||
    (error instanceof TypeError && temporaryNetworkCodes.has(error.cause?.code))
  );
}

function integrityMatches(metadata, expected, packageName, representation = "") {
  const integrity = metadata?.dist?.integrity;
  if (integrity == null) return false;
  if (integrity !== expected) throw new Error(`npm ${representation}integrity mismatch: ${packageName}`);
  return true;
}

async function hasPublishedProvenance(metadata, request) {
  const url = metadata.dist.attestations?.url;
  if (!url) return false;
  const provenance = await request(url, { allowMissing: true });
  return provenance?.attestations?.some((entry) => entry.predicateType === "https://slsa.dev/provenance/v1") ?? false;
}

async function metadataReady(pkg, packageUrl, expected, request) {
  const metadata = await request(`${packageUrl}/${pkg.version}`, { allowMissing: true });
  if (!integrityMatches(metadata, expected, pkg.name)) return false;
  if (!(await hasPublishedProvenance(metadata, request))) return false;
  return isInstallable(pkg, packageUrl, expected, request);
}

async function isInstallable(pkg, packageUrl, expected, request) {
  for (const accept of INSTALL_DOCUMENTS) {
    const document = await request(packageUrl, {
      allowMissing: true,
      headers: { Accept: accept, "Cache-Control": "no-cache" }
    });
    if (!integrityMatches(document?.versions?.[pkg.version], expected, pkg.name, "install ")) return false;
    if (document["dist-tags"]?.latest !== pkg.version) return false;
  }
  return true;
}

export async function verifyPublishedPackage(
  pkg,
  bytes,
  { request = jsonRequest, attempts = ATTEMPTS, pause = waitForPropagation } = {}
) {
  const expected = `sha512-${digest(bytes, "sha512", "base64")}`;
  // Match npm's canonical scoped-package URL.
  const packageUrl = npmPackageUrl(pkg.name);
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      if (await metadataReady(pkg, packageUrl, expected, request)) return;
    } catch (error) {
      if (!temporaryRegistryFailure(error)) throw error;
    }
    if (attempt + 1 < attempts) await pause();
  }
  throw new Error(`Timed out waiting for npm metadata and provenance: ${pkg.name}@${pkg.version}`);
}

// The registry is cached, so an npm command can still miss a version that an earlier request already returned. Only
// that error, for a version of this release, is retried.
export async function runWhenPublished(run, manifests, { attempts = ATTEMPTS, pause = waitForPropagation } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return run();
    } catch (error) {
      if (attempt >= attempts || !isUnpropagatedVersion(error, manifests)) throw error;
    }
    console.log(`npm does not serve every released version yet (attempt ${attempt} of ${attempts})`);
    await pause();
  }
}

function isUnpropagatedVersion(error, manifests) {
  const output = String(error.stderr ?? "");
  return (
    /^npm (?:error|ERR!) code ETARGET\r?$/m.test(output) &&
    manifests.some((pkg) =>
      ["", "^"].some((range) => output.includes(`No matching version found for ${pkg.name}@${range}${pkg.version}.`))
    )
  );
}
