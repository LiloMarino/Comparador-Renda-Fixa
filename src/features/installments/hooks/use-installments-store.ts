import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { InvestmentType, YieldType } from "@/lib/enum";

/** Os campos como o usuário digitou, com máscara: as contas leem e validam na hora. */
export type InvestmentInput = {
  investmentType: InvestmentType;
  yieldType: YieldType;
  rate: string;
};

/** Como o desconto à vista foi informado: em % ou pelo preço à vista em R$. Ausente em
 * dados salvos antes da opção, que valem como %. */
export type DiscountMode = "percent" | "price";

export type PurchaseInput = {
  price: string;
  installments: string;
  firstDue: string;
  discount: string;
  discountMode?: DiscountMode;
  investment: InvestmentInput;
};

export type CashOrAdvanceInput = {
  price: string;
  installments: string;
  firstDue: string;
  discount: string;
  discountMode?: DiscountMode;
  bankRate: string;
};

export type BankMode = "rate" | "amount";

export type AdvanceInput = {
  amount: string;
  installments: string;
  nextDue: string;
  bankMode: BankMode;
  bankValue: string;
  investment: InvestmentInput;
  /** As posições marcadas para adiantar; nulo volta à escolha das que o desconto vence. */
  chosen: number[] | null;
};

type InstallmentsState = {
  purchase: PurchaseInput;
  cashOrAdvance: CashOrAdvanceInput;
  advance: AdvanceInput;
  setPurchase: (patch: Partial<PurchaseInput>) => void;
  setCashOrAdvance: (patch: Partial<CashOrAdvanceInput>) => void;
  setAdvance: (patch: Partial<AdvanceInput>) => void;
};

// O investimento mais comum é o ponto de partida
const DEFAULT_INVESTMENT: InvestmentInput = { investmentType: "CDB", yieldType: "pos", rate: "100" };

export const useInstallmentsStore = create<InstallmentsState>()(
  persist(
    (set) => ({
      purchase: { price: "", installments: "10", firstDue: "", discount: "", investment: DEFAULT_INVESTMENT },
      cashOrAdvance: { price: "", installments: "12", firstDue: "", discount: "", bankRate: "" },
      advance: {
        amount: "",
        installments: "12",
        nextDue: "",
        bankMode: "rate",
        bankValue: "",
        investment: DEFAULT_INVESTMENT,
        chosen: null,
      },
      setPurchase: (patch) => set((state) => ({ purchase: { ...state.purchase, ...patch } })),
      setCashOrAdvance: (patch) =>
        set((state) => ({ cashOrAdvance: { ...state.cashOrAdvance, ...patch } })),
      // Uma conta nova volta à escolha das parcelas em que o desconto vence
      setAdvance: (patch) =>
        set((state) => ({
          advance: { ...state.advance, chosen: null, ...patch },
        })),
    }),
    { name: "comparador-renda-fixa::installments", version: 1 },
  ),
);
