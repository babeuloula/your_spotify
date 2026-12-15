import { debounce, useMediaQuery } from "@mui/material";
import {
  MouseEvent,
  RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { detailIntervalToQuery } from "../intervals";
import {
  selectClock,
  selectIntervalDetail,
  selectUser,
  selectViewAs,
} from "../redux/modules/user/selector";
import { UnboxPromise } from "../types";
import { useNavigate } from "./useNavigate";

export function useAPI<Fn extends (...ags: any[]) => Promise<{ data: D }>, D>(
  call: Fn,
  ...args: Parameters<Fn>
): null | UnboxPromise<ReturnType<Fn>>["data"] {
  // Allows for instant nullify of request in case of deps change
  const [value, setValue] = useState<
    UnboxPromise<ReturnType<Fn>>["data"] | null
  >(null);
  // Auto refresh: the data is fetched again, the current one stays displayed
  // until the new one arrives
  const clock = useSelector(selectClock);
  const fetchedAt = useRef(clock);
  useEffect(() => {
    let cancelled = false;
    async function fetch() {
      const result = await call(...args);
      if (!cancelled) {
        setValue(result.data);
      }
    }

    const isRefresh = fetchedAt.current !== clock;
    fetchedAt.current = clock;
    if (!isRefresh) {
      setValue(null);
    }
    fetch().catch(console.error);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...args, call, clock]);

  return value;
}

export function useConditionalAPI<
  Fn extends (...ags: any[]) => Promise<{ data: D }>,
  D,
>(
  condition: boolean,
  call: Fn,
  ...args: Parameters<Fn>
): [null | UnboxPromise<ReturnType<Fn>>["data"], boolean] {
  const [value, setValue] = useState<
    UnboxPromise<ReturnType<Fn>>["data"] | null
  >(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function fetch() {
      const result = await call(...args);
      setLoading(false);
      setValue(result.data);
    }

    if (condition) {
      setLoading(true);
      fetch().catch(console.error);
    } else {
      setValue(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...args, condition, call]);

  return [value, loading];
}

export function useShareLink() {
  const user = useSelector(selectUser);
  const interval = useSelector(selectIntervalDetail);

  if (!user) {
    return undefined;
  }
  const search = new URLSearchParams(window.location.search);
  Object.entries(detailIntervalToQuery(interval, "g")).forEach(
    ([key, value]) => {
      search.set(key, value);
    },
  );
  if (user.publicToken) {
    search.set("token", user.publicToken);
  }
  return `${window.location.origin}${
    window.location.pathname
  }?${search.toString()}`;
}

export function useNavigateAndSearch() {
  const navigate = useNavigate();
  const [query] = useSearchParams();

  return (url: string, params: Record<string, string | undefined>) => {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        query.set(key, value);
      }
    });
    navigate(`${url}?${query.toString()}`);
  };
}

export function useSheetState() {
  const [open, setOpen] = useState(false);

  const onClose = () => {
    setOpen(false);
  };

  const onOpen = () => {
    setOpen(true);
  };

  return [open, onOpen, onClose] as const;
}

// Also true when viewing another user's stats: hides the actions that would
// apply to the logged user (blacklist, playlists...)
export function useIsGuest() {
  const user = useSelector(selectUser);
  const viewAs = useSelector(selectViewAs);

  return !!user?.isGuest || !!viewAs;
}

export function useResizeDebounce(
  cb: (width: number) => void,
  ref?: RefObject<HTMLDivElement | null>,
) {
  useEffect(() => {
    const cbWithWidth = () => cb(ref?.current?.clientWidth ?? 0);
    const internCb = debounce(cbWithWidth, 1000);
    setTimeout(cbWithWidth, 100);
    window.addEventListener("resize", internCb);
    return () => {
      window.removeEventListener("resize", internCb);
    };
  }, [cb, ref]);
}

export function useMobile(): [boolean, boolean, boolean] {
  return [
    useMediaQuery("(max-width: 960px)"),
    useMediaQuery("(max-width: 1250px)"),
    useMediaQuery("(min-width: 1250px)"),
  ];
}

/**
 * Long press on touch screens. A tap still goes through (links, buttons):
 * only the click that follows a long press is swallowed.
 */
export function useLongPress(callback: () => void, ms = 400) {
  const currentTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const fired = useRef(false);

  function stop() {
    document.removeEventListener("scroll", stop, true);
    clearTimeout(currentTimeout.current);
    currentTimeout.current = undefined;
  }

  function start() {
    fired.current = false;
    document.addEventListener("scroll", stop, true);
    clearTimeout(currentTimeout.current);
    currentTimeout.current = setTimeout(() => {
      fired.current = true;
      currentTimeout.current = undefined;
      callback();
    }, ms);
  }

  function onClickCapture(event: MouseEvent) {
    if (fired.current) {
      fired.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  }

  return {
    onTouchStart: start,
    onTouchEnd: stop,
    onTouchMove: stop,
    onClickCapture,
  };
}

export function useBooleanState(): [boolean, () => void, () => void] {
  const [open, setOpen] = useState(false);

  const onOpen = () => setOpen(true);
  const onClose = () => setOpen(false);

  return [open, onOpen, onClose];
}
