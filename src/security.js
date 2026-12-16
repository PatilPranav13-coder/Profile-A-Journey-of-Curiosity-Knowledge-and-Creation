const TRUSTED_GITHUB_OWNER = "PatilPranav13-coder";
const TRUSTED_REPOSITORIES = new Set([
  "Medha",
  "App-For-Iphone-Duo",
  "Explore-Bharat---Web-Technologies",
  "Beyond-Speech-Genration---A-Research-Paper-by-Pranav-Patil",
  "Pune-hackathon-",
  "Savarkars-website",
  "Sindu-Saraswati-Vally-civiliation",
  "Nova-bank"
]);

/**
 * Accept only exact HTTPS GitHub repository URLs owned by this profile.
 * Query strings, fragments, credentials, ports, alternate hosts and extra path
 * segments are rejected. Returns a canonical URL or null.
 */
export function getTrustedProjectUrl(input) {
  if (typeof input !== "string" || input.length > 300) return null;

  try {
    const url = new URL(input);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "github.com" ||
      url.port !== "" ||
      url.username !== "" ||
      url.password !== "" ||
      url.search !== "" ||
      url.hash !== ""
    ) return null;

    const segments = url.pathname.split("/");
    if (
      segments.length !== 3 ||
      segments[0] !== "" ||
      segments[1] !== TRUSTED_GITHUB_OWNER ||
      !TRUSTED_REPOSITORIES.has(segments[2]) ||
      url.pathname !== "/" + TRUSTED_GITHUB_OWNER + "/" + segments[2]
    ) return null;

    return "https://github.com/" + TRUSTED_GITHUB_OWNER + "/" + segments[2];
  } catch {
    return null;
  }
}


const TRUSTED_PROJECT_PAGES = new Set([
  "Beyond-Speech-Genration---A-Research-Paper-by-Pranav-Patil",
  "Explore-Bharat---Web-Technologies",
  "Pune-hackathon-"
]);

/** Accept only exact HTTPS GitHub Pages roots for projects published by this profile. */
export function getTrustedProjectPageUrl(input) {
  if (typeof input !== "string" || input.length > 300) return null;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.hostname !== "patilpranav13-coder.github.io" ||
        url.port !== "" || url.username !== "" || url.password !== "" ||
        url.search !== "" || url.hash !== "") return null;
    const path = url.pathname.endsWith("/") ? url.pathname.slice(0,-1) : url.pathname;
    const segments = path.split("/");
    if (segments.length !== 2 || segments[0] !== "" || !TRUSTED_PROJECT_PAGES.has(segments[1])) return null;
    return "https://patilpranav13-coder.github.io/" + segments[1] + "/";
  } catch {
    return null;
  }
}
