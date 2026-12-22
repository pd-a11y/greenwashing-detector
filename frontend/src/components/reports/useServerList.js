// The last ten reports on the server, unless it is one for everybody. The page
// works without them.
import { useCallback, useEffect, useState } from "react";
import { getHistory } from "../../api/client.js";
import { LIVE_CHECKS, PUBLIC_SERVER } from "../../config.js";

const HAS_LIST = LIVE_CHECKS && !PUBLIC_SERVER;

/** { results, loading, failed, again }. While it asks again, `failed` still says how the last try ended. */
export function useServerList() {
  const [attempt, setAttempt] = useState(1);
  const [answer, setAnswer] = useState({ attempt: 0, results: [], failed: false });
  const again = useCallback(() => setAttempt(count => count + 1), []);

  useEffect(() => {
    if (!HAS_LIST) return undefined;
    const stop = new AbortController();
    getHistory(stop.signal).then(
      results => setAnswer({ attempt, results, failed: false }),
      error => {
        if (error.name !== "AbortError") setAnswer({ attempt, results: [], failed: true });
      },
    );
    return () => stop.abort();
  }, [attempt]);

  return {
    results: answer.results,
    loading: HAS_LIST && answer.attempt !== attempt,
    failed: answer.failed,
    again,
  };
}
