import { useEffect, useRef, type MutableRefObject } from "react";
import type { SkinProps } from "./AppSkins";
import { safeMedia, type Item } from "./schema";
import { useSkinState } from "./skinState";
import { useNowPlaying } from "./nowPlaying";
export function useTrack(
  p: SkinProps,
  items: Item[],
): [Item | null, (item: Item | null) => void] {
  const [id, setId] = useSkinState<string>(p, "track", "");
  return [
    items.find((i) => i.id === id) ?? null,
    (item) => {
      setId(item?.id ?? "");
      if (item) p.onRead(item.id);
    },
  ];
}

export type AudioControl = {
  play: () => void;
  pause: () => void;
  toggle: () => void;
};

// 把音频文件加载为 Blob URL：Blob 在内存里，浏览器可自由 seek（服务器不支持 Range）
const blobCache = new Map<string, Promise<string>>();
function loadBlobUrl(src: string): Promise<string> {
  let p = blobCache.get(src);
  if (!p) {
    p = fetch(src)
      .then((r) => {
        if (!r.ok) throw new Error(`load audio failed: ${r.status}`);
        return r.blob();
      })
      .then((blob) => URL.createObjectURL(blob));
    blobCache.set(src, p);
  }
  return p;
}

export function AudioPlayer({
  p,
  item,
  controlRef,
  autoPlayKey = 0,
  onPlayStateChange,
}: {
  p: SkinProps;
  item: Item;
  controlRef?: MutableRefObject<AudioControl | null>;
  autoPlayKey?: number;
  onPlayStateChange?: (playing: boolean) => void;
}) {
  const element = useRef<HTMLAudioElement>(null);
  const { setNow, patchNow, registerControl } = useNowPlaying();
  // 暴露播放控制给皮肤 + 注册到全局（供灵动岛菜单使用）
  useEffect(() => {
    const audio = element.current;
    if (!audio) return;
    const skinControl: AudioControl = {
      play: () => void audio.play().catch(() => {}),
      pause: () => audio.pause(),
      toggle: () => {
        if (audio.paused) void audio.play().catch(() => {});
        else audio.pause();
      },
    };
    if (controlRef) controlRef.current = skinControl;
    registerControl({
      play: skinControl.play,
      pause: skinControl.pause,
      toggle: skinControl.toggle,
      seek: (time) => {
        try {
          audio.currentTime = Math.max(0, Math.min(time, audio.duration || 0));
        } catch {
          /* 忽略尚未就绪的 seek */
        }
      },
    });
    return () => registerControl(null);
  }, [controlRef, registerControl]);
  // 切歌 / 點歌：加載 Blob → 每次都從頭播放
  // 退出 App 时组件保持挂载（后台常驻），item/autoPlayKey 不变，effect 不会重跑，
  // 因此音频进度自然保留、不中断；只有真正切歌才从头。
  useEffect(() => {
    const audio = element.current;
    if (!audio) return;
    let cancelled = false;
    const src = safeMedia(item.media);
    const playFromStart = () => {
      if (cancelled) return;
      if (autoPlayKey) {
        // 显式从头，避免同一 Blob URL 复用时停留在旧进度
        try {
          audio.currentTime = 0;
        } catch {
          /* 忽略尚未就緒的 seek */
        }
        patchNow({ currentTime: 0, duration: audio.duration || 0 });
        void audio.play().catch(() => {});
      }
    };
    loadBlobUrl(src)
      .then((url) => {
        if (cancelled) return;
        audio.src = url;
        if (audio.readyState >= 1) playFromStart();
        else audio.addEventListener("loadedmetadata", playFromStart, {
          once: true,
        });
      })
      .catch(() => {
        // 加載失敗時退回原始 src（至少能播放，只是不能 seek）
        if (cancelled) return;
        audio.src = src;
        playFromStart();
      });
    return () => {
      cancelled = true;
    };
  }, [item.id, item.media, autoPlayKey, patchNow]);
  const syncProgress = () => {
    const audio = element.current;
    if (!audio) return;
    patchNow({
      currentTime: audio.currentTime || 0,
      duration: audio.duration || 0,
    });
  };
  return (
    <audio
      ref={element}
      controls
      aria-label={`播放${item.title}`}
      onPlay={() => {
        // 真正开始播放时才点亮灵动岛，确保显示的就是当前这首
        setNow({
          title: item.title,
          sender: item.sender,
          appId: p.appId ?? "",
          playing: true,
          cover: safeMedia(item.meta?.cover ?? ""),
          currentTime: element.current?.currentTime ?? 0,
          duration: element.current?.duration ?? 0,
        });
        onPlayStateChange?.(true);
      }}
      onPause={() => {
        patchNow({ playing: false });
        onPlayStateChange?.(false);
      }}
      onEnded={() => {
        patchNow({ playing: false });
        onPlayStateChange?.(false);
      }}
      onTimeUpdate={syncProgress}
      onLoadedMetadata={syncProgress}
    />
  );
}
