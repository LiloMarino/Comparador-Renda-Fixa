import { addMonths, businessOnOrBefore, type Day } from "@/lib/business-days";
import { Application, type InvestmentTerms } from "@/lib/fixed-income";
import { solve } from "@/lib/solve";
import { schedule, type Installment, type PaymentChoice } from "@/features/installments/lib/purchase";

/*
 * Adiantar parcelas com o desconto do banco. O banco desconta a parcela adiantada pela
 * taxa mensal composta pelos meses de antecedência, contados em faturas: a parcela que
 * cai `i` faturas depois da atual sai por `parcela / (1 + taxa)^i`. A parcela da fatura
 * atual já fechou e é paga cheia.
 */

const MONTH_DAYS = 365 / 12;

/** `amount` pago `months` meses antes do vencimento, com a taxa em % ao mês. */
export function discounted(amount: number, monthlyRate: number, months: number): number {
  return amount / Math.pow(1 + monthlyRate / 100, months);
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Uma parcela adiantada logo depois da compra. A primeira cai na fatura atual: zero
 * meses de antecedência, paga cheia. */
export type AdvancedInstallment = {
  installment: Installment;
  monthsAhead: number;
  paid: number;
  discount: number;
};

/** `breakEvenDiscount` em fração: o desconto à vista que empata com parcelar e adiantar.
 * `winner` é `installments` quando parcelar e adiantar sai mais barato. */
export type CashOrAdvance = {
  price: number;
  cashPrice: number;
  installments: AdvancedInstallment[];
  advancedTotal: number;
  saved: number;
  difference: number;
  breakEvenDiscount: number;
  winner: PaymentChoice | null;
};

/** Parcelar o preço cheio e adiantar tudo logo em seguida, contra pagar à vista. Cada
 * parcela adiantada sai arredondada ao centavo, como o banco cobra. `cashDiscount` em %,
 * `monthlyRate` em % ao mês. */
export function cashOrAdvance(input: {
  price: number;
  count: number;
  firstDue: Day;
  cashDiscount: number;
  monthlyRate: number;
}): CashOrAdvance {
  const advanced = schedule(input.price, input.count, input.firstDue).map(
    (installment, months) => {
      const paid = roundCents(discounted(installment.amount, input.monthlyRate, months));
      return { installment, monthsAhead: months, paid, discount: installment.amount - paid };
    },
  );
  const total = roundCents(sum(advanced.map((item) => item.paid)));
  const cashPrice = input.price * (1 - input.cashDiscount / 100);
  let winner: PaymentChoice | null = null;
  if (Math.abs(cashPrice - total) >= 0.005) winner = cashPrice < total ? "cash" : "installments";
  return {
    price: input.price,
    cashPrice,
    installments: advanced,
    advancedTotal: total,
    saved: input.price - total,
    difference: Math.abs(cashPrice - total),
    breakEvenDiscount: 1 - total / input.price,
    winner,
  };
}

/**
 * A taxa, em % ao mês, com que o banco chega a `discount`: o desconto, em R$, para
 * adiantar de uma vez todas as parcelas menos a da fatura atual. Lança um erro com a
 * mensagem para o usuário quando o valor não fecha.
 */
export function impliedRate(amount: number, count: number, discount: number): number {
  const face = amount * (count - 1);
  if (count < 2) throw new Error("Só falta a parcela da fatura atual: não há o que adiantar.");
  if (discount < 0) throw new Error("O desconto do banco não pode ser negativo.");
  if (discount > face / 2) {
    throw new Error(
      "O desconto passa da metade das parcelas que dá para adiantar: confira se o número é o desconto, e não o total a pagar.",
    );
  }
  const bankTotal = face - discount;
  const gap = (rate: number) => {
    let paid = 0;
    for (let months = 1; months < count; months += 1) paid += discounted(amount, rate, months);
    return bankTotal - paid;
  };
  const rate = solve(gap, 0, 10, 1e-12);
  if (rate === null) throw new Error("Nenhuma taxa chega ao valor do banco.");
  return rate;
}

/** Uma parcela que dá para adiantar, a `position` faturas da atual. `invested` é o que
 * precisaria estar aplicado hoje para virar a parcela, líquida de IR e IOF, no último dia
 * útil até o vencimento. */
export type AdvanceOrKeep = {
  position: number;
  installment: Installment;
  paidToday: number;
  invested: number;
  discount: number;
  earnings: number;
  advanceWins: boolean;
  /** O rendimento líquido em % ao mês corrido, de hoje até o resgate. */
  earningsRate: number;
};

export type AdvancePlan = {
  current: Installment;
  monthlyRate: number;
  installments: AdvanceOrKeep[];
  recommended: number[];
};

/** `count` parcelas de `amount`, a primeira na fatura atual, vencendo em `nextDue`; o
 * dinheiro é aplicado em `start`. */
export function advanceOrKeep(input: {
  amount: number;
  count: number;
  nextDue: Day;
  start: Day;
  monthlyRate: number;
  terms: InvestmentTerms;
  cdi: number;
}): AdvancePlan {
  const dues = Array.from({ length: input.count }, (_, months) => addMonths(input.nextDue, months));
  const last = Math.max(input.start, businessOnOrBefore(dues[dues.length - 1]));
  const application = new Application(input.terms, input.start, last, input.cdi);

  const installments = dues.slice(1).map((due, index): AdvanceOrKeep => {
    const position = index + 1;
    const day = Math.max(input.start, businessOnOrBefore(due));
    const invested = application.grossForNet(input.amount, day) / application.factor(day);
    const paidToday = discounted(input.amount, input.monthlyRate, position);
    const discount = input.amount - paidToday;
    const earnings = input.amount - invested;
    const days = day - input.start;
    return {
      position,
      installment: { dueDate: due, amount: input.amount },
      paidToday,
      invested,
      discount,
      earnings,
      advanceWins: discount > earnings,
      earningsRate:
        days === 0 ? 0 : (Math.pow(input.amount / invested, MONTH_DAYS / days) - 1) * 100,
    };
  });
  return {
    current: { dueDate: dues[0], amount: input.amount },
    monthlyRate: input.monthlyRate,
    installments,
    recommended: installments.filter((item) => item.advanceWins).map((item) => item.position),
  };
}
