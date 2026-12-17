import type { ReactNode } from "react";
import { Hint } from "@/components/hint";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { INVESTMENT_TYPES, type InvestmentType, type YieldType } from "@/lib/enum";
import { maskCurrency, maskOnlyNumbers, maskPercent } from "@/lib/mask";
import { cn } from "@/lib/utils";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  DiscountMode,
  InvestmentInput,
} from "@/features/installments/hooks/use-installments-store";
import { nextMonthIso } from "@/features/installments/lib/parse-input";

type FieldShellProps = {
  id: string;
  label: ReactNode;
  hint?: string;
  optional?: boolean;
  error?: string | null;
  /** Fica na linha do rótulo, à direita, como um seletor de modo. */
  action?: ReactNode;
  /** Linha de apoio embaixo do campo, escondida quando há erro. */
  note?: string | null;
  children: ReactNode;
};

function FieldShell({ id, label, hint, optional, error, action, note, children }: FieldShellProps) {
  const fieldLabel = (
    <FieldLabel htmlFor={id}>
      {hint ? <Hint hint={hint}>{label}</Hint> : label}
      {optional && <span className="text-muted-foreground font-normal">opcional</span>}
    </FieldLabel>
  );
  return (
    <Field data-invalid={Boolean(error)}>
      {action ? (
        <div className="flex items-center justify-between gap-2">
          {fieldLabel}
          {action}
        </div>
      ) : (
        fieldLabel
      )}
      {children}
      {error ? (
        <FieldError>{error}</FieldError>
      ) : (
        note && <p className="text-muted-foreground text-xs">{note}</p>
      )}
    </Field>
  );
}

/**
 * Seletor compacto para a linha do rótulo. A margem negativa mantém a linha com a mesma
 * altura dos rótulos vizinhos, para os campos da grade ficarem alinhados.
 */
