import { useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";
import "./image-viewer.css";

export function ImageViewer({
  images,
  index,
  setIndex,
  onClose,
  showBack = false,
}: {
  images: string[];
  index: number;
  setIndex: (i: number) => void;
  /** 聊天场景顯示返回鍵；朋友圈大圖沿用「點擊任意處關閉」 */
  showBack?: boolean;
  /** 保留这些可選參數以兼容既有呼叫點；簡化版查看器不再顯示任何額外 UI */
  sender?: string;
  avatar?: string;
  owner?: string;
  reposts?: string;
  comments?: string;
  likes?: string;
  onClose: () => void;
}) {
  const touch = useRef<{ x: number; y: number; id: number } | null>(null);
  const endTouch = () => {
    touch.current = null;
  };
  const [closing, setClosing] = useState(false);
  // 延遲卸載：避免 touchend 後的合成 click 穿透到底層圖片、又把查看器打開
  const requestClose = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onClose, 320);
  };
  const go = (d: number) => {
    const n = images.length;
    if (n) setIndex((index + d + n) % n);
  };
  return (
    <div
      className={"image-viewer" + (closing ? " is-closing" : "")}
      role="dialog"
      aria-label="查看圖片"
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      {showBack && (
        <button
          className="image-viewer-back"
          aria-label="返回"
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            requestClose();
          }}
        >
          <ChevronLeft size={28} strokeWidth={2.4} />
        </button>
      )}
      <div
        className="image-viewer-stage"
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          touch.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        }}
        onPointerCancel={endTouch}
        onPointerLeave={endTouch}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
        }}
        onPointerUp={(e) => {
          const start = touch.current;
          touch.current = null;
          if (!start || start.id !== e.pointerId) return;
          const dx = e.clientX - start.x,
            dy = e.clientY - start.y,
            absX = Math.abs(dx),
            absY = Math.abs(dy);
          if (absX > 55 && absX > absY * 1.5) {
            go(dx < 0 ? 1 : -1);
          } else if (absX < 14 && absY < 14) {
            requestClose();
          }
        }}
      >
        <img
          className="image-viewer-img"
          alt={`圖片 ${index + 1}`}
          src={images[index]}
          draggable={false}
        />
      </div>
    </div>
  );
}
