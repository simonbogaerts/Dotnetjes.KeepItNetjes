// Owner: C — rate limiter for effects and sounds that can fire many times per frame
// (e.g. HR hitting 10 enemies at once). Pure: the caller passes the current time.
export function createThrottle(ms) {
  let nextAllowed = -Infinity;
  return (now) => {
    if (now < nextAllowed) return false;
    nextAllowed = now + ms;
    return true;
  };
}