export function ModeSwitch<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string; title: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as T)} className="-my-1.5">
      <TabsList className="h-7 p-0.5">
        {options.map((option) => (
          <TabsTrigger
            key={option.value}
            value={option.value}
            title={option.title}
            aria-label={option.title}
            className="h-6 px-2 text-xs"
          >
            {option.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

type TextFieldProps = Omit<FieldShellProps, "children"> & {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

/** Campo com uma unidade fixa à direita, como "%" ou "x". */
function UnitInput({
  id,
  unit,
  value,
  onChange,
  mask,
  placeholder,
  invalid,
}: {
  id: string;
  unit: string;
  value: string;
  onChange: (value: string) => void;
  mask: (value: string) => string;
  placeholder?: string;
  invalid: boolean;
}) {
  return (
    <div className="relative">
      <Input
        id={id}
        inputMode="decimal"
        className="text-right tabular-nums"
        // Espaço da unidade à direita, pelo tamanho dela, para o número nunca ficar por baixo
        style={{ paddingRight: `calc(${unit.length}ch + 1.25rem)` }}
        value={value}
        placeholder={placeholder}
        aria-invalid={invalid}
        onChange={(event) => onChange(mask(event.target.value))}
      />
      <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
        {unit}
      </span>
    </div>
  );
}

export function MoneyField({ value, onChange, placeholder = "R$ 0,00", ...shell }: TextFieldProps) {
  return (
    <FieldShell {...shell}>
      <Input
        id={shell.id}
        inputMode="numeric"
        className="text-right tabular-nums"
        value={value}
        placeholder={placeholder}
        aria-invalid={Boolean(shell.error)}
        onChange={(event) => onChange(maskCurrency(event.target.value))}
      />
    </FieldShell>
  );
}

export function PercentField({
  value,
  onChange,
  unit = "%",
  placeholder,
  ...shell
}: TextFieldProps & { unit?: string }) {
  return (
    <FieldShell {...shell}>
      <UnitInput
        id={shell.id}
        unit={unit}
        value={value}
        onChange={onChange}
        mask={maskPercent}
        placeholder={placeholder}
        invalid={Boolean(shell.error)}
      />
    </FieldShell>
  );
}

export function CountField({ value, onChange, ...shell }: TextFieldProps) {
  return (
    <FieldShell {...shell}>
      <UnitInput
        id={shell.id}
        unit="parcelas"
        value={value}
        onChange={onChange}
        mask={(text) => maskOnlyNumbers(text).slice(0, 2)}
        invalid={Boolean(shell.error)}
      />
    </FieldShell>
  );
}

/** Vazio vale o mês seguinte, que é o que o campo mostra. */
export function DateField({ value, onChange, ...shell }: TextFieldProps) {
  return (
    <FieldShell {...shell}>
      <Input
        id={shell.id}
        type="date"
        value={value || nextMonthIso()}
        aria-invalid={Boolean(shell.error)}
        onChange={(event) => onChange(event.target.value)}
      />
    </FieldShell>
  );
}

const YIELD_LABELS: Record<YieldType, string> = {
  pos: "Pós (% do CDI)",
  pre: "Prefixado (% a.a.)",
};

/** Onde o dinheiro fica: tipo, forma de rendimento e taxa, numa linha. */
export function InvestmentFields({
  id,
  value,
  onChange,
  rateError,
  className,
}: {
  id: string;
  value: InvestmentInput;
  onChange: (value: InvestmentInput) => void;
  rateError?: string | null;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-3 sm:grid-cols-3", className)}>
      <Field>
        <FieldLabel htmlFor={`${id}-type`}>Investimento</FieldLabel>
        <Select
          value={value.investmentType}
          onValueChange={(next) => onChange({ ...value, investmentType: next as InvestmentType })}
        >
          <SelectTrigger id={`${id}-type`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {INVESTMENT_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {type}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-yield`}>Rendimento</FieldLabel>
        <Select
          value={value.yieldType}
          onValueChange={(next) =>
            onChange({ ...value, yieldType: next as YieldType, rate: next === "pos" ? "100" : "" })
          }
        >
          <SelectTrigger id={`${id}-yield`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(YIELD_LABELS) as YieldType[]).map((type) => (
              <SelectItem key={type} value={type}>
                {YIELD_LABELS[type]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <PercentField
        id={`${id}-rate`}
        label="Taxa"
        unit={value.yieldType === "pos" ? "% CDI" : "% a.a."}
        value={value.rate}
        placeholder={value.yieldType === "pos" ? "100" : "ex.: 13,5"}
        onChange={(rate) => onChange({ ...value, rate })}
        error={rateError}
      />
    </div>
  );
}

const DISCOUNT_MODES: { value: DiscountMode; label: string; title: string }[] = [
  { value: "percent", label: "%", title: "Informar o desconto em %" },
  { value: "price", label: "R$", title: "Informar o preço à vista em R$" },
];

/**
 * O desconto à vista em % ou pelo preço à vista em R$, com o seletor na linha do rótulo.
 * Trocar o modo limpa o campo.
 */
export function CashDiscountField({
  id,
  mode = "percent",
  value,
  onChange,
  optional,
  error,
  note,
}: {
  id: string;
  mode?: DiscountMode;
  value: string;
  onChange: (patch: { discount: string; discountMode?: DiscountMode }) => void;
  optional?: boolean;
  error?: string | null;
  /** O outro lado da conta, como "Desconto de 5,00%". */
  note?: string | null;
}) {
  const shell = {
    id,
    optional,
    error,
    note,
    action: (
      <ModeSwitch
        value={mode}
        options={DISCOUNT_MODES}
        onChange={(next) => onChange({ discount: "", discountMode: next })}
      />
    ),
  };
  return mode === "price" ? (
    <MoneyField
      {...shell}
      label="Preço à vista"
      value={value}
      onChange={(text) => onChange({ discount: text })}
    />
  ) : (
    <PercentField
      {...shell}
      label="Desconto à vista"
      value={value}
      onChange={(text) => onChange({ discount: text })}
    />
  );
}
