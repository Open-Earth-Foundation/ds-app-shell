/**
 * A fetch that sends requests for the identity service's public origin to
 * where this process can reach it. In Docker the browser knows the service as
 * http://localhost:4000 and this container as http://identity:3000; tokens
 * still carry the public issuer, so only the network address changes.
 */
export function identityFetch(
  issuer: string,
  internalUrl?: string,
): typeof fetch {
  if (!internalUrl) return fetch;
  const publicOrigin = new URL(issuer).origin;
  const internalOrigin = new URL(internalUrl).origin;
  return (input, init) => {
    const url = new URL(
      input instanceof Request ? input.url : input.toString(),
    );
    if (url.origin === publicOrigin) {
      return fetch(`${internalOrigin}${url.pathname}${url.search}`, init);
    }
    return fetch(input, init);
  };
}

/** The identity service's endpoints. Its routes end in a slash (trailingSlash). */
export function identityEndpoints(issuer: string) {
  const base = issuer.replace(/\/+$/, '');
  return {
    jwks: `${base}/.well-known/jwks.json/`,
    userinfo: `${base}/oauth/userinfo/`,
  };
}
