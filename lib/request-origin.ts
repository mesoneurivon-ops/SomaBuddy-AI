export function isAllowedOrigin(request: Pick<Request, "headers">): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  try {
    const parsedOrigin = new URL(origin);
    const isLocal =
      parsedOrigin.hostname === "localhost" ||
      parsedOrigin.hostname === "127.0.0.1" ||
      parsedOrigin.hostname === "[::1]";
    if (
      parsedOrigin.protocol !== "https:" &&
      !(isLocal && parsedOrigin.protocol === "http:")
    ) {
      return false;
    }

    const configuredOrigin = process.env.APP_ORIGIN?.trim();
    if (configuredOrigin) {
      try {
        if (parsedOrigin.origin === new URL(configuredOrigin).origin) {
          return true;
        }
      } catch {
        // Fall through to the request-host check if configuration is invalid.
      }
    }

    const host = request.headers.get("host");
    return Boolean(
      host && parsedOrigin.host.toLowerCase() === host.toLowerCase(),
    );
  } catch {
    return false;
  }
}
