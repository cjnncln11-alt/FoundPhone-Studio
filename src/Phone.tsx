import { StatusGlyph } from "./ios/StatusGlyph";
import { SocialDetail, socialDetailApps } from "./skins/SocialDetails";
import { DeliveryOrderDetail } from "./skins/DeliveryOrderDetail";
import { WeiboNotifLayer, pushWeiboNotif } from "./skins/weiboNotify";
import {
  isStormRunning,
  setStormInWeibo,
  weiboCooldownRemaining,
} from "./skins/weiboStorm";
import { fanNormalTexts, fanNotifNames, clipText } from "./skins/weiboData";
import { NativeCalculator } from "./ios/Calculator";
import { HomeLauncher } from "./launcher/HomeLauncher";
import { useDeviceLayout } from "./launcher/layout";
import "./launcher/launcher.css";
import { NativeDetail, nativeDetailApps } from "./ios/Details";
import "./ios/details.css";
import {
  SystemNotifications,
  notificationContent,
} from "./SystemNotifications";
import {
  readLauncherOrigin,
  AppWindow,
  screenOrigin,
} from "./vendor/ios-web/Launcher";
import {
  DeviceLock,
  ControlCenter,
  DeviceKeyboard,
  KeyboardContext,
  NativeSettings,
} from "./DeviceSystem";
import { AppArtwork, hasNativeArtwork } from "./AppArtwork";
import { getFields } from "./fields";
import { PayProvider } from "./pay";
import { NowPlayingProvider } from "./nowPlaying";
import { ChatBridgeContext } from "./chatBridge";
import { DynamicIsland } from "./DynamicIsland";
import { catalogSkins } from "./skins/catalog";
import "./skins/skins.css";
import "./ios18.css";
import "./device-system.css";
import "./ios/tokens.css";
import "./ios/reference.css";
import "./ios/status-bar.css";
import { WeChatSkin, WhatsAppSkin } from "./AppSkins";
import { RichText } from "./RichText";
import {
  useEffect,
  useState,
  useRef,
  useContext,
  Suspense,
  type CSSProperties,
} from "react";
import { AnimatePresence } from "motion/react";
import {
  ChevronLeft,
  Plus,
  Search,
  LockKeyhole,
  Heart,
  MessageCircle,
  MoreHorizontal,
  ArrowUp,
  Folder,
  Phone as PhoneIcon,
  PhoneOff,
  PictureInPicture2,
  Mic,
  VolumeX,
} from "lucide-react";
import { getApp, type AppPlugin } from "./registry";
import {
  initialRuntime,
  makeItem,
  safeMedia,
  type Work,
  type Item,
  type Runtime,
  type UiValue,
} from "./schema";
import { dispatch, choose, visible, advance } from "./engine";
import { db } from "./persistence";
export function AppIcon({
  id,
  name,
  small = false,
  custom = "",
  date,
  time,
}: {
  id: string;
  name?: string;
  small?: boolean;
  custom?: string;
  date?: string;
  time?: string;
}) {
  const a = getApp(id);
  const Icon = a.icon;
  return (
    <span className={`app-icon-wrap ${small ? "small" : ""}`}>
      <span className="app-icon" style={{ background: a.color }}>
        {custom ? (
          safeMedia(custom) ? (
            <img src={safeMedia(custom)} alt="自定義圖標" />
          ) : (
            <span>{custom.slice(0, 2)}</span>
          )
        ) : hasNativeArtwork(id) ? (
          <AppArtwork id={id} date={date} time={time} />
        ) : (
          <Icon size={small ? 21 : 28} strokeWidth={1.65} />
        )}
      </span>
      {name && <span className="app-name">{name}</span>}
    </span>
  );
}
type PhoneProps = Omit<Parameters<typeof PhoneRuntime>[0], "deviceLayout">;
export function Phone(props: PhoneProps) {
  const deviceLayout = useDeviceLayout(props.work, props.creator);
  return (
    <PhoneRuntime
      {...props}
      work={deviceLayout.work}
      deviceLayout={deviceLayout}
    />
  );
}
// 这些应用退出后保留后台挂载，保证其中的音频/音频元素不被销毁
const BACKGROUND_MUSIC_APPS = new Set(["music", "spotify", "netease"]);

