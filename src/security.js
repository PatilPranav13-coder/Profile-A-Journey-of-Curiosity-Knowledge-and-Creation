const TRUSTED_GITHUB_OWNER = "PatilPranav13-coder";
const TRUSTED_REPOSITORIES = new Set([
  "Medha",
  "satellite-conjunction-ai-lab",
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

    const segments = url.pathname.split("/").filter(Boolean);
    if (
      segments.length !== 2 ||
      segments[0] !== TRUSTED_GITHUB_OWNER ||
      !TRUSTED_REPOSITORIES.has(segments[1])
    ) return null;

    return "https://github.com/" + TRUSTED_GITHUB_OWNER + "/" + segments[1];
  } catch {
    return null;
  }
}
