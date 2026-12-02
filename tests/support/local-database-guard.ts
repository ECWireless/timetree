const DATABASE_URL_NAMES = ["DATABASE_URL", "DATABASE_URL_UNPOOLED"] as const;

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

type DatabaseEnv = Partial<Record<string, string | undefined>>;

// Input the WHATWG URL parser strips or normalizes differently from
// node-postgres: whitespace and control characters, plus malformed percent
// escapes, which make node-postgres re-encode the whole string before parsing.
// Either would let the two parsers disagree about the target host.
const AMBIGUOUS_CHARACTERS =
  /[\s\u0000-\u001f\u007f]|%[^a-f0-9]|%[a-f0-9][^a-f0-9]|%.?$/i;

function resolveHost(url: URL, env: DatabaseEnv) {
  // node-postgres lets a `host` query parameter override the URL authority
  // and falls back to PGHOST, then localhost, when no host is given.
  return url.searchParams.get("host") || url.hostname || env.PGHOST || "localhost";
}

function isUnambiguous(value: string, url: URL) {
  return (
    !AMBIGUOUS_CHARACTERS.test(value) && url.searchParams.getAll("host").length <= 1
  );
}

function isLocalHost(host: string) {
  return host.startsWith("/") || LOOPBACK_HOSTS.has(host.toLowerCase());
}

/**
 * Integration tests insert and delete records directly, so refuse to run
 * unless every configured database URL targets a loopback host or a local
 * Unix socket.
 */
export function assertLocalTestDatabases(env: DatabaseEnv) {
  for (const name of DATABASE_URL_NAMES) {
    const value = env[name];
    if (!value) {
      continue;
    }

    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error(`${name} is not a valid database URL.`);
    }

    if (!isUnambiguous(value, url) || !isLocalHost(resolveHost(url, env))) {
      throw new Error(
        `Integration tests only run against a local database, but ${name} targets a non-local host. Point it at a local database or leave it unset.`,
      );
    }
  }
}
