import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import type { SkinProps } from "../AppSkins";
import "./game-skin.css";

/**
 * 金铲铲之战启动演示：
 * 点进 App 先显示「腾讯游戏发行」画面（P3），
 * 约 2.4 秒后淡入变为「健康游戏忠告」（P2）并停留。
 */
export function GameSkin(p: SkinProps) {
  // 阶段：0=腾讯logo淡入, 1=logo全亮, 2=健康忠告淡入
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const t1 = window.setTimeout(() => setStage(1), 120); // 触发 logo 淡入
    const t2 = window.setTimeout(() => setStage(2), 2600); // 切换到健康忠告
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  return (
    <div className="game-splash independent-skin">
      <div className="app-nav game-nav">
        <button aria-label="返回" onClick={p.onBack}>
          <ChevronLeft size={24} />
        </button>
        <strong />
        <span />
      </div>
      <div className="game-stage">
        {/* P3：腾讯游戏发行（先显示） */}
        <img
          className={`game-frame game-tencent ${stage >= 1 ? "is-visible" : ""} ${stage >= 2 ? "is-fading" : ""}`}
          src="./images/game/splash-tencent.jpg"
          alt="腾讯游戏发行"
          draggable={false}
        />
        {/* P2：健康游戏忠告（后淡入） */}
        <img
          className={`game-frame game-health ${stage >= 2 ? "is-visible" : ""}`}
          src="./images/game/health-warning.jpg"
          alt="健康游戏忠告"
          draggable={false}
        />
      </div>
    </div>
  );
}
