import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type PayOrder = {
  title: string;
  amount: number;
  source: string;
  media?: string;
};

export type Bill = PayOrder & {
  id: string;
  time: string;
  status: string;
};

export type PayContextValue = {
  balance: number;
  pending: PayOrder | null;
  bills: Bill[];
  requestPay: (order: PayOrder) => void;
  cancelPay: () => void;
  confirmPay: (password: string) => "ok" | "wrong" | "empty";
};

const PayContext = createContext<PayContextValue>({
  balance: 130000000,
  pending: null,
  bills: [],
  requestPay: () => {},
  cancelPay: () => {},
  confirmPay: () => "wrong",
});

export const usePay = () => useContext(PayContext);

const BALANCE_KEY = "foundphone-pay-balance";
const BILLS_KEY = "foundphone-pay-bills";
export const INITIAL_BALANCE = 130000000;

function readBills(): Bill[] {
  try {
    const raw = localStorage.getItem(BILLS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function PayProvider({
  children,
  passcode,
  onOpenAlipay,
  now,
}: {
  children: ReactNode;
  passcode: string;
  onOpenAlipay: () => void;
  now: () => string;
}) {
  const [balance, setBalance] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(BALANCE_KEY);
      const n = raw === null ? NaN : Number(raw);
      return Number.isFinite(n) ? n : INITIAL_BALANCE;
    } catch {
      return INITIAL_BALANCE;
    }
  });
  const [bills, setBills] = useState<Bill[]>(readBills);
  const [pending, setPending] = useState<PayOrder | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(BALANCE_KEY, String(balance));
    } catch {
      /* 忽略存储失败 */
    }
  }, [balance]);
  useEffect(() => {
    try {
      localStorage.setItem(BILLS_KEY, JSON.stringify(bills));
    } catch {
      /* 忽略存储失败 */
    }
  }, [bills]);

  const value = useMemo<PayContextValue>(
    () => ({
      balance,
      pending,
      bills,
      requestPay: (order) => {
        setPending(order);
        onOpenAlipay();
      },
      cancelPay: () => setPending(null),
      confirmPay: (password) => {
        if (!pending) return "empty";
        if (password !== passcode) return "wrong";
        setBalance((b) => Math.max(0, b - pending.amount));
        setBills((prev) => [
          {
            ...pending,
            id: `pay-${Date.now()}`,
            time: now(),
            status: "支付成功",
          },
          ...prev,
        ]);
        setPending(null);
        return "ok";
      },
    }),
    [balance, pending, bills, passcode, onOpenAlipay, now],
  );

  return <PayContext.Provider value={value}>{children}</PayContext.Provider>;
}
