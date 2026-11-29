import { createContext } from "react";

// 桥接系统键盘输入与当前聊天会话：草稿文本在微信输入栏与系统键盘间共享，
// 发送时 Phone 层据此追加消息；王大爺会话则触发语音来电。
export type ChatBridge = {
  thread: string;
  setThread: (t: string) => void;
  send: (text: string) => void;
  draft: string;
  setDraft: (s: string) => void;
  openKeyboard: () => void;
  closeKeyboard: () => void;
  replayCall: (duration: string) => void;
};

export const ChatBridgeContext = createContext<ChatBridge>({
  thread: "",
  setThread: () => {},
  send: () => {},
  draft: "",
  setDraft: () => {},
  openKeyboard: () => {},
  closeKeyboard: () => {},
  replayCall: () => {},
});
