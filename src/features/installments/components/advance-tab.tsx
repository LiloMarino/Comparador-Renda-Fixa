import { Hint } from "@/components/hint";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCdi } from "@/hooks/use-settings-store";
import { toDate, today } from "@/lib/business-days";
import { formatCurrency, formatDate, formatPercentNumber } from "@/lib/format";
import { parseLocaleNumber } from "@/lib/parse";
import { cn } from "@/lib/utils";
import { AdvanceChart } from "@/features/installments/components/advance-chart";
import {
  CountField,
  DateField,
  InvestmentFields,
  MoneyField,
  PercentField,
} from "@/features/installments/components/fields";
import { Metric, VerdictCard } from "@/features/installments/components/verdict-card";
import {
  useInstallmentsStore,
  type BankMode,
} from "@/features/installments/hooks/use-installments-store";
import {
  advanceOrKeep,
  impliedRate,
  type AdvancePlan,
} from "@/features/installments/lib/early-payment";
import {
  bankAmountHint,
  bankDiscountHint,
  bankRateHint,
  earningsHint,
  investmentHint,
} from "@/features/installments/lib/hints";
import {
  parseCount,
  parseDue,
  parseInvestment,
  parsePositive,
} from "@/features/installments/lib/parse-input";

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

type Totals = { count: number; face: number; paidToday: number; discount: number; earnings: number };

function totalsOf(plan: AdvancePlan, selected: number[]): Totals {
  const rows = plan.installments.filter((row) => selected.includes(row.position));
  const sum = (pick: (row: (typeof rows)[number]) => number) =>
    rows.reduce((total, row) => total + pick(row), 0);
  return {
    count: rows.length,
    face: sum((row) => row.installment.amount),
    paidToday: sum((row) => row.paidToday),
    discount: sum((row) => row.discount),
    earnings: sum((row) => row.earnings),
  };
}

function Verdict({
  plan,
  totals,
  bankMode,
  investmentType,
}: {
  plan: AdvancePlan;
  totals: Totals;
  bankMode: BankMode;
  investmentType: string;
}) {
  const difference = totals.discount - totals.earnings;
  const sign = Math.abs(difference) < 0.005 ? 0 : Math.sign(difference);
  const gap = formatCurrency(Math.abs(difference));
  const marked = plural(totals.count, "parcela marcada", "parcelas marcadas");
  const title =
    plan.installments.length === 0
      ? "Só falta a parcela da fatura atual"
      : totals.count === 0
        ? plan.recommended.length === 0
          ? "Deixar aplicado vence em todas as parcelas"
          : "Nenhuma parcela marcada"
        : sign > 0
          ? `Adiantar ${totals.count === 1 ? "a parcela marcada" : `as ${marked}`} vence por ${gap}`
          : sign < 0
            ? `Deixar aplicado vence por ${gap}`
            : "Adiantar e deixar aplicado empatam";

  const rate = `${formatPercentNumber(plan.monthlyRate)} ao mês`;
  const bank =
    bankMode === "rate" ? `O banco desconta ${rate}` : `Pelo desconto que o banco dá, a taxa é de ${rate}`;
  const rates = plan.installments.map((row) => row.earningsRate).filter((value) => value > 0);
  const low = rates.length ? formatPercentNumber(Math.min(...rates)) : null;
  const high = rates.length ? formatPercentNumber(Math.max(...rates)) : null;
  const earnings =
    low && high
      ? `; o ${investmentType} rende cerca de ${low === high ? low : `${low} a ${high}`} ao mês, já sem o IR`
      : "";
  const hint =
    totals.count === 0 && plan.recommended.length > 0
      ? ` O desconto vence o rendimento em ${plural(plan.recommended.length, "parcela", "parcelas")}: marque na tabela as que quer adiantar.`
      : "";

  return (
    <VerdictCard
      title={title}
      text={`${bank}${earnings}. A próxima parcela, da fatura atual, não entra.${hint}`}
    >
      <Metric
        label="Paga hoje adiantando"
        value={formatCurrency(totals.paidToday)}
        detail={`${plural(totals.count, "parcela que soma", "parcelas que somam")} ${formatCurrency(totals.face)}`}
      />
      <Metric
        label="Desconto do banco"
        hint={bankDiscountHint}
        tone="gain"
        value={formatCurrency(totals.discount)}
        detail="confira com o desconto que o app do banco mostra"
      />
      <Metric
        label="Rendimento se deixar aplicado"
        hint={earningsHint}
        value={formatCurrency(totals.earnings)}
        detail="líquido de IR, até cada vencimento"
      />
      <Metric
        label="Diferença"
        tone={sign > 0 ? "gain" : sign < 0 ? "loss" : undefined}
        value={`${sign > 0 ? "+" : sign < 0 ? "−" : ""}${gap}`}
        detail={
          sign < 0
            ? "a favor de deixar aplicado"
            : sign > 0
              ? "a favor de adiantar"
              : totals.count === 0
                ? "nenhuma parcela marcada"
                : "empate"
        }
      />
    </VerdictCard>
  );
}