function PhoneRuntime({
  deviceLayout,
  work,
  creator = false,
  onEdit,
  onAdd,
  onSettings,
  onOpen,
  runtime: external,
  onRuntime,
}: {
  deviceLayout: ReturnType<typeof useDeviceLayout>;
  work: Work;
  creator?: boolean;
  onEdit?: (app: string, item: Item) => void;
  onAdd?: (app: string) => void;
  onSettings?: () => void;
  onOpen?: (app: string) => void;
  runtime?: Runtime;
  onRuntime?: (s: Runtime) => void;
}) {
  const [app, setApp] = useState("");
  // 音乐类应用退出后保留挂载（隐藏）在后台，避免 audio 元素被卸载导致音乐中断
  const [musicApp, setMusicApp] = useState("");
  const [homeRequest, setHomeRequest] = useState(0);
  const [locked, setLocked] = useState(!creator);
  const [pinOpen, setPinOpen] = useState(false);
  const [quickCamera, setQuickCamera] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  // 当前微信会话 & 语音通话（玩家发送对话触发）
  const [activeThread, setActiveThread] = useState("");
  // 语音通话两阶段：incoming（来电界面）→ active（接通后通话界面）
  const [voiceCall, setVoiceCall] = useState<"" | "incoming" | "active">("");
  // 语音来电仅首次触发一次：触发过后再次给王大爺发消息不再来电
  const wangCallTriggered = useRef(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  // 微信聊天輸入欄草稿（與系統鍵盤共享）
  const [chatDraft, setChatDraft] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const appSnapshots = useRef(new Map<string, HTMLElement>());
  const [banner, setBanner] = useState("");
  const noticesSeen = useRef(0);
  const [contextApp, setContextApp] = useState("");
  const [deviceScale, setDeviceScale] = useState(0.84);
  const shell = useRef<HTMLDivElement>(null);
  const gesture = useRef({ x: 0, y: 0, time: 0, zone: "" });
  const [launchOrigin, setLaunchOrigin] = useState(screenOrigin);

  const beginUnlock = () => {
    setPinError("");
    setQuickCamera(false);
    if (work.phone.passcode) setPinOpen(true);
    else unlock();
  };
  const pressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const gestureConsumed = useRef(false);
  const [pinError, setPinError] = useState("");
  const [folder, setFolder] = useState("");
  const [panel, setPanel] = useState("");
  const [own, setOwn] = useState(() => initialRuntime(work));
  const [ready, setReady] = useState(creator || !!external);
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    const el = shell.current;
    if (!el) return;
    const fit = () => {
      const vPad = creator ? 170 : external ? 150 : 40;
      // 游戏也保持正常竖屏手机尺寸：横屏的是屏幕内的画面内容，不是手机外壳。
      setDeviceScale(
        Math.max(
          0.4,
          Math.min(
            1,
            (el.parentElement!.clientWidth - 24) / 407,
            (window.innerHeight - vPad) / 866,
          ),
        ),
      );
    };
    const observer = new ResizeObserver(fit);
    observer.observe(el.parentElement!);
    window.addEventListener("resize", fit);
    fit();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [creator, ready, app]);
  const s = external ?? own;
  const runtimeRef = useRef(s);
  runtimeRef.current = s;
  const update = (next: Runtime) => {
    runtimeRef.current = next;
    setOwn(next);
    onRuntime?.(next);
  };
  // 玩家在聊天中发送对话：追加消息到 runtime；回复王大爺会话触发语音来电
  const sendChat = (text: string) => {
    if (creator || !text.trim()) return;
    setChatDraft("");
    const cur = runtimeRef.current;
    const thread = activeThread;
    const time = `${cur.date || work.phone.date} ${cur.time || work.phone.time}`;
    const msg = makeItem({
      id: `sent-${Date.now()}`,
      title: thread,
      sender: work.phone.owner,
      body: text.trim(),
      kind: "text",
      time,
      outgoing: true,
      meta: { conversationId: `chat-wechat-${thread === "王大爺" ? "wangdaye" : thread === "麟哥" ? "linge" : thread === "Andy哥" ? "andy" : "mom"}` },
    });
    update({
      ...cur,
      messages: {
        ...cur.messages,
        wechat: [...(cur.messages.wechat ?? []), msg],
      },
    });
    if (thread === "王大爺" && !wangCallTriggered.current) {
      wangCallTriggered.current = true;
      setCallSeconds(0);
      setVoiceCall("incoming");
    }
  };
  // 绿色接听按钮：进入通话中界面，顶部计时，播放语音音频
  const answerVoiceCall = () => {
    setCallSeconds(0);
    setVoiceCall("active");
    const audio = voiceAudioRef.current;
    if (audio) {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    }
  };
  // 拒绝来电：关闭界面，并在聊天记录追加一条「已拒絕」通话记录
  const rejectVoiceCall = () => {
    setVoiceCall("");
    setCallSeconds(0);
    const cur = runtimeRef.current;
    const time = `${cur.date || work.phone.date} ${cur.time || work.phone.time}`;
    const rec = makeItem({
      id: `vcall-reject-${Date.now()}`,
      title: "王大爺",
      sender: work.phone.owner,
      body: "已拒絕",
      kind: "call",
      time,
      outgoing: true,
      meta: {
        conversationId: "chat-wechat-wangdaye",
        rejected: "1",
      },
    });
    update({
      ...cur,
      messages: {
        ...cur.messages,
        wechat: [...(cur.messages.wechat ?? []), rec],
      },
    });
  };
  // 挂断通话：停止音频，追加一条真实时长的通话记录
  const endVoiceCall = () => {
    setVoiceCall("");
    const audio = voiceAudioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    const cur = runtimeRef.current;
    const time = `${cur.date || work.phone.date} ${cur.time || work.phone.time}`;
    const sec = Math.max(2, callSeconds);
    const mm = String(Math.floor(sec / 60)).padStart(2, "0");
    const ss = String(sec % 60).padStart(2, "0");
    const rec = makeItem({
      id: `vcall-${Date.now()}`,
      title: "王大爺",
      sender: work.phone.owner,
      body: `${mm}:${ss}`,
      kind: "call",
      time,
      outgoing: true,
      meta: { conversationId: "chat-wechat-wangdaye" },
    });
    update({
      ...cur,
      messages: {
        ...cur.messages,
        wechat: [...(cur.messages.wechat ?? []), rec],
      },
    });
  };
  // 点击历史通话时长：重新进入掛斷前的通話中界面，從該時長繼續計時並播放語音
  const replayVoiceCall = (duration: string) => {
    const m = /^(\d+):(\d+)$/.exec(duration.trim());
    const sec = m ? Number(m[1]) * 60 + Number(m[2]) : 0;
    setCallSeconds(sec);
    setVoiceCall("active");
    const audio = voiceAudioRef.current;
    if (audio) {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    }
  };
  // 通话中界面：顶部计时每秒递增
  useEffect(() => {
    if (voiceCall !== "active") return;
    const timer = window.setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [voiceCall]);
  useEffect(() => {
    let active = true;
    if (creator || external) return;
    void db.saves
      .get(work.id)
      .then((saved) => {
        if (!active) return;
        if (saved && saved.state.revision === work.updatedAt)
          setOwn(saved.state);
        else {
          setOwn(dispatch(work, initialRuntime(work), "start"));
          if (saved) setLoadError("作品已更新，已開始新的進度。");
        }
        setReady(true);
      })
      .catch(() => {
        setOwn(dispatch(work, initialRuntime(work), "start"));
        setLoadError("無法讀取本地存檔。本次仍可遊玩。");
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, [work.id, work.updatedAt, creator, external]);
  useEffect(() => {
    if (!creator && !external && ready)
      void db.saves
        .put({ id: work.id, state: own })
        .catch(() => setLoadError("存檔失敗，請檢查瀏覽器存儲權限。"));
  }, [own, creator, work.id, external, ready]);
  useEffect(() => {
    if (creator || !ready) return;
    const interval = setInterval(() => {
      const previous = runtimeRef.current;
      const next = advance(work, previous, 1000);
      runtimeRef.current = next;
      const changed =
        next.time !== previous.time ||
        next.trace.join() !== previous.trace.join() ||
        (next.scheduled?.length ?? 0) !== (previous.scheduled?.length ?? 0) ||
        (next.scheduled?.length ?? 0) > 0 ||
        Math.floor((next.elapsedMs ?? 0) / 5000) !==
          Math.floor((previous.elapsedMs ?? 0) / 5000);
      if (changed) update(next);
    }, 1000);
    return () => clearInterval(interval);
  }, [creator, ready, work.id, work.updatedAt]);
  const event = (event: string, target: string) => {
    if (!creator) update(dispatch(work, runtimeRef.current, event, target));
  };
  const captureApp = () => {
    if (!app) return;
    const current = shell.current?.querySelector<HTMLElement>(
      ".app-screen:not(.is-background)",
    );
    if (!current) return;
    const snapshot = current.cloneNode(true) as HTMLElement;
    snapshot.style.transform = "none";
    snapshot.style.opacity = "1";
    snapshot.style.filter = "none";
    snapshot.style.borderRadius = "0";
    snapshot.querySelectorAll("audio").forEach((el) => el.remove());
    snapshot.querySelectorAll("video").forEach((el) => {
      el.removeAttribute("autoplay");
      el.removeAttribute("src");
    });
    snapshot.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    appSnapshots.current.set(app, snapshot);
    for (const id of appSnapshots.current.keys())
      if (!recent.includes(id) && id !== app) appSnapshots.current.delete(id);
  };
  const open = (id: string) => {
    if (!work.apps.some((a) => a.id === id && a.installed)) return;
    // 首次打开音乐类应用时将其登记为后台常驻实例，退出后音频仍在
    if (BACKGROUND_MUSIC_APPS.has(id)) setMusicApp(id);
    setApp(id);
    setKeyboard(false);
    setRecent((v) => [id, ...v.filter((a) => a !== id)].slice(0, 8));
    setFolder("");
    setPanel("");
    onOpen?.(id);
    event("openApp", id);
  };
  const installedApps = work.apps.filter((a) => a.installed);
  const apps = installedApps.filter((a) => a.visible);
  const unlock = (pin = "") => {
    if (!work.phone.passcode || pin === work.phone.passcode) {
      setLocked(false);
      setPinOpen(false);
      event("password", pin);
    } else {
      setPinError("密碼不正確");
      setPinOpen(true);
    }
  };
  useEffect(() => {
    if (app && !work.apps.some((a) => a.id === app && a.installed)) setApp("");
    if (musicApp && !work.apps.some((a) => a.id === musicApp && a.installed))
      setMusicApp("");
  }, [app, musicApp, work.apps]);
  const displayTime = creator ? work.phone.time : s.time || work.phone.time;
  useEffect(() => {
    const count = s.notifications.length;
    if (!locked && work.phone.notifications && count > noticesSeen.current) {
      setBanner(s.notifications.at(-1) || "");
      const timer = setTimeout(() => setBanner(""), 4500);
      noticesSeen.current = count;
      return () => clearTimeout(timer);
    }
    noticesSeen.current = count;
  }, [s.notifications.length, locked, work.phone.notifications]);
  const weiboNotifDeck = useRef<
    { name: string; text: string; photos: string[] }[]
  >([]);
  const appRef = useRef(app);
  useEffect(() => {
    appRef.current = app;
    setStormInWeibo(app === "weibo");
    // 退出微博不清屏也不打斷風暴：彈窗照常刷新，用戶上滑後才會靜默
  }, [app]);
  useEffect(() => {
    if (creator || locked) return;
    const posts = work.data.weibo ?? [];
    if (!posts.length) return;
    const allPhotos = posts
      .flatMap((p) => p.mediaList ?? [])
      .filter(Boolean)
      .slice(0, 24);
    // 記錄上一個牌堆最先彈出的暱稱，保證跨牌堆也不相鄰同名
    let lastName = "";
    const buildDeck = () => {
      const deck: { name: string; text: string; photos: string[] }[] = [];
      // 暱稱輪換取用，避免連續兩條同名粉絲
      let nameQueue: string[] = [];
      const nextName = () => {
        if (!nameQueue.length) {
          nameQueue = [...fanNotifNames];
          for (let i = nameQueue.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [nameQueue[i], nameQueue[j]] = [nameQueue[j], nameQueue[i]];
          }
        }
        return nameQueue.pop() ?? fanNotifNames[0];
      };
      posts.forEach((post) => {
        const photos = (post.mediaList ?? []).length
          ? post.mediaList
          : allPhotos;
        deck.push({
          name: nextName(),
          text: "贊了你的微博：" + clipText(post.body, 16),
          photos,
        });
        fanNormalTexts.forEach((text) =>
          deck.push({
            name: nextName(),
            text: "評論了你的微博：" + text,
            photos,
          }),
        );
      });
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      // 洗牌後把相鄰同名換開（彈窗從牌堆尾部依次取出，末尾兩條最先彈出）
      for (let round = 0; round < 2; round++) {
        for (let i = 1; i < deck.length; i++) {
          if (deck[i].name !== deck[i - 1].name) continue;
          const k = deck.findIndex(
            (d, idx) => idx !== i && idx !== i - 1 && d.name !== deck[i].name,
          );
          if (k >= 0) [deck[i], deck[k]] = [deck[k], deck[i]];
        }
        // 與上一個牌堆的銜接：末尾（最先彈出）不與 lastName 重複
        const last = deck.length - 1;
        if (deck.length > 1 && deck[last].name === lastName) {
          const k = deck.findIndex(
            (d, idx) => idx !== last && d.name !== lastName,
          );
          if (k >= 0) [deck[last], deck[k]] = [deck[k], deck[last]];
        }
      }
      lastName = deck[deck.length - 1]?.name ?? "";
      return deck;
    };
    let timer = 0;
    // 微博內節奏稍快；離開微博後放慢到 20~30 秒一條，只在關鍵節點提醒
    const baseDelay = () =>
      appRef.current === "weibo"
        ? 12000 + Math.random() * 18000
        : 20000 + Math.random() * 10000;
    const schedule = (delay: number) => {
      timer = window.setTimeout(
        () => {
          if (appRef.current === "weibo") {
            schedule(baseDelay());
            return;
          }
          // 退出微博後的 40 秒靜默期：等冷卻結束再推
          const cool = weiboCooldownRemaining();
          if (cool > 0) {
            schedule(cool + 400);
            return;
          }
          // 漲贊風暴進行中時，由風暴自己推送評論/點讚消息，避免互相頂掉
          if (!isStormRunning()) {
            if (!weiboNotifDeck.current.length)
              weiboNotifDeck.current = buildDeck();
            const next = weiboNotifDeck.current.pop();
            if (next) pushWeiboNotif(next);
          }
          schedule(baseDelay());
        },
        delay,
      );
    };
    schedule(baseDelay());
    return () => window.clearTimeout(timer);
  }, [creator, locked, work]);
  const dismissNotice = (index: number) =>
    update({
      ...runtimeRef.current,
      notifications: runtimeRef.current.notifications.filter(
        (_, i) => i !== index,
      ),
    });
  // 统一的 AppWindow 渲染：后台音乐实例与前台实例共用同一套逻辑
  const renderAppWindow = (id: string, background = false) => {
    const pl = getApp(id);
    const appName = work.apps.find((a) => a.id === id)?.name ?? pl.name;
    return (
      <AppWindow
        key={id + (background ? "-bg" : "")}
        className={`app-screen engine-${pl.engine} skin-${id}${background ? " is-background" : ""}`}
        creator={creator}
        origin={launchOrigin}
      >
        <AppContent
          app={pl}
          name={appName}
          items={[...(work.data[id] ?? []), ...(s.messages[id] ?? [])]}
          creator={creator}
          state={s}
          onRead={(itemId) => event("read", itemId)}
          onEdit={(item) => onEdit?.(id, item)}
          onAdd={() => onAdd?.(id)}
          onBack={() => setApp("")}
          onSettings={onSettings}
          onUi={(key, value) => {
            const current = runtimeRef.current;
            update(
              dispatch(
                work,
                {
                  ...current,
                  ui: {
                    ...current.ui,
                    [id]: { ...current.ui?.[id], [key]: value },
                  },
                },
                "variable",
                `ui:${id}:${key}`,
              ),
            );
          }}
          work={work}
        />
      </AppWindow>
    );
  };
  if (!ready) return <div className="phone-loading">正在恢復進度…</div>;
  return (
    <NowPlayingProvider>
    <PayProvider
      passcode="001003"
      onOpenAlipay={() => open("alipay")}
      now={() => displayTime}
    >
    <div
      ref={shell}
      style={{ "--phone-scale": deviceScale } as CSSProperties}
      className={`phone-shell ios18 ${work.phone.theme === "dark" ? "dark-phone" : ""}`}
    >
      <ChatBridgeContext.Provider
        value={{
          thread: activeThread,
          setThread: setActiveThread,
          send: sendChat,
          draft: chatDraft,
          setDraft: setChatDraft,
          openKeyboard: () => setKeyboard(true),
          closeKeyboard: () => setKeyboard(false),
          replayCall: replayVoiceCall,
        }}
      >
      <KeyboardContext.Provider value={setKeyboard}>
        <div
          className={`phone-screen wallpaper-${work.phone.wallpaper.startsWith("data:image/") ? "image" : work.phone.wallpaper} ${locked ? "is-locked" : ""} ${app ? "in-app" : ""} ${keyboard ? "keyboard-open" : ""}`}
          style={
            work.phone.wallpaper.startsWith("data:image/")
              ? ({
                  backgroundImage: `url(${work.phone.wallpaper})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                } as CSSProperties)
              : undefined
          }
          data-app={app}
          onDragStart={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            gestureConsumed.current = false;
            const button = (e.target as HTMLElement).closest<HTMLElement>(
              "[data-app-id]",
            );
            if (button) {
              pressTimer.current = setTimeout(() => {
                gestureConsumed.current = true;
                setContextApp(button.dataset.appId || "");
              }, 550);
            }
            const box = e.currentTarget.getBoundingClientRect(),
              x = (e.clientX - box.left) / deviceScale,
              y = (e.clientY - box.top) / deviceScale;
            gesture.current = {
              x,
              y,
              time: Date.now(),
              zone: y < 58 ? "top" : y > 818 ? "bottom" : locked ? "lock" : "",
            };
          }}
          onPointerMove={(e) => {
            if (Math.abs(e.movementX) > 5 || Math.abs(e.movementY) > 5)
              clearTimeout(pressTimer.current);
          }}
          onPointerCancel={() => clearTimeout(pressTimer.current)}
          onPointerUp={(e) => {
            clearTimeout(pressTimer.current);
            const box = e.currentTarget.getBoundingClientRect(),
              y = (e.clientY - box.top) / deviceScale,
              g = gesture.current;
            const dy = y - g.y;
            if (g.zone === "top" && dy > 65)
              setPanel(g.x > 230 ? "control" : "notification");
            else if ((g.zone === "bottom" || g.zone === "lock") && dy < -55) {
              gestureConsumed.current = true;
              if (!locked) captureApp();
              setKeyboard(false);
              if (panel) {
                setPanel("");
              } else if (locked) {
                beginUnlock();
              } else if (g.zone === "bottom" && Date.now() - g.time > 450) {
                captureApp();
                setPanel("switcher");
              } else {
                setApp("");
                setPanel("");
                setFolder("");
              }
            }
          }}
          onClickCapture={(e) => {
            const target = (e.target as HTMLElement).closest(
              ".home-app-grid button,.dock button",
            );
            if (target) {
              setLaunchOrigin(
                readLauncherOrigin(target as HTMLElement, e.currentTarget),
              );
            }
          }}
        >
          <div className="wallpaper-orb orb-one" />
          <div className="wallpaper-orb orb-two" />
          <div className="status-bar">
            <button
              onClick={() =>
                setPanel(panel === "notification" ? "" : "notification")
              }
              className="status-time"
              aria-label="通知中心"
            >
              {displayTime}
              <StatusGlyph kind="silent" />
            </button>
            <button
              className="signals"
              onClick={() => setPanel(panel === "control" ? "" : "control")}
              aria-label="控制中心"
            >
              <StatusGlyph kind="cellular" />
              <StatusGlyph kind="wifi" />
              <span
                className={`ios-battery${work.phone.battery <= 20 ? " low-battery" : ""}`}
              >
                <span style={{ width: `${work.phone.battery}%` }} />
                <b>{work.phone.battery}</b>
              </span>
            </button>
          </div>
          <DynamicIsland onOpen={open} />
          {/* 音乐应用后台常驻：退出后隐藏但保持挂载，audio 不中断 */}
          {musicApp && (
            <div
              className={`music-bg-layer${app === musicApp && !locked ? "" : " is-hidden"}`}
              aria-hidden={app !== musicApp || locked}
            >
              {renderAppWindow(musicApp, true)}
            </div>
          )}
          <AnimatePresence mode="wait">
            {locked && !(quickCamera && app === "camera") ? (
              <DeviceLock
                work={
                  s.date
                    ? { ...work, phone: { ...work.phone, date: s.date } }
                    : work
                }
                time={displayTime}
                notices={s.notifications}
                onDismiss={dismissNotice}
                pinOpen={pinOpen}
                setPinOpen={setPinOpen}
                error={pinError}
                onUnlock={unlock}
                onLight={() => setPanel("light")}
                onCamera={() => {
                  setQuickCamera(true);
                  open("camera");
                }}
              />
            ) : app && app !== "appstore" && app !== musicApp ? (
              renderAppWindow(app)
            ) : (
              <HomeLauncher
                key={
                  "home-" + homeRequest + (app === "appstore" ? "store" : "")
                }
                storeOpen={app === "appstore"}
                closeStore={() => setApp("")}
                work={work}
                layout={deviceLayout.layout}
                change={deviceLayout.change}
                importLayout={deviceLayout.importLayout}
                error={deviceLayout.error}
                open={open}
                onFolder={setFolder}
                search={() => setPanel("search")}
                time={displayTime}
                icon={(a, small) => (
                  <AppIcon
                    key={a.id}
                    id={a.id}
                    name={small ? undefined : a.name}
                    small={small}
                    custom={a.icon}
                    date={s.date || work.phone.date}
                    time={s.time}
                  />
                )}
                clearApp={(id) =>
                  update({
                    ...runtimeRef.current,
                    messages: Object.fromEntries(
                      Object.entries(runtimeRef.current.messages).filter(
                        ([app]) => app !== id,
                      ),
                    ),
                  })
                }
              />
            )}
          </AnimatePresence>
          {folder && (
            <div className="folder-overlay" onClick={() => setFolder("")}>
              <h2>{folder}</h2>
              <div className="folder-apps" onClick={(e) => e.stopPropagation()}>
                {apps
                  .filter((a) => a.folder === folder)
                  .map((a) => (
                    <button key={a.id} onClick={() => open(a.id)}>
                      <AppIcon id={a.id} name={a.name} custom={a.icon} />
                    </button>
                  ))}
              </div>
              <button className="glass-btn" onClick={() => setFolder("")}>
                關閉文件夾
              </button>
            </div>
          )}
          {panel === "control" && (
            <ControlCenter
              battery={work.phone.battery}
              network={work.phone.network}
              close={() => setPanel("")}
            />
          )}
          {panel && panel !== "control" && panel !== "switcher" && (
            <div
              className={`system-panel ${panel === "light" ? "flash-on" : ""}`}
            >
              <button className="panel-close" onClick={() => setPanel("")}>
                關閉 <ChevronLeft size={14} />
              </button>
              {panel === "notification" ? (
                <>
                  <h2>通知中心</h2>
                  {work.phone.notifications && s.notifications.length ? (
                    <SystemNotifications
                      notices={s.notifications}
                      apps={work.apps}
                      onOpen={() => {
                        setPanel("");
                        if (locked) beginUnlock();
                        else if (installedApps.some((a) => a.id === "messages"))
                          open("messages");
                      }}
                      onDismiss={dismissNotice}
                    />
                  ) : (
                    <p>沒有新通知</p>
                  )}
                </>
              ) : panel === "search" ? (
                <>
                  <h2>搜索 App</h2>
                  <AppSearch apps={installedApps} open={open} />
                </>
              ) : (
                <h2>手電筒已打開</h2>
              )}
            </div>
          )}
          {!creator && s.choices.length > 0 && !locked && (
            <div className="story-overlay">
              <span className="eyebrow">故事來到一個岔路口</span>
              <h3>你會如何選擇？</h3>
              {s.choices.map((c) => (
                <button
                  key={c.target}
                  onClick={() => update(choose(work, s, c.target))}
                >
                  {c.label}
                  <ArrowUp size={15} />
                </button>
              ))}
            </div>
          )}
          {!creator && s.endings.length > 0 && !locked && (
            <div className="story-overlay ending">
              <span className="eyebrow">ENDING · {s.endings.length}</span>
              <h2>故事在這裡停泊。</h2>
              <p>{s.endings[s.endings.length - 1]}</p>
              <button
                onClick={() => {
                  update(dispatch(work, initialRuntime(work), "start"));
                  setApp("");
                  setLocked(true);
                }}
              >
                重新開始
              </button>
            </div>
          )}
          {!creator && s.incomingCall && (
            <div className="incoming-call-screen">
              <small>
                {s.incomingCall.status === "ringing" ? "來電" : "通話中"} ·
                作品內模擬
              </small>
              <div className="incoming-avatar">
                {s.incomingCall.caller.slice(0, 1)}
              </div>
              <h2>{s.incomingCall.caller}</h2>
              {s.incomingCall.status === "answered" &&
                (() => {
                  const record = work.data.phone?.find(
                    (i) => i.id === s.incomingCall?.target,
                  );
                  return record?.kind === "audio" && safeMedia(record.media) ? (
                    <audio controls src={safeMedia(record.media)} />
                  ) : (
                    <p>這是一通虛構來電。</p>
                  );
                })()}
              <div className="incoming-actions">
                <button
                  className="decline-call"
                  onClick={() => {
                    const call = runtimeRef.current.incomingCall;
                    if (call)
                      update(
                        dispatch(
                          work,
                          { ...runtimeRef.current, incomingCall: null },
                          call.status === "ringing"
                            ? "callDeclined"
                            : "callEnded",
                          call.target || call.caller,
                        ),
                      );
                  }}
                >
                  <PhoneIcon size={25} />
                  <span>
                    {s.incomingCall.status === "ringing" ? "拒接" : "掛斷"}
                  </span>
                </button>
                {s.incomingCall.status === "ringing" && (
                  <button
                    className="accept-call"
                    onClick={() => {
                      const call = runtimeRef.current.incomingCall;
                      if (call)
                        update(
                          dispatch(
                            work,
                            {
                              ...runtimeRef.current,
                              incomingCall: { ...call, status: "answered" },
                            },
                            "callAnswered",
                            call.target || call.caller,
                          ),
                        );
                    }}
                  >
                    <PhoneIcon size={25} />
                    <span>接聽</span>
                  </button>
                )}
              </div>
            </div>
          )}
          {banner && !locked && (
            <button
              className="device-banner"
              onClick={() => {
                setBanner("");
                setPanel("notification");
              }}
            >
              <AppIcon
                id={notificationContent(banner, work.apps).appId}
                small
              />
              <span>
                <strong>{notificationContent(banner, work.apps).title}</strong>
                <span>{notificationContent(banner, work.apps).body}</span>
              </span>
            </button>
          )}
          {panel === "switcher" && (
            <div className="device-switcher">
              <div className="switcher-cards">
                {recent
                  .filter(
                    (id) =>
                      installedApps.some((a) => a.id === id) &&
                      appSnapshots.current.has(id),
                  )
                  .map((id) => (
                    <button
                      className="recent-app-card"
                      key={id}
                      onClick={() => open(id)}
                    >
                      <span className="recent-app-label">
                        <AppIcon id={id} small />
                        <strong>
                          {work.apps.find((a) => a.id === id)?.name}
                        </strong>
                      </span>
                      <span className="recent-app-window">
                        <span
                          className="recent-app-snapshot"
                          aria-hidden="true"
                          inert
                          ref={(el) => {
                            const snapshot = appSnapshots.current.get(id);
                            if (el && snapshot)
                              el.replaceChildren(snapshot.cloneNode(true));
                          }}
                        />
                      </span>
                    </button>
                  ))}
              </div>
              <button className="switcher-done" onClick={() => setPanel("")}>
                完成
              </button>
            </div>
          )}
          {contextApp && (
            <div
              className="home-context-shade"
              onClick={() => setContextApp("")}
            >
              <div className="home-context-menu">
                <AppIcon id={contextApp} />
                <strong>
                  {work.apps.find((a) => a.id === contextApp)?.name}
                </strong>
                <button
                  onClick={() => {
                    open(contextApp);
                    setContextApp("");
                  }}
                >
                  打開 App
                </button>
                <button
                  onClick={() => {
                    setContextApp("");
                    setPanel("search");
                  }}
                >
                  在 App 庫中查看
                </button>
                <button onClick={() => setContextApp("")}>取消</button>
              </div>
            </div>
          )}
          {keyboard && <DeviceKeyboard close={() => setKeyboard(false)} onSend={sendChat} />}
          <audio
            ref={voiceAudioRef}
            src="./audio/call/wangdaye-voice.ogg"
            preload="auto"
          />
          {loadError && (
            <button className="runtime-error" onClick={() => setLoadError("")}>
              {loadError}
            </button>
          )}
          <button
            className="home-indicator"
            aria-label="返回桌面"
            onClick={() => {
              if (gestureConsumed.current) return;
              if (locked) {
                beginUnlock();
                return;
              }
              captureApp();
              setHomeRequest((n) => n + 1);
              setKeyboard(false);
              setApp("");
              setFolder("");
              setPanel("");
            }}
          />
          {!locked && (
            <WeiboNotifLayer
              photos={(work.data.weibo ?? [])
                .flatMap((i) => i.mediaList ?? [])
                .filter(Boolean)
                .slice(0, 24)}
            />
          )}
          {voiceCall && !creator && (
            <div className="voice-call-screen" role="dialog" aria-label="語音通話">
              <div className="vcall-topbar">
                {voiceCall === "active" ? (
                  <>
                    <button className="vcall-icon-btn" aria-label="返回">
                      <PictureInPicture2 size={24} />
                    </button>
                    <span className="vcall-timer">
                      {String(Math.floor(callSeconds / 60)).padStart(2, "0")}:
                      {String(callSeconds % 60).padStart(2, "0")}
                    </span>
                    <button className="vcall-icon-btn" aria-label="添加">
                      <Plus size={26} />
                    </button>
                  </>
                ) : (
                  <span />
                )}
              </div>
              <div className="vcall-center">
                <img
                  className="vcall-avatar"
                  src="./images/wechat/contacts/contact-wangyanlin.jpg"
                  alt=""
                />
                <strong className="vcall-name">王大爺</strong>
                {voiceCall === "incoming" && (
                  <span className="vcall-dots" aria-label="來電中">
                    <i /><i /><i />
                  </span>
                )}
              </div>
              <div className="vcall-actions">
                {voiceCall === "incoming" ? (
                  <>
                    <button
                      className="vcall-action vcall-reject"
                      onClick={rejectVoiceCall}
                      aria-label="拒絕"
                    >
                      <PhoneOff size={34} />
                      <small>拒絕</small>
                    </button>
                    <button
                      className="vcall-action vcall-answer"
                      onClick={answerVoiceCall}
                      aria-label="接聽"
                    >
                      <PhoneIcon size={34} />
                      <small>接聽</small>
                    </button>
                  </>
                ) : (
                  <>
                    <button className="vcall-action vcall-mic" aria-label="麥克風">
                      <Mic size={28} />
                      <small>麥克風已開</small>
                    </button>
                    <button
                      className="vcall-action vcall-hangup"
                      onClick={endVoiceCall}
                      aria-label="掛斷"
                    >
                      <PhoneOff size={32} />
                      <small>掛斷</small>
                    </button>
                    <button className="vcall-action vcall-speaker" aria-label="揚聲器">
                      <VolumeX size={26} />
                      <small>揚聲器已關</small>
                    </button>
                  </>
                )}
              </div>
              <div className="vcall-home-indicator" />
            </div>
          )}
          <div className="screen-dimmer" />
          <div className="hardware-reflection" />
        </div>
      </KeyboardContext.Provider>
      </ChatBridgeContext.Provider>
    </div>
    </PayProvider>
    </NowPlayingProvider>
  );
}
function AppSearch({
  apps,
  open,
}: {
  apps: Work["apps"];
  open: (id: string) => void;
}) {
  const [q, set] = useState("");
  return (
    <>
      <input
        autoFocus
        value={q}
        placeholder="App 名稱"
        onChange={(e) => set(e.target.value)}
      />
      {apps
        .filter((a) => a.name.toLowerCase().includes(q.toLowerCase()))
        .map((a) => (
          <button
            className="search-result"
            key={a.id}
            onClick={() => open(a.id)}
          >
            <AppIcon id={a.id} small />
            {a.name}
          </button>
        ))}
    </>
  );
}
function Media({ item }: { item: Item }) {
  const src = safeMedia(item.media);
  // 帖子內嵌視頻（HLS 存 public/videos/，封面作海報）
  const postVideo = safeMedia(item.meta?.video ?? "");
  return postVideo ? (
    <video
      controls
      playsInline
      preload="metadata"
      poster={safeMedia(item.meta?.videoCover ?? "") || undefined}
      src={postVideo}
    />
  ) : src ? (
    item.kind === "audio" ? (
      <audio controls src={src} />
    ) : item.kind === "video" ? (
      <video controls playsInline src={src} />
    ) : (
      <img loading="lazy" src={src} alt={item.title} />
    )
  ) : (
    <div
      className={`original-art art-${item.id.includes("ticket") ? "ticket" : "rain"}`}
    >
      <span>
        {item.id.includes("ticket") ? "城南 / SOUTHBOUND" : "after the rain"}
      </span>
      <strong>{item.id.includes("ticket") ? "09 · 01" : "雨 後"}</strong>
      <small>
        {item.id.includes("ticket")
          ? "16:30 · 一張未完成的約定"
          : "a little moment of quiet"}
      </small>
    </div>
  );
}
function AppContent({
  app,
  name,
  items,
  creator,
  state,
  onRead,
  onEdit,
  onAdd,
  onBack,
  onSettings,
  onUi,
  work,
}: {
  app: AppPlugin;
  name: string;
  items: Item[];
  creator: boolean;
  state: Runtime;
  onRead: (id: string) => void;
  onEdit: (item: Item) => void;
  onAdd: () => void;
  onBack: () => void;
  onSettings?: () => void;
  onUi?: (key: string, value: UiValue) => void;
  work: Work;
}) {
  const [detail, setDetail] = useState<Item | null>(null);
  const [thread, setThreadRaw] = useState("");
  const chatBridge = useContext(ChatBridgeContext);
  const setThread = (t: string) => {
    setThreadRaw(t);
    if (app.id === "wechat") chatBridge.setThread(t);
  };
  const [tab, setTab] = useState(app.tabs[0]);
  const [q, setQ] = useState("");
  const [pw, setPw] = useState("");
  const [unlocks, setUnlocks] = useState<string[]>([]);
  const [pwError, setPwError] = useState("");
  const [likes, setLikes] = useState<string[]>([]);
  const shown = items
    .filter((i) => creator || visible(i, state))
    .filter((i) =>
      (i.title + i.body + i.sender).toLowerCase().includes(q.toLowerCase()),
    );
  const filtered =
    tab === "收藏"
      ? shown.filter((i) => i.favorite)
      : tab === app.tabs[0]
        ? shown
        : shown.filter((i) => i.folder === tab);
  const read = (i: Item) => {
    if (creator) {
      onEdit(i);
      return;
    }
    setDetail(i);
    if (!i.password || unlocks.includes(i.id)) onRead(i.id);
  };
  const chats = [...new Set(shown.map((i) => i.title))];
  const back = () => {
    if (detail) setDetail(null);
    else if (thread) setThread("");
    else onBack();
  };
  const Skin =
    app.id === "wechat"
      ? WeChatSkin
      : app.id === "whatsapp"
        ? WhatsAppSkin
        : (catalogSkins[app.id as keyof typeof catalogSkins] ?? null);
  const detailView = detail ? (
    <div className="phone-content detail-content">
      {detail.password && !creator && !unlocks.includes(detail.id) ? (
        <div className="locked-note">
          <LockKeyhole size={36} />
          <h3>這條內容已鎖定</h3>
          <input
            type="password"
            placeholder="內容密碼"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          <button
            onClick={() => {
              if (pw === detail.password) {
                setUnlocks([...unlocks, detail.id]);
                onRead(detail.id);
                setPwError("");
              } else setPwError("密碼不正確");
            }}
          >
            解鎖內容
          </button>
          <small>{pwError}</small>
        </div>
      ) : (
        <>
          <small className="detail-meta">
            {detail.time} · {detail.sender}
          </small>
          <h2>{detail.title}</h2>
          {(detail.media || ["media", "social"].includes(app.engine)) && (
            <Media item={detail} />
          )}
          <RichText value={detail.richText} fallback={detail.body} />
          <dl className="item-metadata">
            {getFields(app.id)
              .filter((f) => detail.meta?.[f.key])
              .map((f) => (
                <div key={f.key}>
                  <dt>{f.label}</dt>
                  <dd>{detail.meta[f.key]}</dd>
                </div>
              ))}
          </dl>
          {detail.folder && (
            <span className="folder-label">
              <Folder size={12} />
              {detail.folder}
            </span>
          )}
          {detail.comments.map((c, i) => (
            <p key={i} className="comment">
              {c}
            </p>
          ))}
        </>
      )}
    </div>
  ) : null;
  if (Skin)
    return (
      <>
        <div className="catalog-slot" hidden={!!detail}>
          <Suspense fallback={<div className="catalog-loading">正在打開…</div>}>
            <Skin
              appId={app.id}
              owner={work.phone.owner}
              virtualTime={state.time}
              virtualDate={state.date || work.phone.date}
              ui={state.ui?.[app.id]}
              onUi={creator ? undefined : onUi}
              name={name}
              items={shown}
              creator={creator}
              onRead={onRead}
              onItem={read}
              onAdd={onAdd}
              onBack={onBack}
              thread={thread}
              onThread={setThread}
              onReplayCall={
                app.id === "wechat" && thread === "王大爺"
                  ? chatBridge.replayCall
                  : undefined
              }
            />
          </Suspense>
        </div>
        {detail &&
          (app.id === "delivery" &&
          (detail.kind === "order" || detail.folder === "訂單") &&
          (!detail.password || unlocks.includes(detail.id)) ? (
            <DeliveryOrderDetail item={detail} back={back} />
          ) : socialDetailApps.has(app.id) &&
          (!detail.password || unlocks.includes(detail.id)) ? (
            <SocialDetail
              app={app.id}
              item={detail}
              back={back}
              owner={work.phone.owner}
              ownerAvatar={
                (work.data?.[app.id] ?? []).find(
                  (i) => i.sender === work.phone.owner && i.avatar,
                )?.avatar ?? ""
              }
              ui={state.ui?.[app.id]}
              onUi={onUi}
            />
          ) : nativeDetailApps.has(app.id) &&
            (!detail.password || unlocks.includes(detail.id)) ? (
            <NativeDetail
              app={app.id}
              item={detail}
              back={back}
              siblings={app.id === "photos" ? filtered : undefined}
              onNavigate={setDetail}
            />
          ) : (
            <>
              <div className="app-nav">
                <button aria-label="返回" onClick={back}>
                  <ChevronLeft size={23} />
                </button>
                <strong>{detail.title}</strong>
                <span />
              </div>
              {detailView}
            </>
          ))}
      </>
    );
  return (
    <>
      <div className="app-nav">
        <button onClick={back} aria-label="返回">
          <ChevronLeft size={23} />
          {detail || thread ? "返回" : ""}
        </button>
        <strong>{thread || name}</strong>
        <button
          onClick={
            creator
              ? onAdd
              : () =>
                  document
                    .querySelector<HTMLInputElement>(
                      ".app-screen .phone-search input",
                    )
                    ?.focus()
          }
          aria-label={creator ? "新增內容" : "搜索內容"}
        >
          {creator ? <Plus size={22} /> : <Search size={20} />}
        </button>
      </div>
      {app.id === "settings" && !detail ? (
        <NativeSettings
          work={work}
          items={items}
          creator={creator}
          onItem={read}
          onSettings={onSettings}
        />
      ) : app.id === "calculator" && !detail ? (
        <NativeCalculator
          items={shown}
          onRead={read}
          ui={state.ui?.[app.id]}
          onUi={onUi}
        />
      ) : detail ? (
        detailView
      ) : app.engine === "messaging" && thread ? (
        <div className="chat-content">
          <div className="chat-time">2026 年 9 月 1 日</div>
          {shown
            .filter((i) => i.title === thread)
            .map((i) => (
              <button
                key={i.id}
                className={`message-row ${i.outgoing ? "outgoing" : ""}`}
                onClick={() => (creator ? onEdit(i) : onRead(i.id))}
              >
                <span className="avatar">{i.sender.slice(0, 1)}</span>
                <span className="bubble">
                  {i.kind === "image" ||
                  i.kind === "audio" ||
                  i.kind === "video" ? (
                    <Media item={i} />
                  ) : i.kind === "transfer" ? (
                    <span className="transfer">
                      ¥ {i.body}
                      <small>虛構轉帳記錄</small>
                    </span>
                  ) : (
                    i.body
                  )}
                  <small>
                    {i.time.slice(-5)} {i.read ? "✓✓" : ""}
                  </small>
                  {creator && (i.hidden || i.unlock) && (
                    <LockKeyhole size={12} />
                  )}
                </span>
              </button>
            ))}
          {creator ? (
            <button className="chat-compose" onClick={onAdd}>
              ＋ 添加一條消息
            </button>
          ) : (
            <div className="chat-compose muted">
              根據劇情推進，互動回復將在這裡出現。
            </div>
          )}
        </div>
      ) : (
        <div
          className={`phone-content ${app.engine === "social" ? "feed-content" : ""}`}
        >
          {app.engine !== "media" && (
            <div className="phone-search">
              <Search size={15} />
              <input
                placeholder={`搜索${name}`}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          )}
          {app.engine === "messaging" ? (
            chats.map((t) => {
              const list = shown.filter((i) => i.title === t),
                last = list[list.length - 1];
              return (
                <button
                  className="contact-row"
                  key={t}
                  onClick={() => {
                    setThread(t);
                    onRead(t);
                  }}
                >
                  <span className="avatar" style={{ background: app.color }}>
                    {t.slice(0, 1)}
                  </span>
                  <span>
                    <strong>{t}</strong>
                    <p>{last.body}</p>
                  </span>
                  <small>{last.time.slice(-5)}</small>
                </button>
              );
            })
          ) : app.engine === "media" ? (
            <>
              <div className="media-heading">
                <h1>{tab}</h1>
                <p>{filtered.length} 個故事片段</p>
              </div>
              <div className="media-grid">
                {filtered.map((i) => (
                  <button key={i.id} onClick={() => read(i)}>
                    <Media item={i} />
                    <span>
                      {i.title} {creator && i.hidden ? "· 隱藏" : ""}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : app.engine === "social" ? (
            filtered.map((i) => (
              <article className="social-post" key={i.id}>
                <div className="post-author">
                  <span className="avatar" style={{ background: app.color }}>
                    {i.sender.slice(0, 1)}
                  </span>
                  <div>
                    <strong>{i.sender}</strong>
                    <small>{i.time}</small>
                  </div>
                  <button aria-label="查看帖子詳情" onClick={() => read(i)}>
                    <MoreHorizontal size={20} />
                  </button>
                </div>
                <button className="post-image" onClick={() => read(i)}>
                  <Media item={i} />
                </button>
                <div className="post-actions">
                  <button
                    aria-label="虛構點讚"
                    onClick={() =>
                      setLikes(
                        likes.includes(i.id)
                          ? likes.filter((id) => id !== i.id)
                          : [...likes, i.id],
                      )
                    }
                  >
                    <Heart
                      size={22}
                      fill={likes.includes(i.id) ? "#d67670" : "none"}
                    />
                  </button>
                  <button aria-label="查看評論" onClick={() => read(i)}>
                    <MessageCircle size={22} />
                  </button>
                  <small>
                    {i.likes + (likes.includes(i.id) ? 1 : 0)} 次虛構喜歡
                  </small>
                </div>
                <button className="post-text" onClick={() => read(i)}>
                  <strong>{i.title}</strong>
                  <p>{i.body}</p>
                </button>
              </article>
            ))
          ) : (
            filtered.map((i) => (
              <button
                key={i.id}
                className={`record-row ${app.engine === "document" ? "document-row" : ""}`}
                onClick={() => read(i)}
              >
                <div className="record-symbol">
                  {app.engine === "records" ? (
                    <app.icon size={20} />
                  ) : (
                    <span>{i.title.slice(0, 1)}</span>
                  )}
                </div>
                <div>
                  <strong>{i.title}</strong>
                  <p>{i.body.split("\n")[0]}</p>
                  <small>
                    {i.time} {i.folder && `· ${i.folder}`}
                  </small>
                </div>
                {i.password || i.hidden ? (
                  <LockKeyhole size={14} />
                ) : (
                  <ChevronLeft className="chevron-right" size={16} />
                )}
              </button>
            ))
          )}
          {!filtered.length && app.engine !== "messaging" && (
            <div className="empty-app">
              <app.icon size={36} />
              <h3>這一頁還很安靜</h3>
              <p>
                {creator
                  ? "添加屬於這個 App 的故事內容。"
                  : "暫時沒有可瀏覽的內容。"}
              </p>
            </div>
          )}
          {creator && (
            <button className="phone-add" onClick={onAdd}>
              <Plus size={15} />
              添加
              {app.engine === "messaging"
                ? "聊天"
                : app.engine === "social"
                  ? "帖子"
                  : app.engine === "media"
                    ? "素材"
                    : "內容"}
            </button>
          )}
        </div>
      )}
      {!detail &&
        !thread &&
        app.id !== "calculator" &&
        app.id !== "settings" && (
          <div className="app-tabs">
            {app.tabs.map((t, i) => (
              <button
                key={t}
                className={tab === t ? "selected" : ""}
                onClick={() => setTab(t)}
              >
                {i === 0 ? (
                  <MessageCircle size={17} />
                ) : i === 1 ? (
                  <Search size={17} />
                ) : (
                  <UsersIcon />
                )}
                <span>{t}</span>
              </button>
            ))}
          </div>
        )}
    </>
  );
}
function UsersIcon() {
  return <PhoneIcon size={17} />;
}
