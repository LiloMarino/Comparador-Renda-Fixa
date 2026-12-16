import { Hint } from "@/components/hint";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatDate, formatPercent, formatPercentNumber } from "@/lib/format";
import { toDate, today } from "@/lib/business-days";
import { useCdi } from "@/hooks/use-settings-store";
import { parseLocaleNumber } from "@/lib/parse";
import { BreakEvenChart } from "@/features/installments/components/break-even-chart";
import {
  CountField,
  DateField,
  InvestmentFields,
  MoneyField,
  PercentField,
} from "@/features/installments/components/fields";
import { RemainingChart } from "@/features/installments/components/remaining-chart";
import { Metric, VerdictCard } from "@/features/installments/components/verdict-card";
import { useInstallmentsStore } from "@/features/installments/hooks/use-installments-store";
import {
  breakEvenDiscountHint,
  breakEvenRatesHint,
  cashLeftoverHint,
  curveHint,
  installmentsLeftoverHint,
  investmentHint,
  scheduleHint,
} from "@/features/installments/lib/hints";
import {
  parseCount,
  parseDue,
  parseInvestment,
  parsePositive,
} from "@/features/installments/lib/parse-input";
import {
  simulatePurchase,
  type PurchaseSimulation,
} from "@/features/installments/lib/purchase";

function Verdict({
  simulation,
  discount,
}: {
  simulation: PurchaseSimulation;
  discount: number | null;
}) {
  const breakEven = formatPercent(simulation.breakEvenDiscount);
  const title =
    simulation.winner && simulation.difference !== null
      ? `${simulation.winner === "cash" ? "Pagar à vista" : "Parcelar"} termina com ${formatCurrency(simulation.difference)} a mais`
      : discount !== null
        ? "Os dois caminhos empatam"
        : `Peça pelo menos ${breakEven} de desconto para pagar à vista`;
  const text =
    discount === null
      ? "Sem o desconto à vista, a conta mostra só o desconto que empata com parcelar."
      : simulation.winner === "installments"
        ? `O desconto de ${formatPercentNumber(discount)} não paga o que o dinheiro rende até a última parcela. O desconto que empata é ${breakEven}.`
        : `O desconto de ${formatPercentNumber(discount)} rende mais do que deixar o dinheiro aplicado. O desconto que empata é ${breakEven}.`;

  return (
    <VerdictCard title={title} text={text}>
      <Metric
        label="Sobra parcelando"
        hint={installmentsLeftoverHint}
        value={formatCurrency(simulation.installmentsLeftover)}
        tone={simulation.winner === "installments" ? "gain" : undefined}
      />
      <Metric
        label="Sobra à vista"
        hint={cashLeftoverHint}
        value={simulation.cashLeftover !== null && formatCurrency(simulation.cashLeftover)}
        tone={simulation.winner === "cash" ? "gain" : undefined}
      />
      <Metric label="Total das parcelas" value={formatCurrency(simulation.total)} />
      <Metric
        label="À vista"
        value={simulation.cashPrice !== null && formatCurrency(simulation.cashPrice)}
      />
    </VerdictCard>
  );
}

