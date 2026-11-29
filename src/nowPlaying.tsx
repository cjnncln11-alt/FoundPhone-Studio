import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

// 当前正在播放的曲目信息（供灵动岛等系统 UI 读取）
export type NowPlaying = {
  title: string;
  sender: string;
  appId: string;
  playing: boolean;
  cover: string;
  // 供灵动岛菜单展示进度（秒）
  currentTime: number;
  duration: number;
};

// 播放控制：由 AudioPlayer 注册（持有 audio 元素）
export type PlaybackControl = {
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seek: (time: number) => void;
};

// 切歌导航：由音乐皮肤注册（持有播放列表）
export type NavControl = {
  next: () => void;
  prev: () => void;
};

type NowPlayingContextValue = {
  now: NowPlaying | null;
  setNow: (n: NowPlaying) => void;
  clearNow: () => void;
  patchNow: (p: Partial<NowPlaying>) => void;
  controlRef: RefObject<PlaybackControl | null>;
  registerControl: (c: PlaybackControl | null) => void;
  navRef: RefObject<NavControl | null>;
  registerNav: (n: NavControl | null) => void;
};

const NowPlayingContext = createContext<NowPlayingContextValue>({
  now: null,
  setNow: () => {},
  clearNow: () => {},
  patchNow: () => {},
  controlRef: { current: null },
  registerControl: () => {},
  navRef: { current: null },
  registerNav: () => {},
});

export const useNowPlaying = () => useContext(NowPlayingContext);

export function NowPlayingProvider({ children }: { children: ReactNode }) {
  const [now, setNowState] = useState<NowPlaying | null>(null);
  const controlRef = useRef<PlaybackControl | null>(null);
  const navRef = useRef<NavControl | null>(null);
  const setNow = useCallback((n: NowPlaying) => setNowState(n), []);
  const clearNow = useCallback(() => setNowState(null), []);
  const patchNow = useCallback((p: Partial<NowPlaying>) => {
    setNowState((prev) => (prev ? { ...prev, ...p } : prev));
  }, []);
  const registerControl = useCallback((c: PlaybackControl | null) => {
    controlRef.current = c;
  }, []);
  const registerNav = useCallback((n: NavControl | null) => {
    navRef.current = n;
  }, []);
  const value = useMemo(
    () => ({
      now,
      setNow,
      clearNow,
      patchNow,
      controlRef,
      registerControl,
      navRef,
      registerNav,
    }),
    [now, setNow, clearNow, patchNow, registerControl, registerNav],
  );
  return (
    <NowPlayingContext.Provider value={value}>
      {children}
    </NowPlayingContext.Provider>
  );
}
