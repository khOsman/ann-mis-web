import { useEffect, useState } from "react";

// Loads data from the server once (and again whenever `deps` change or
// `refresh()` is called), keeping the previous data on screen while it reloads.
// For the classroom pages, whose data comes from the server rather than from a
// live Firestore subscription.
export function useAsyncData(fetcher, deps = []) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, data: null, error: "" });

  useEffect(() => {
    let cancelled = false;

    fetcher()
      .then((data) => {
        if (!cancelled) setState({ loading: false, data, error: "" });
      })
      .catch((error) => {
        if (!cancelled) {
          setState({ loading: false, data: null, error: error.message || "Something went wrong." });
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  return { ...state, refresh: () => setVersion((value) => value + 1) };
}