function InstallmentsTable({
  plan,
  selected,
  totals,
  onToggle,
}: {
  plan: AdvancePlan;
  selected: number[];
  totals: Totals;
  onToggle: (position: number, checked: boolean) => void;
}) {
  const muted = "text-right text-muted-foreground";
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-7" />
          <TableHead>Vencimento</TableHead>
          <TableHead className="text-right">Parcela</TableHead>
          <TableHead className="text-right">Paga hoje</TableHead>
          <TableHead className="text-right">Desconto</TableHead>
          <TableHead className="text-right">Rendimento</TableHead>
          <TableHead>Melhor</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>
            <Checkbox
              checked={false}
              disabled
              aria-label={`A parcela de ${formatDate(toDate(plan.current.dueDate))} está na fatura atual`}
            />
          </TableCell>
          <TableCell>{formatDate(toDate(plan.current.dueDate))}</TableCell>
          <TableCell className="text-right">{formatCurrency(plan.current.amount)}</TableCell>
          <TableCell className={muted}>fatura atual</TableCell>
          <TableCell className={muted}>—</TableCell>
          <TableCell className={muted}>—</TableCell>
          <TableCell>
            <Badge variant="outline">Sem desconto</Badge>
          </TableCell>
        </TableRow>
        {plan.installments.map((row) => (
          <TableRow key={row.position}>
            <TableCell>
              <Checkbox
                checked={selected.includes(row.position)}
                onCheckedChange={(checked) => onToggle(row.position, checked === true)}
                aria-label={`Adiantar a parcela de ${formatDate(toDate(row.installment.dueDate))}`}
              />
            </TableCell>
            <TableCell>{formatDate(toDate(row.installment.dueDate))}</TableCell>
            <TableCell className="text-right">{formatCurrency(row.installment.amount)}</TableCell>
            <TableCell className="text-right">{formatCurrency(row.paidToday)}</TableCell>
            <TableCell className={cn("text-right", row.advanceWins && "text-primary")}>
              {formatCurrency(row.discount)}
            </TableCell>
            <TableCell className="text-right">{formatCurrency(row.earnings)}</TableCell>
            <TableCell>
              {row.advanceWins ? (
                <Badge>Adiantar</Badge>
              ) : (
                <Badge variant="outline">Deixar aplicado</Badge>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell />
          <TableCell>{plural(totals.count, "marcada", "marcadas")}</TableCell>
          <TableCell className="text-right">{formatCurrency(totals.face)}</TableCell>
          <TableCell className="text-right">{formatCurrency(totals.paidToday)}</TableCell>
          <TableCell className="text-right text-primary">{formatCurrency(totals.discount)}</TableCell>
          <TableCell className="text-right">{formatCurrency(totals.earnings)}</TableCell>
          <TableCell />
        </TableRow>
      </TableFooter>
    </Table>
  );
}

/** Adiantar as parcelas que faltam com o desconto do banco, contra deixar o dinheiro
 * aplicado até cada vencimento. */
export function AdvanceTab() {
  const input = useInstallmentsStore((state) => state.advance);
  const set = useInstallmentsStore((state) => state.setAdvance);
  const cdi = useCdi();

  const amount = parsePositive(input.amount);
  const count = parseCount(input.installments);
  const nextDue = parseDue(input.nextDue);
  const terms = parseInvestment(input.investment);
  const start = today();
  const dueError = nextDue !== null && nextDue < start ? "Não pode ser antes de hoje." : null;

  let bankError: string | null = null;
  let monthlyRate: number | null = null;
  if (input.bankMode === "rate") {
    monthlyRate = parsePositive(input.bankValue);
  } else if (input.bankValue && amount && count) {
    try {
      monthlyRate = impliedRate(amount, count, parseLocaleNumber(input.bankValue));
    } catch (error) {
      bankError = error instanceof Error ? error.message : "Valor inválido.";
    }
  }

  const plan =
    amount && count && nextDue !== null && !dueError && terms && monthlyRate !== null
      ? advanceOrKeep({ amount, count, nextDue, start, monthlyRate, terms, cdi })
      : null;
  // Sem escolha do usuário, ficam marcadas as que o desconto vence
  const selected = input.chosen ?? plan?.recommended ?? [];
  const totals = plan ? totalsOf(plan, selected) : null;

  const toggle = (position: number, checked: boolean) => {
    const next = checked
      ? [...selected, position].sort((a, b) => a - b)
      : selected.filter((item) => item !== position);
    set({ chosen: next });
  };

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardDescription>
            Para uma compra já parcelada: vale adiantar as parcelas que faltam com o desconto do
            banco, ou deixar o dinheiro aplicado até cada vencimento?
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MoneyField
              id="advance-amount"
              label="Valor da parcela"
              value={input.amount}
              onChange={(value) => set({ amount: value })}
            />
            <CountField
              id="advance-installments"
              label="Parcelas que faltam"
              hint="Contando a da fatura atual, que já fechou e não se adianta."
              value={input.installments}
              onChange={(value) => set({ installments: value })}
              error={count === null && input.installments ? "De 1 a 60." : null}
            />
            <DateField
              id="advance-next-due"
              label="Próxima parcela vence em"
              value={input.nextDue}
              onChange={(value) => set({ nextDue: value })}
              error={dueError}
            />
            <div className="flex flex-col gap-2">
              <Tabs
                value={input.bankMode}
                onValueChange={(mode) => set({ bankMode: mode as BankMode, bankValue: "" })}
              >
                <TabsList className="h-7">
                  <TabsTrigger value="rate" className="text-xs">
                    Taxa ao mês
                  </TabsTrigger>
                  <TabsTrigger value="amount" className="text-xs">
                    Desconto em R$
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              {input.bankMode === "rate" ? (
                <PercentField
                  id="advance-bank"
                  label="Desconto do banco"
                  hint={bankRateHint}
                  unit="% a.m."
                  value={input.bankValue}
                  onChange={(value) => set({ bankValue: value })}
                />
              ) : (
                <MoneyField
                  id="advance-bank"
                  label="Desconto para adiantar tudo"
                  hint={bankAmountHint}
                  value={input.bankValue}
                  onChange={(value) => set({ bankValue: value })}
                  error={bankError}
                />
              )}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">
              <Hint hint={investmentHint}>Se não adiantar, o dinheiro fica em</Hint>
            </span>
            <InvestmentFields
              id="advance-investment"
              value={input.investment}
              onChange={(investment) => set({ investment })}
            />
          </div>
        </CardContent>
      </Card>

      {!plan || !totals ? (
        <p className="text-sm text-muted-foreground">
          Preencha a parcela, quantas faltam, o desconto do banco e a taxa do investimento para ver
          a conta.
        </p>
      ) : (
        <>
          <Verdict
            plan={plan}
            totals={totals}
            bankMode={input.bankMode}
            investmentType={input.investment.investmentType}
          />
          <Card>
            <CardHeader>
              <CardTitle>Desconto e rendimento, parcela a parcela</CardTitle>
              <CardDescription>
                Quanto mais longe a parcela, maior o desconto: por isso, sem dinheiro para todas,
                comece pelas últimas.
              </CardDescription>
              {input.chosen && (
                <CardAction>
                  <Button variant="ghost" size="sm" onClick={() => set({ chosen: null })}>
                    Marcar as que o desconto vence
                  </Button>
                </CardAction>
              )}
            </CardHeader>
            <CardContent className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
              {plan.installments.length > 0 && <AdvanceChart plan={plan} />}
              <InstallmentsTable
                plan={plan}
                selected={selected}
                totals={totals}
                onToggle={toggle}
              />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
