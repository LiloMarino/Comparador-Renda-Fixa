import { useSearchParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdvanceTab } from "@/features/installments/components/advance-tab";
import { CashOrAdvanceTab } from "@/features/installments/components/cash-or-advance-tab";
import { PurchaseTab } from "@/features/installments/components/purchase-tab";

const TABS = [
  { value: "comprar", label: "À vista × parcelado com investimento", content: <PurchaseTab /> },
  { value: "adiantar-tudo", label: "Parcelar e adiantar × à vista", content: <CashOrAdvanceTab /> },
  { value: "adiantar", label: "Adiantar × deixar aplicado", content: <AdvanceTab /> },
] as const;

type TabValue = (typeof TABS)[number]["value"];

function isTab(value: string | null): value is TabValue {
  return TABS.some((tab) => tab.value === value);
}

/** As três contas de pagar à vista, parcelar e adiantar. A aba aberta fica na URL. */
export function InstallmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const param = searchParams.get("aba");
  const tab: TabValue = isTab(param) ? param : "comprar";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">À vista ou parcelado</h2>
        <p className="text-sm text-muted-foreground">
          Descubra se compensa pagar à vista, parcelar deixando o dinheiro aplicado ou adiantar
          parcelas com o desconto do banco.
        </p>
      </div>
      <Tabs
        value={tab}
        onValueChange={(value) => setSearchParams({ aba: value }, { replace: true })}
        className="gap-6"
      >
        <TabsList className="h-auto flex-wrap">
          {TABS.map((item) => (
            <TabsTrigger key={item.value} value={item.value}>
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map((item) => (
          <TabsContent key={item.value} value={item.value}>
            {item.content}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
