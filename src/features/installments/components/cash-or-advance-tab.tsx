import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toDate } from "@/lib/business-days";
import { formatCurrency, formatDate, formatPercent, formatPercentNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  CashDiscountField,
  CountField,
  DateField,
  MoneyField,
  PercentField,
} from "@/features/installments/components/fields";
import { Metric, VerdictCard } from "@/features/installments/components/verdict-card";
import { useInstallmentsStore } from "@/features/installments/hooks/use-installments-store";
import { cashOrAdvance, type CashOrAdvance } from "@/features/installments/lib/early-payment";
import { bankRateHint, cashBreakEvenHint } from "@/features/installments/lib/hints";
import {
  discountNote,
  parseCashDiscount,
  parseCount,
  parseDue,
  parsePositive,
} from "@/features/installments/lib/parse-input";

function Verdict({ result, discount, count }: { result: CashOrAdvance; discount: number; count: number }) {
  const breakEven = formatPercent(result.breakEvenDiscount);
  const advanced = count - 1;
  const title =
    result.winner === "installments"
      ? `Parcelar e adiantar sai ${formatCurrency(result.difference)} mais barato`
      : result.winner === "cash"
        ? `À vista sai ${formatCurrency(result.difference)} mais barato`
        : "Os dois caminhos saem pelo mesmo valor";
  const text =
    result.winner === "installments"
      ? `O banco desconta as ${advanced} parcelas adiantadas e o total fica abaixo do preço à vista. Só compensa pagar à vista com mais de ${breakEven} de desconto.`
      : `O desconto à vista é maior que o desconto do banco para adiantar. Parcelar e adiantar só venceria com desconto à vista abaixo de ${breakEven}.`;

  return (
    <VerdictCard title={title} text={text}>
      <Metric
        label="À vista"
        value={formatCurrency(result.cashPrice)}
        tone={result.winner === "cash" ? "gain" : undefined}
        detail={`${formatPercentNumber(discount)} de desconto sobre ${formatCurrency(result.price)}`}
      />
      <Metric
        label="Parcelar e adiantar"
        value={formatCurrency(result.advancedTotal)}
        tone={result.winner === "installments" ? "gain" : undefined}
        detail={
          advanced === 0 ? "só a parcela da fatura atual" : `1ª parcela cheia + ${advanced} adiantadas`
        }
      />
      <Metric
        label="Desconto à vista que empata"
        hint={cashBreakEvenHint}
        value={breakEven}
        detail="abaixo disso, parcelar e adiantar vence"
      />
    </VerdictCard>
  );
}

/** Os três preços lado a lado, na escala do preço cheio. */
function PathBars({ result }: { result: CashOrAdvance }) {
  const bars = [
    { label: "Preço cheio, parcelado", value: result.price, best: false },
    { label: "À vista", value: result.cashPrice, best: result.winner === "cash" },
    { label: "Parcelar e adiantar", value: result.advancedTotal, best: result.winner === "installments" },
  ];
  return (
    <div className="flex flex-col gap-3">
      {bars.map((bar) => (
        <div
          key={bar.label}
          className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_7.5rem] items-center gap-3 text-sm"
        >
          <span className="text-muted-foreground">{bar.label}</span>
          <span className="h-5 overflow-hidden rounded bg-muted">
            <span
              className={cn("block h-full rounded", bar.best ? "bg-primary" : "bg-chart-1/45")}
              style={{ width: `${Math.max(0, (bar.value / result.price) * 100)}%` }}
            />
          </span>
          <span className={cn("text-right font-medium tabular-nums", bar.best && "text-primary")}>
            {formatCurrency(bar.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

function Breakdown({ result }: { result: CashOrAdvance }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quanto sai cada caminho</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <PathBars result={result} />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Parcela</TableHead>
              <TableHead>Vencimento</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead className="text-right">Meses adiantados</TableHead>
              <TableHead className="text-right">Paga ao adiantar</TableHead>
              <TableHead className="text-right">Desconto</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.installments.map((row) => (
              <TableRow key={row.installment.dueDate}>
                <TableCell>{row.monthsAhead + 1}ª</TableCell>
                <TableCell>{formatDate(toDate(row.installment.dueDate))}</TableCell>
                <TableCell className="text-right">{formatCurrency(row.installment.amount)}</TableCell>
                <TableCell
                  className={cn("text-right", row.monthsAhead === 0 && "text-muted-foreground")}
                >
                  {row.monthsAhead === 0 ? "fatura atual" : row.monthsAhead}
                </TableCell>
                <TableCell className="text-right">{formatCurrency(row.paid)}</TableCell>
                <TableCell className="text-right">
                  {row.monthsAhead === 0 ? "—" : formatCurrency(row.discount)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Total</TableCell>
              <TableCell />
              <TableCell className="text-right">{formatCurrency(result.price)}</TableCell>
              <TableCell />
              <TableCell className="text-right">{formatCurrency(result.advancedTotal)}</TableCell>
              <TableCell className="text-right text-primary">{formatCurrency(result.saved)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
    </Card>
  );
}

/** Parcelar o preço cheio e adiantar logo em seguida, contra pagar à vista. */
export function CashOrAdvanceTab() {
  const input = useInstallmentsStore((state) => state.cashOrAdvance);
  const set = useInstallmentsStore((state) => state.setCashOrAdvance);

  const price = parsePositive(input.price);
  const count = parseCount(input.installments);
  const firstDue = parseDue(input.firstDue);
  const { value: discountValue, error: discountError } = parseCashDiscount(
    input.discount,
    input.discountMode,
    price,
  );
  const discount = discountValue ?? 0;
  const bankRate = parsePositive(input.bankRate);

  const result =
    price && count && firstDue !== null && discount > 0 && !discountError && bankRate
      ? cashOrAdvance({ price, count, firstDue, cashDiscount: discount, monthlyRate: bankRate })
      : null;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardDescription>
            Compare pagar à vista com parcelar o preço cheio e adiantar as parcelas no app do banco
            logo em seguida.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <MoneyField
            id="cash-price"
            label="Preço cheio"
            value={input.price}
            onChange={(value) => set({ price: value })}
          />
          <CountField
            id="cash-installments"
            label="Parcelas"
            value={input.installments}
            onChange={(value) => set({ installments: value })}
            error={count === null && input.installments ? "De 1 a 60." : null}
          />
          <DateField
            id="cash-first-due"
            label="1ª parcela vence em"
            value={input.firstDue}
            onChange={(value) => set({ firstDue: value })}
          />
          <CashDiscountField
            id="cash-discount"
            mode={input.discountMode}
            value={input.discount}
            onChange={set}
            error={discountError}
            note={discountNote(input.discountMode, discountValue, price)}
          />
          <PercentField
            id="cash-bank-rate"
            label="Desconto do banco"
            hint={bankRateHint}
            unit="% a.m."
            value={input.bankRate}
            onChange={(value) => set({ bankRate: value })}
          />
        </CardContent>
      </Card>
      {!result || count === null ? (
        <p className="text-sm text-muted-foreground">
          Preencha o preço, as parcelas, o desconto à vista e a taxa do banco para ver a conta.
        </p>
      ) : (
        <>
          <Verdict result={result} discount={discount} count={count} />
          <Breakdown result={result} />
        </>
      )}
    </div>
  );
}
