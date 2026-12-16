import { useAssetsStore } from "@/features/comparator/hooks/use-assets-store";
import type { AssetWithId } from "@/features/comparator/schemas/asset-schema";
import { useGlobalAmountCents, useGlobalApplicationDate } from "@/hooks/use-settings-store";

/** Os ativos com o valor e a data de aplicação globais das Configurações, quando ligados.
 * Os cartões e o gráfico leem daqui, para mostrarem a mesma conta. */
export function useEffectiveAssets(): AssetWithId[] {
  const assets = useAssetsStore((s) => s.assets);
  const globalAmountCents = useGlobalAmountCents();
  const globalApplicationDate = useGlobalApplicationDate();

  return assets.map((asset) => ({
    ...asset,
    ...(globalAmountCents !== null && { amountCents: globalAmountCents }),
    ...(globalApplicationDate !== null && { applicationDate: globalApplicationDate }),
  }));
}