function BreakEvenRates({
  simulation,
  discount,
}: {
  simulation: PurchaseSimulation;
  discount: number | null;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {discount === null || !simulation.breakEvenRates ? (
            "Que investimento vence o desconto"
          ) : (
            <Hint hint={breakEvenRatesHint}>
              Que investimento vence o desconto de {formatPercentNumber(discount)}
            </Hint>
          )}
        </CardTitle>
        <CardDescription>
          {discount === null
            ? "Informe o desconto à vista para ver quanto um investimento precisa render para parcelar vencer."
            : "Achando um investimento que renda mais que isto, parcelar vence o desconto; rendendo menos, pagar à vista vence."}
        </CardDescription>
      </CardHeader>
      {simulation.breakEvenRates && (
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Investimento</TableHead>
                <TableHead className="text-right">Taxa que empata</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {simulation.breakEvenRates.map((rate) => (
                <TableRow key={rate.label}>
                  <TableCell>{rate.label}</TableCell>
                  <TableCell className="text-right">
                    {rate.rate === null ? "Nenhuma" : rate.format(rate.rate)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      )}
    </Card>
  );
}

function Schedule({ simulation }: { simulation: PurchaseSimulation }) {
  // O IOF só aparece quando alguma parcela cai nos primeiros 30 dias da aplicação
  const withIof = simulation.withdrawals.some((withdrawal) => withdrawal.redemption.iof >= 0.005);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Hint hint={scheduleHint}>Parcela a parcela</Hint>
        </CardTitle>
        <CardDescription>
          Cada parcela sai do investimento no último dia útil até o vencimento, já com o IR.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="flex flex-col gap-2">
          <RemainingChart simulation={simulation} />
          <span className="text-xs text-muted-foreground">
            O que fica aplicado depois de cada parcela. A última barra é a sobra.
          </span>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vencimento</TableHead>
              <TableHead className="text-right">Parcela</TableHead>
              <TableHead className="text-right">Resgate bruto</TableHead>
              <TableHead className="text-right">IR</TableHead>
              {withIof && <TableHead className="text-right">IOF</TableHead>}
              <TableHead className="text-right">Fica aplicado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {simulation.withdrawals.map((withdrawal) => (
              <TableRow key={withdrawal.installment.dueDate}>
                <TableCell>{formatDate(toDate(withdrawal.installment.dueDate))}</TableCell>
                <TableCell className="text-right">
                  {formatCurrency(withdrawal.installment.amount)}
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(withdrawal.redemption.gross)}
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(withdrawal.redemption.incomeTax)}
                </TableCell>
                {withIof && (
                  <TableCell className="text-right">
                    {formatCurrency(withdrawal.redemption.iof)}
                  </TableCell>
                )}
                <TableCell className="text-right">{formatCurrency(withdrawal.remaining)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

/** À vista com desconto contra parcelar deixando o dinheiro aplicado. */
export function PurchaseTab() {
  const input = useInstallmentsStore((state) => state.purchase);
  const setPurchase = useInstallmentsStore((state) => state.setPurchase);
  const cdi = useCdi();

  const amount = parsePositive(input.price);
  const installments = parseCount(input.installments);
  const firstDue = parseDue(input.firstDue);
  const terms = parseInvestment(input.investment);
  const discountValue = input.discount.trim() ? parseLocaleNumber(input.discount) : null;
  const discountError =
    discountValue !== null && (discountValue <= 0 || discountValue >= 100)
      ? "Entre 0 e 100%."
      : null;
  const start = today();
  const dueError = firstDue !== null && firstDue < start ? "Não pode ser antes de hoje." : null;

  const simulation =
    amount && installments && firstDue !== null && terms && !discountError && !dueError
      ? simulatePurchase(
          { amount, installments, start, firstDue, discount: discountValue },
          terms,
          cdi,
        )
      : null;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MoneyField
              id="purchase-price"
              label="Valor da compra"
              value={input.price}
              onChange={(price) => setPurchase({ price })}
            />
            <CountField
              id="purchase-installments"
              label="Parcelas sem juros"
              value={input.installments}
              onChange={(value) => setPurchase({ installments: value })}
              error={installments === null && input.installments ? "De 1 a 60." : null}
            />
            <DateField
              id="purchase-first-due"
              label="1ª parcela vence em"
              value={input.firstDue}
              onChange={(value) => setPurchase({ firstDue: value })}
              error={dueError}
            />
            <PercentField
              id="purchase-discount"
              label="Desconto à vista"
              optional
              value={input.discount}
              onChange={(value) => setPurchase({ discount: value })}
              error={discountError}
            />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">
              <Hint hint={investmentHint}>Enquanto isso, o dinheiro fica em</Hint>
            </span>
            <InvestmentFields
              id="purchase-investment"
              value={input.investment}
              onChange={(investment) => setPurchase({ investment })}
            />
          </div>
        </CardContent>
      </Card>

      {!simulation ? (
        <p className="text-sm text-muted-foreground">
          Preencha o valor, as parcelas e a taxa do investimento para ver a conta.
        </p>
      ) : (
        <>
          <Verdict simulation={simulation} discount={discountValue} />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>
                  <Hint hint={curveHint}>Que desconto pedir</Hint>
                </CardTitle>
                <CardDescription>
                  Com {installments} parcelas, peça pelo menos{" "}
                  <Hint hint={breakEvenDiscountHint}>
                    <b className="text-foreground tabular-nums">
                      {formatPercent(simulation.breakEvenDiscount)}
                    </b>
                  </Hint>{" "}
                  de desconto para pagar à vista valer a pena.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                <BreakEvenChart
                  simulation={simulation}
                  installments={installments ?? 1}
                  discount={discountValue}
                />
                <span className="text-xs text-muted-foreground">
                  Por número de parcelas. Acima da curva, pagar à vista vence; abaixo, parcelar.
                </span>
              </CardContent>
            </Card>
            <BreakEvenRates simulation={simulation} discount={discountValue} />
          </div>
          <Schedule simulation={simulation} />
        </>
      )}
    </div>
  );
}
