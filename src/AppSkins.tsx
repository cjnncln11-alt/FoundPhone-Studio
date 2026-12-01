import { NativeComposer } from "./DeviceSystem";
import { useSkinState } from "./skinState";
import { ImageViewer } from "./skins/ImageViewer";
import { useState, Fragment, useEffect, useRef, useContext } from "react";
import { ChatBridgeContext } from "./chatBridge";
import {
  ChevronLeft,
  Plus,
  CirclePlus,
  Search,
  MessageCircle,
  Users,
  Compass,
  User,
  Camera,
  Phone,
  Video,
  Settings,
  Heart,
  Send,
  Home,
  Play,
  Pause,
  Bookmark,
  MoreHorizontal,
  Mic,
  Smile,
  Grid,
  CheckCheck,
  AtSign,
  Star,
  Music,
  Image as ImageIcon,
  Layers,
  ShoppingBag,
  UserPlus,
  MessagesSquare,
  Tag,
  Newspaper,
  BadgeCheck,
  Building2,
  Bell,
} from "lucide-react";
import { safeMedia, type Item, type UiValue } from "./schema";
export type SkinProps = {
  ui?: Record<string, UiValue>;
  onUi?: (key: string, value: UiValue) => void;
  appId?: string;
  owner?: string;
  virtualTime?: string;
  virtualDate?: string;
  name: string;
  items: Item[];
  creator: boolean;
  onRead: (id: string) => void;
  onItem: (i: Item) => void;
  onAdd: () => void;
  onBack: () => void;
  thread: string;
  onThread: (s: string) => void;
  onReplayCall?: (duration: string) => void;
};
function Avatar({
  name,
  round = false,
  src = "",
}: {
  name: string;
  round?: boolean;
  src?: string;
}) {
  return (
    <span className={`skin-avatar ${round ? "round" : ""}`}>
      {safeMedia(src)?.startsWith("data:image/") ||
      safeMedia(src)?.includes("/images/") ? (
        <img src={safeMedia(src)} alt="" />
      ) : (
        name.slice(0, 1)
      )}
    </span>
  );
}
function ItemMedia({ item }: { item: Item }) {
  const src = safeMedia(item.media);
  return src ? (
    item.kind === "audio" ? (
      <audio controls src={src} />
    ) : item.kind === "video" ? (
      <video controls playsInline src={src} />
    ) : (
      <img loading="lazy" alt={item.title} src={src} />
    )
  ) : (
    <div className="skin-photo">
      <span>{item.title}</span>
    </div>
  );
}
// 微信音樂分享卡片：左封面 + 棕褐色信息區 + 播放鍵
function MusicShareCard({ item }: { item: Item }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const src = safeMedia(item.media) ?? "";
  const title = String(item.meta?.songTitle || item.body || "歌曲");
  const artist = String(item.meta?.artist || "");
  const cover =
    String(item.meta?.cover || "") ||
    item.avatar ||
    "./images/wechat/contacts/contact-wangyanlin.jpg";
  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      void a.play().then(() => setPlaying(true)).catch(() => {});
    } else {
      a.pause();
      setPlaying(false);
    }
  };
  return (
    <span className="wx-music-card">
      <img className="wx-music-card-cover" src={cover} alt="" />
      <span className="wx-music-card-main">
        <span className="wx-music-card-title">
          {title}
          {artist ? ` - ${artist}` : ""}
        </span>
        {artist && <span className="wx-music-card-artist">{artist}</span>}
      </span>
      <button
        className="wx-music-card-play"
        aria-label={playing ? "暫停" : "播放"}
        onClick={toggle}
      >
        {playing ? <Pause size={26} fill="#fff" /> : <Play size={26} fill="#fff" />}
      </button>
      <audio
        ref={audioRef}
        src={src}
        preload="none"
        onEnded={() => setPlaying(false)}
      />
    </span>
  );
}
function MessageList({
  items,
  creator,
  onItem,
  onRead,
  whatsapp = false,
  onImageClick,
  onReplayCall,
}: {
  items: Item[];
  creator: boolean;
  onItem: (i: Item) => void;
  onRead: (id: string) => void;
  whatsapp?: boolean;
  onImageClick?: (i: Item) => void;
  onReplayCall?: (duration: string) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  // 进入会话时滚动到最底部，与真实微信一致（显示最新一条）
  const scrollToBottom = () => {
    const el = boxRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  };
  useEffect(() => {
    scrollToBottom();
    // 图片异步加载会改变高度，加载完成后再滚到底部
    const el = boxRef.current;
    const images = el?.querySelectorAll("img") ?? [];
    images.forEach((img) => img.addEventListener("load", scrollToBottom));
    const timer = window.setTimeout(scrollToBottom, 300);
    return () => {
      images.forEach((img) => img.removeEventListener("load", scrollToBottom));
      window.clearTimeout(timer);
    };
  }, [items.length, items.map((i) => i.id).join(",")]);
  return (
    <div ref={boxRef} className={`skin-messages ${whatsapp ? "wa-wallpaper" : ""}`}>
      {items.map((i, idx) => {
        const date = (i.time || "").slice(0, 10);
        const prev = idx > 0 ? (items[idx - 1].time || "").slice(0, 10) : "";
        return (
          <Fragment key={i.id}>
            {date !== prev && <div className="skin-date">{date}</div>}
            <div
              className={`skin-message ${i.outgoing ? "outgoing" : ""}`}
            >
              {!whatsapp && !i.outgoing && (
                <Avatar name={i.sender} src={i.avatar} />
              )}
              <button
                className={
                  i.kind === "image"
                    ? "skin-bubble skin-image-bubble"
                    : !whatsapp && i.kind === "audio"
                      ? "skin-bubble skin-music-bubble"
                      : !whatsapp && i.kind === "call" && i.meta?.rejected === "1"
                        ? "skin-bubble wx-rejected-bubble"
                        : "skin-bubble"
                }
                onClick={() => {
                  if (i.kind === "call") {
                    // 已拒絕的記錄不可重入通話
                    if (i.meta?.rejected === "1") return;
                    // 僅王大爺會話的通話時長可重入通話；其餘會話（如媽媽）點擊無任何交互
                    if (onReplayCall && !creator) onReplayCall(i.body);
                    return;
                  }
                  if (i.kind === "image" && onImageClick) {
                    if (!creator) onRead(i.id);
                    onImageClick(i);
                    return;
                  }
                  if (creator) onItem(i);
                  else onRead(i.id);
                }}
              >
                {!whatsapp && i.kind === "audio" ? (
                  <MusicShareCard item={i} />
                ) : ["image", "audio", "video"].includes(i.kind) ? (
                  <>
                    {i.body && i.kind !== "image" && (
                      <span className="wx-media-caption">{i.body}</span>
                    )}
                    <ItemMedia item={i} />
                  </>
                ) : i.kind === "transfer" ? (
                  <div className="skin-transfer">
                    ¥ {i.body}
                    <small>轉帳記錄 · 虛構</small>
                  </div>
                ) : i.kind === "call" && i.meta?.rejected === "1" ? (
                  <span className="wx-rejected-bubble-inner">
                    <Phone size={17} strokeWidth={2.4} />
                    {i.body}
                  </span>
                ) : i.kind === "call" ? (
                  <span className="wx-call-bubble">
                    通話時長 {i.body}
                    <Video size={16} strokeWidth={2.2} />
                  </span>
                ) : (
                  i.body
                )}
                {!(i.outgoing || i.kind === "call") && (
                  <small className={whatsapp ? undefined : "wx-message-time"}>
                    {i.time.slice(-5)}{" "}
                    {whatsapp && i.outgoing && <CheckCheck size={11} />}
                  </small>
                )}
              </button>
              {!whatsapp && i.outgoing && (
                <Avatar name={i.sender} src="./images/wx-avatar-black.jpg" />
              )}
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}
function Compose({
  creator,
  onAdd,
  wa = false,
}: {
  creator: boolean;
  onAdd: () => void;
  wa?: boolean;
}) {
  const bridge = useContext(ChatBridgeContext);
  if (wa) {
    return (
      <div className="skin-compose wa-compose">
        <Plus size={20} />
        <NativeComposer creator={creator} onAdd={onAdd} />
        <Smile size={21} />
        <Mic size={20} />
      </div>
    );
  }
  if (creator) {
    return (
      <div className="skin-compose">
        <Mic size={20} />
        <button className="native-compose-field" onClick={onAdd}>
          添加消息
        </button>
        <Smile size={21} />
        <Plus size={22} />
      </div>
    );
  }
  const hasText = !!bridge.draft.trim();
  return (
    <div className="skin-compose">
      <Mic size={20} />
      <input
        className="native-compose-field wx-compose-input"
        aria-label="輸入消息"
        value={bridge.draft}
        onChange={(e) => bridge.setDraft(e.target.value)}
        onFocus={bridge.openKeyboard}
        placeholder=""
      />
      <Smile size={21} />
      {hasText ? (
        <button
          className="wx-compose-send"
          aria-label="發送"
          onClick={() => {
            bridge.send(bridge.draft);
            bridge.closeKeyboard();
          }}
        >
          发送
        </button>
      ) : (
        <Plus size={22} onClick={bridge.openKeyboard} />
      )}
    </div>
  );
}
export function WeChatSkin(p: SkinProps) {
  const [tab, setTab] = useState("微信"),
    [query, setQuery] = useState(""),
    [moments, setMoments] = useState(false),
    [menu, setMenu] = useState(false),
    [searchOpen, setSearchOpen] = useState(false),
    [utility, setUtility] = useState(""),
    [activeMomentMenu, setActiveMomentMenu] = useState("");
  const [readThreads, setReadThreads] = useSkinState<string[]>(
    p,
    "readThreads",
    [],
  );
  const [likedMoments, setLikedMoments] = useSkinState<string[]>(
    p,
    "likedMoments",
    [],
  );
  const [momentViewer, setMomentViewer] = useState<{
    images: string[];
    index: number;
  } | null>(null);
  // 聊天圖片放大查看（不同於朋友圈：帶返回鍵）
  const [chatViewer, setChatViewer] = useState<{
    images: string[];
    index: number;
  } | null>(null);
  const rawConversations = [
    ...new Set(
      p.items
        .filter((i) => !["朋友圈", "我"].includes(i.folder))
        .map((i) => i.title),
    ),
  ];
  // 王大爺的未讀訊息置頂顯示
  const conversations = rawConversations.includes("王大爺")
    ? ["王大爺", ...rawConversations.filter((t) => t !== "王大爺")]
    : rawConversations;
  // Andy哥會話預留為空白聊天：玩家點進去後可自由發訊息（對方不自動回覆）
  if (!conversations.includes("Andy哥")) conversations.push("Andy哥");
  // 微信通訊錄聯繫人 = 聊天/朋友圈中出現過的人 + 額外指定的聯繫人
  const EXTRA_WECHAT_CONTACTS = ["王大爺", "高泰", "麟哥", "郭瀟雨老師", "阿生", "阿鸿", "Andy哥", "小胡"];
  const CONTACT_AVATARS: Record<string, string> = {
    王大爺: "./images/wechat/contacts/contact-wangyanlin.jpg",
    高泰: "./images/wechat/contacts/contact-gaitai.jpg",
    麟哥: "./images/wechat/contacts/contact-xianglin.jpg",
    郭瀟雨老師: "./images/wechat/contacts/contact-guoxiaoyu.jpg",
    妈妈: "./images/wechat/contacts/contact-mama.jpg",
    阿生: "./images/wechat/contacts/contact-asheng.jpg",
    阿鸿: "./images/wechat/contacts/contact-ahong.jpg",
    Andy哥: "./images/wechat/contacts/contact-andy.jpg",
    小胡: "./images/wechat/contacts/contact-xiaohu.jpg",
  };
  const contactAvatar = (name: string) =>
    CONTACT_AVATARS[name] || p.items.find((i) => i.sender === name)?.avatar || "";
  const contacts = [
    ...new Set([
      ...p.items.map((i) => i.sender).filter((s) => s !== "我"),
      ...EXTRA_WECHAT_CONTACTS,
    ]),
  ].filter((s) => s !== "陳立農" && s !== "陈立农");
  const posts = p.items.filter(
    (i) => i.folder === "朋友圈" || i.kind === "post",
  );
  return (
    <div
      className="wechat-ui independent-skin"
      data-tab={tab}
      data-thread={!!p.thread}
      data-moments={moments}
      data-utility={!!utility}
    >
      <div className="app-nav wx-nav">
        <button
          aria-label={utility || p.thread || moments ? "返回" : "收藏"}
          onClick={() =>
            utility
              ? setUtility("")
              : p.thread
                ? p.onThread("")
                : moments
                  ? setMoments(false)
                  : setUtility("收藏")
          }
        >
          {utility || p.thread || moments ? (
            <ChevronLeft size={22} />
          ) : (
            <Star size={22} />
          )}
        </button>
        <strong>
          {utility ||
            p.thread ||
            (moments ? "朋友圈" : tab === "微信" ? p.name : tab)}
        </strong>
        <button
          aria-label={
            p.creator ? "新增內容" : p.thread ? "聊天詳情" : "微信菜單"
          }
          onClick={
            moments
              ? undefined
              : p.creator
                ? p.onAdd
                : () => (p.thread ? setUtility("聊天信息") : setMenu(!menu))
          }
        >
          {p.thread ? (
            <MoreHorizontal size={22} />
          ) : moments ? (
            <Camera size={22} />
          ) : (
            <CirclePlus size={22} />
          )}
        </button>
      </div>
      {menu && (
        <div className="wx-popup-menu" role="menu">
          {["搜索", "發起群聊", "添加朋友", "掃一掃", "收付款"].map((label) => (
            <button
              role="menuitem"
              key={label}
              onClick={() => {
                setMenu(false);
                if (label === "搜索") {
                  setSearchOpen(true);
                } else setUtility(label);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {utility ? (
        <div className="skin-scroll wx-utility">
          {utility === "聊天信息" && (
            <div className="wx-members">
              {[
                ...new Set(
                  p.items
                    .filter((i) => i.title === p.thread)
                    .map((i) => i.sender),
                ),
              ].map((name) => (
                <div key={name}>
                  <Avatar
                    name={name}
                    src={p.items.find((i) => i.sender === name)?.avatar}
                  />
                  <small>{name}</small>
                </div>
              ))}
            </div>
          )}
          {p.items
            .filter((i) => i.folder === utility)
            .map((i) => (
              <button
                key={i.id}
                className="wx-discovery"
                onClick={() => p.onItem(i)}
              >
                {i.title}
                <span>›</span>
              </button>
            ))}
          {!p.items.some((i) => i.folder === utility) &&
            utility !== "聊天信息" && <p className="skin-empty">暫無內容</p>}
        </div>
      ) : p.thread ? (
        <>
          <MessageList
            items={p.items.filter((i) => i.title === p.thread)}
            creator={p.creator}
            onItem={p.onItem}
            onRead={p.onRead}
            onReplayCall={p.onReplayCall}
            onImageClick={
              p.creator
                ? undefined
                : (img) => {
                    const imgs = p.items
                      .filter((i) => i.title === p.thread && i.kind === "image")
                      .map((i) => safeMedia(i.media) ?? "")
                      .filter(Boolean);
                    const src = safeMedia(img.media) ?? "";
                    const idx = imgs.indexOf(src);
                    setChatViewer({ images: imgs, index: idx < 0 ? 0 : idx });
                  }
            }
          />
          <Compose creator={p.creator} onAdd={p.onAdd} />
        </>
      ) : moments ? (
        <div className="wx-moments">
          <div
            className="wx-moment-cover"
            style={{
              backgroundImage:
                "url(/images/album/album-scenery-0024.jpg)",
            }}
          >
            <img
              className="wx-moment-cover-avatar"
              src="./images/wx-avatar-black.jpg"
              alt=""
            />
          </div>
          {posts.map((i) => (
            <div className="wx-moment-post" key={i.id}>
              <img
                className="wx-moment-avatar"
                src="./images/wx-avatar-black.jpg"
                alt=""
              />
              <div className="wx-moment-content">
                <strong>{i.sender}</strong>
                {i.body && <p>{i.body}</p>}
                {(() => {
                  const imgs = i.mediaList?.length ? i.mediaList : i.media ? [i.media] : [];
                  if (!imgs.length) return null;
                  return (
                    <div
                      className="wx-moment-grid"
                      data-count={imgs.length === 4 ? 4 : Math.min(imgs.length, 3)}
                    >
                      {imgs.map((src, idx) => (
                        <img
                          key={idx}
                          src={safeMedia(src)}
                          alt=""
                          onClick={() =>
                            setMomentViewer({ images: imgs, index: idx })
                          }
                        />
                      ))}
                    </div>
                  );
                })()}
                <div className="wx-moment-foot">
                  <div className="wx-moment-foot-left">
                    <time>{i.time.slice(2, 16).replace(/-/g, ".")}</time>
                    {likedMoments.includes(i.id) && (
                      <Heart
                        className="wx-moment-liked-heart"
                        size={15}
                        fill="currentColor"
                      />
                    )}
                  </div>
                  <div className="wx-moment-comment-wrap">
                    {activeMomentMenu === i.id && (
                      <div className="wx-moment-action-menu">
                        <button
                          className={
                            likedMoments.includes(i.id) ? "is-liked" : ""
                          }
                          onClick={() => {
                            setLikedMoments(
                              likedMoments.includes(i.id)
                                ? likedMoments.filter((x) => x !== i.id)
                                : [...likedMoments, i.id],
                            );
                            setActiveMomentMenu("");
                          }}
                        >
                          <Heart
                            size={21}
                            fill={
                              likedMoments.includes(i.id)
                                ? "currentColor"
                                : "none"
                            }
                          />
                          <span>{likedMoments.includes(i.id) ? "取消" : "贊"}</span>
                        </button>
                        <em />
                        <button onClick={() => setActiveMomentMenu("")}>
                          <MessageCircle size={21} />
                          <span>評論</span>
                        </button>
                        <b className="wx-moment-menu-arrow" />
                      </div>
                    )}
                    <button
                      className="wx-moment-comment"
                      aria-label="評論"
                      onClick={() =>
                        setActiveMomentMenu(
                          activeMomentMenu === i.id ? "" : i.id,
                        )
                      }
                    >
                      <i />
                      <i />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {!posts.length && <p className="skin-empty">暫無朋友圈動態</p>}
          {p.creator && (
            <button className="phone-add" onClick={p.onAdd}>
              添加朋友圈動態
            </button>
          )}
        </div>
      ) : (
        <div className="skin-scroll">
          {tab === "微信" ? (
            <>
              {searchOpen && (
                <label className="wx-search">
                  <Search size={14} />
                  <input
                    aria-label="搜索微信內容"
                    placeholder="搜索"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
              )}
              {conversations
                .filter(
                  (t) =>
                    t.includes(query) ||
                    p.items.some(
                      (i) => i.title === t && i.body.includes(query),
                    ),
                )
                .map((t) => {
                  const list = p.items.filter((i) => i.title === t),
                    last = list.at(-1);
                  // 会话列表预览：通话记录按真实微信显示「[視訊通話]」；空白会话（如 Andy哥）无预览
                  const preview = last
                    ? last.kind === "call"
                      ? "[視訊通話]"
                      : last.body
                    : "";
                  // 公眾號訊息：純展示，不可點進去
                  const inert = last?.meta?.noInteraction === "1";
                  return (
                    <div
                      className={"wx-chat-row" + (inert ? " wx-inert" : "")}
                      key={t}
                      role={inert ? undefined : "button"}
                      onClick={inert ? undefined : () => {
                        setReadThreads((v) => (v.includes(t) ? v : [...v, t]));
                        p.onThread(t);
                        p.onRead(t);
                      }}
                    >
                      <span className="wx-chat-avatar">
                        <Avatar
                          name={t}
                          src={
                            t === "公眾號"
                              ? "./images/wechat/contacts/official-account.png"
                              : contactAvatar(t) || last?.avatar || ""
                          }
                        />
                        {t === "王大爺" && !readThreads.includes(t) && (
                          <i className="wx-unread">1</i>
                        )}
                        {inert && <i className="wx-official-dot" />}
                      </span>
                      <div>
                        <strong>{t}</strong>
                        <p>{preview}</p>
                      </div>
                      <time>{last?.time?.slice(-5) ?? ""}</time>
                    </div>
                  );
                })}
              {!conversations.length && <p className="skin-empty">暫無聊天</p>}
            </>
          ) : tab === "通訊錄" ? (
            <>
              {/* 功能入口仿微信通訊錄 */}
              <div className="wx-contact-funcs">
                {[
                  { icon: UserPlus, label: "新的朋友", color: "#ff8a1f" },
                  { icon: MessagesSquare, label: "僅聊天的朋友", color: "#ff8a1f" },
                  { icon: Users, label: "群聊", color: "#22b25b" },
                  { icon: Tag, label: "標籤", color: "#3a8ee6" },
                  { icon: Newspaper, label: "公眾號", color: "#3a8ee6" },
                  { icon: BadgeCheck, label: "服務號", color: "#20b8c8" },
                ].map(({ icon: Icon, label, color }) => (
                  <div
                    key={label}
                    className="wx-contact-func wx-inert"
                    aria-disabled="true"
                  >
                    <span
                      className="wx-contact-func-icon"
                      style={{ background: color }}
                    >
                      <Icon size={19} strokeWidth={2.2} color="#fff" />
                    </span>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
              <div className="wx-section-label">我的企業及企業聯繫人</div>
              <div className="wx-contact-funcs">
                {[
                  { icon: Building2, label: "企業微信聯繫人", color: "#3a8ee6" },
                  { icon: Bell, label: "企業微信通知", color: "#3a8ee6" },
                ].map(({ icon: Icon, label, color }) => (
                  <button
                    key={label}
                    className="wx-contact-func"
                    onClick={() => setUtility(label)}
                  >
                    <span
                      className="wx-contact-func-icon"
                      style={{ background: color }}
                    >
                      <Icon size={19} strokeWidth={2.2} color="#fff" />
                    </span>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <div className="wx-section-label">星標朋友</div>
              {contacts.map((c) => (
                <button
                  key={c}
                  className="wx-contact"
                  onClick={() => {
                    const item = p.items.find((i) => i.sender === c);
                    if (item) {
                      p.onThread(item.title);
                      p.onRead(item.title);
                    } else if (c === "Andy哥") {
                      // 空白會話：無歷史訊息，仍可進入聊天
                      p.onThread("Andy哥");
                    }
                  }}
                >
                  <Avatar name={c} src={contactAvatar(c)} />
                  {c}
                </button>
              ))}
              {/* 右側字母索引 */}
              <div className="wx-alpha-index" aria-hidden="true">
                {["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "#"].map(
                  (a) => (
                    <span key={a}>{a}</span>
                  ),
                )}
              </div>
            </>
          ) : tab === "發現" ? (
            <div className="wx-discover-groups">
              {[
                [Camera, "朋友圈", "#26a958"],
                [Play, "視頻號", "#fa9d3b"],
                [Music, "聽一聽", "#fa5151"],
              ].map(([Icon, label, color]) => {
                const Glyph = Icon as typeof Camera;
                return (
                  <button
                    key={String(label)}
                    className="wx-discovery"
                    onClick={() =>
                      label === "朋友圈"
                        ? setMoments(true)
                        : setUtility(String(label))
                    }
                  >
                    <Glyph size={22} style={{ color: String(color) }} />
                    {String(label)}
                    <span>›</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="wx-profile">
                <img
                  className="skin-avatar wx-my-avatar"
                  src="./images/wx-avatar-black.jpg"
                  alt=""
                />
                <div>
                  <h2>{p.owner || "機主"}</h2>
                  <small>微信號：未設置</small>
                  <button
                    className="wx-profile-status"
                    onClick={() => setUtility("狀態")}
                  >
                    ＋ 狀態
                  </button>
                </div>
              </div>
              <div className="wx-profile-menu">
                {[
                  [MessageCircle, "服務", "#07c160"],
                  [Layers, "收藏", "#e8a828"],
                  [ImageIcon, "朋友圈", "#3a9bd9"],
                  [Layers, "作品", "#329dd8"],
                  [ShoppingBag, "小店與卡包", "#ed7c59"],
                  [Smile, "表情", "#f7b900"],
                  [Settings, "設置", "#1696d2"],
                ].map(([Icon, label, color]) => {
                  const Glyph = Icon as typeof Settings;
                  return (
                    <button
                      key={String(label)}
                      className="wx-discovery"
                      onClick={() =>
                        label === "朋友圈"
                          ? setMoments(true)
                          : setUtility(String(label))
                      }
                    >
                      <Glyph size={22} style={{ color: String(color) }} />
                      {String(label)}
                      <span>›</span>
                    </button>
                  );
                })}
              </div>
              {p.items
                .filter((i) => i.folder === "我")
                .map((i) => (
                  <button
                    className="wx-discovery"
                    key={i.id}
                    onClick={() => p.onItem(i)}
                  >
                    <User size={18} />
                    {i.title}
                    <span>›</span>
                  </button>
                ))}
              {p.creator && (
                <button className="phone-add" onClick={p.onAdd}>
                  編輯個人資料內容
                </button>
              )}
            </>
          )}
        </div>
      )}
      {!p.thread && !moments && !utility && (
        <nav className="wx-bottom">
          {[
            { label: "微信", icon: MessageCircle },
            { label: "通訊錄", icon: Users },
            { label: "發現", icon: Compass },
            { label: "我", icon: User },
          ].map((t) => (
            <button
              className={tab === t.label ? "selected" : ""}
              key={t.label}
              onClick={() => setTab(t.label)}
            >
              <t.icon size={21} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      )}
      {momentViewer && (
        <ImageViewer
          images={momentViewer.images}
          index={momentViewer.index}
          setIndex={(n) => setMomentViewer({ ...momentViewer, index: n })}
          onClose={() => setMomentViewer(null)}
        />
      )}
      {chatViewer && (
        <ImageViewer
          images={chatViewer.images}
          index={chatViewer.index}
          setIndex={(n) => setChatViewer({ ...chatViewer, index: n })}
          onClose={() => setChatViewer(null)}
          showBack
        />
      )}
    </div>
  );
}
export function WhatsAppSkin(p: SkinProps) {
  const [tab, setTab] = useState("聊天"),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("全部");
  const tabs = [
    { label: "動態", icon: Compass },
    { label: "通話", icon: Phone },
    { label: "社區", icon: Users },
    { label: "聊天", icon: MessageCircle },
    { label: "設置", icon: Settings },
  ];
  const conversations = [
    ...new Set(
      p.items
        .filter((i) => !["動態", "通話", "社區", "設置"].includes(i.folder))
        .filter((i) => filter !== "未讀" || !i.read)
        .map((i) => i.title),
    ),
  ];
  const name = tab === "聊天" ? p.name : tab;
  return (
    <div className="whatsapp-ui independent-skin">
      <div className="app-nav wa-nav">
        <button
          aria-label="返回"
          onClick={() => (p.thread ? p.onThread("") : p.onBack())}
        >
          <ChevronLeft size={22} />
        </button>
        <strong>{p.thread || name}</strong>
        <button
          aria-label={p.creator ? "新增內容" : "搜索內容"}
          onClick={
            p.creator
              ? p.onAdd
              : () =>
                  document
                    .querySelector<HTMLInputElement>(".wa-search input")
                    ?.focus()
          }
        >
          {p.creator ? <Plus size={21} /> : <Search size={20} />}
        </button>
      </div>
      {p.thread ? (
        <>
          <div className="wa-thread-profile">
            <button aria-label="返回聊天列表" onClick={() => p.onThread("")}>
              <ChevronLeft size={23} />
            </button>
            <Avatar
              name={p.thread}
              src={p.items.find((i) => i.title === p.thread)?.avatar}
              round
            />
            <div>
              <strong>{p.thread}</strong>
              <small>聯繫人</small>
            </div>
            <Video size={18} />
            <Phone size={17} />
          </div>
          <MessageList
            items={p.items.filter((i) => i.title === p.thread)}
            creator={p.creator}
            onItem={p.onItem}
            onRead={p.onRead}
            whatsapp
          />
          <Compose creator={p.creator} onAdd={p.onAdd} wa />
        </>
      ) : (
        <div className="skin-scroll">
          <h1 className="wa-large-title">{tab}</h1>
          {tab === "聊天" ? (
            <>
              <label className="wa-search">
                <Search size={16} />
                <input
                  placeholder="搜索"
                  aria-label="搜索WhatsApp"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div className="wa-filters">
                {["全部", "未讀", "群組"].map((f) => (
                  <button
                    key={f}
                    className={filter === f ? "selected" : ""}
                    onClick={() => setFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
              {conversations
                .filter((t) => t.includes(query))
                .filter(
                  (t) =>
                    filter !== "群組" ||
                    p.items.some((i) => i.title === t && i.folder === "群組"),
                )
                .map((t) => {
                  const last = p.items.filter((i) => i.title === t).at(-1)!;
                  return (
                    <button
                      className="wa-chat-row"
                      key={t}
                      onClick={() => {
                        p.onThread(t);
                        p.onRead(t);
                      }}
                    >
                      <Avatar name={t} src={last.avatar} round />
                      <div>
                        <strong>{t}</strong>
                        <p>
                          {last.outgoing && <CheckCheck size={12} />}{" "}
                          {last.body}
                        </p>
                      </div>
                      <time>{last.time.slice(-5)}</time>
                    </button>
                  );
                })}
            </>
          ) : tab === "設置" ? (
            <>
              <div className="wa-settings-profile">
                <Avatar name="我" round />
                <h2>個人資料</h2>
              </div>
              {p.items
                .filter((i) => i.folder === "設置")
                .map((i) => (
                  <button
                    key={i.id}
                    className="wa-record"
                    onClick={() => p.onItem(i)}
                  >
                    {i.title}
                    <span>›</span>
                  </button>
                ))}
            </>
          ) : (
            <>
              {tab === "動態" && (
                <div className="wa-status">
                  <Avatar name="我" round />
                  <span>我的狀態</span>
                  {p.creator && (
                    <button aria-label="添加狀態" onClick={p.onAdd}>
                      <Plus size={17} />
                    </button>
                  )}
                </div>
              )}
              {p.items
                .filter(
                  (i) =>
                    i.folder === tab || (tab === "通話" && i.kind === "call"),
                )
                .map((i) => (
                  <button
                    className="wa-record"
                    key={i.id}
                    onClick={() => p.onItem(i)}
                  >
                    <Avatar name={i.sender} src={i.avatar} round />
                    <div>
                      <strong>{i.title}</strong>
                      <p>{i.body}</p>
                    </div>
                    <span>
                      {tab === "通話" ? (
                        <Phone size={17} />
                      ) : (
                        <ChevronLeft size={15} />
                      )}
                    </span>
                  </button>
                ))}
              {!p.items.some((i) => i.folder === tab) && (
                <p className="skin-empty">暫無{tab}內容</p>
              )}
            </>
          )}
          {p.creator && (
            <button className="phone-add" onClick={p.onAdd}>
              添加{tab === "聊天" ? "聊天" : tab}內容
            </button>
          )}
        </div>
      )}
      {!p.thread && (
        <nav className="wa-bottom">
          {tabs.map((t) => (
            <button
              className={tab === t.label ? "selected" : ""}
              key={t.label}
              onClick={() => setTab(t.label)}
            >
              <t.icon size={20} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
export function InstagramSkin(p: SkinProps) {
  const [tab, setTab] = useState("首頁"),
    [dm, setDm] = useState(false),
    [query, setQuery] = useState(""),
    [likes, setLikes] = useSkinState<string[]>(p, "likes", []),
    [saved, setSaved] = useSkinState<string[]>(p, "saved", []),
    [showSaved, setShowSaved] = useState(false);
  const posts = p.items.filter(
      (i) =>
        i.kind === "post" ||
        !["私信", "Story", "Reels", "個人主頁"].includes(i.folder),
    ),
    stories = p.items.filter((i) => i.folder === "Story"),
    reels = p.items.filter((i) => i.kind === "video" || i.folder === "Reels"),
    messages = p.items.filter((i) => i.folder === "私信");
  const tabs = [
    { label: "首頁", icon: Home },
    { label: "搜索", icon: Search },
    { label: "Reels", icon: Play },
    { label: "個人主頁", icon: User },
  ];
  const shown = (
    showSaved ? posts.filter((i) => saved.includes(i.id)) : posts
  ).filter((i) => (i.title + i.body + i.sender).includes(query));
  return (
    <div className="instagram-ui independent-skin">
      <div className="app-nav ig-nav">
        <button
          aria-label="返回"
          onClick={() => (dm ? setDm(false) : p.onBack())}
        >
          <ChevronLeft size={22} />
        </button>
        <strong>{dm ? "私信" : p.name}</strong>
        <div>
          {p.creator && (
            <button aria-label="新增內容" onClick={p.onAdd}>
              <Plus size={21} />
            </button>
          )}
          <button aria-label="Instagram 私信" onClick={() => setDm(!dm)}>
            <Send size={20} />
          </button>
        </div>
      </div>
      <div className="skin-scroll ig-scroll">
        {dm ? (
          <>
            {messages.map((i) => (
              <button
                key={i.id}
                className="ig-dm-row"
                onClick={() => p.onItem(i)}
              >
                <Avatar name={i.sender} round />
                <div>
                  <strong>{i.sender}</strong>
                  <p>{i.body}</p>
                </div>
              </button>
            ))}
            {!messages.length && <p className="skin-empty">暫無私信</p>}
            {p.creator && (
              <button className="phone-add" onClick={p.onAdd}>
                添加私信
              </button>
            )}
          </>
        ) : tab === "首頁" ? (
          <>
            <div className="ig-stories">
              <button
                className="ig-story"
                onClick={
                  p.creator
                    ? p.onAdd
                    : () => {
                        if (stories[0]) p.onItem(stories[0]);
                      }
                }
                disabled={!p.creator && !stories.length}
              >
                <span>
                  <Avatar name="我" round />
                </span>
                <small>你的快拍</small>
              </button>
              {stories.map((i) => (
                <button
                  key={i.id}
                  className="ig-story"
                  onClick={() => p.onItem(i)}
                >
                  <span>
                    <Avatar name={i.sender} round />
                  </span>
                  <small>{i.sender}</small>
                </button>
              ))}
            </div>
            {posts.map((i) => (
              <article className="ig-post" key={i.id}>
                <div className="ig-post-author">
                  <Avatar name={i.sender} round />
                  <strong>{i.sender}</strong>
                  <button
                    aria-label={`帖子詳情${i.title}`}
                    onClick={() => p.onItem(i)}
                  >
                    <MoreHorizontal size={19} />
                  </button>
                </div>
                <button className="ig-post-media" onClick={() => p.onItem(i)}>
                  <ItemMedia item={i} />
                </button>
                <div className="ig-post-controls">
                  <button
                    aria-label={`喜歡${i.title}`}
                    onClick={() =>
                      setLikes(
                        likes.includes(i.id)
                          ? likes.filter((x) => x !== i.id)
                          : [...likes, i.id],
                      )
                    }
                  >
                    <Heart
                      size={23}
                      fill={likes.includes(i.id) ? "#ed4956" : "none"}
                      color={likes.includes(i.id) ? "#ed4956" : "currentColor"}
                    />
                  </button>
                  <button
                    aria-label={`評論${i.title}`}
                    onClick={() => p.onItem(i)}
                  >
                    <MessageCircle size={22} />
                  </button>
                  <button
                    aria-label={`查看${i.title}`}
                    onClick={() => p.onItem(i)}
                  >
                    <Send size={21} />
                  </button>
                  <button
                    aria-label={`收藏${i.title}`}
                    onClick={() =>
                      setSaved(
                        saved.includes(i.id)
                          ? saved.filter((x) => x !== i.id)
                          : [...saved, i.id],
                      )
                    }
                  >
                    <Bookmark
                      size={22}
                      fill={saved.includes(i.id) ? "currentColor" : "none"}
                    />
                  </button>
                </div>
                <div className="ig-post-caption">
                  <strong>
                    {i.likes + (likes.includes(i.id) ? 1 : 0)} 次贊
                  </strong>
                  <p>
                    <b>{i.sender}</b> {i.body}
                  </p>
                  <button onClick={() => p.onItem(i)}>
                    查看全部 {i.comments.length} 條評論
                  </button>
                  <time>{i.time}</time>
                </div>
              </article>
            ))}
          </>
        ) : tab === "搜索" ? (
          <>
            <label className="ig-search">
              <Search size={15} />
              <input
                value={query}
                aria-label="搜索Instagram"
                placeholder="搜索"
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <div className="ig-explore">
              {shown.map((i) => (
                <button key={i.id} onClick={() => p.onItem(i)}>
                  <ItemMedia item={i} />
                </button>
              ))}
            </div>
          </>
        ) : tab === "Reels" ? (
          <>
            {reels.map((i) => (
              <div className="ig-reel" key={i.id}>
                <ItemMedia item={i} />
                <button onClick={() => p.onItem(i)}>
                  {i.sender} · {i.title}
                </button>
              </div>
            ))}
            {!reels.length && <p className="skin-empty">暫無 Reels</p>}
          </>
        ) : (
          <>
            <div className="ig-profile">
              <Avatar name={posts[0]?.sender ?? "我"} round />
              <div>
                <strong>{posts.length}</strong>
                <small>帖子</small>
              </div>
              <div>
                <strong>0</strong>
                <small>關注者</small>
              </div>
              <div>
                <strong>0</strong>
                <small>正在關注</small>
              </div>
            </div>
            <h3 className="ig-profile-name">{posts[0]?.sender ?? "我"}</h3>
            <div className="ig-profile-tabs">
              <button aria-label="帖子網格" onClick={() => setShowSaved(false)}>
                <Grid size={21} />
              </button>
              <button
                aria-label="已收藏帖子"
                onClick={() => setShowSaved(true)}
              >
                <Bookmark size={21} />
              </button>
              <button
                aria-label="資料內容"
                onClick={() => {
                  const i = p.items.find((i) => i.folder === "個人主頁");
                  if (i) p.onItem(i);
                  else if (p.creator) p.onAdd();
                }}
              >
                <AtSign size={21} />
              </button>
            </div>
            <div className="ig-explore">
              {shown.map((i) => (
                <button key={i.id} onClick={() => p.onItem(i)}>
                  <ItemMedia item={i} />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <nav className="ig-bottom">
        {tabs.map((t) => (
          <button
            key={t.label}
            className={tab === t.label ? "selected" : ""}
            aria-label={`Instagram ${t.label}`}
            onClick={() => {
              setTab(t.label);
              setDm(false);
            }}
          >
            <t.icon size={23} />
          </button>
        ))}
      </nav>
    </div>
  );
}
