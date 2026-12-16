import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { toast } from "sonner";
import { AssetCard } from "@/features/comparator/components/asset-card";
import { AddAssetCard } from "@/features/comparator/components/add-asset-card";
import { AssetFormDialog } from "@/features/comparator/components/asset-form-dialog";
import { useAssetsStore } from "@/features/comparator/hooks/use-assets-store";
import { useEffectiveAssets } from "@/features/comparator/hooks/use-effective-assets";
import { computeAsset } from "@/features/comparator/lib/calculations";
import { useCdi } from "@/hooks/use-settings-store";
import type { Asset, AssetWithId } from "@/features/comparator/schemas/asset-schema";

export function AssetGrid() {
  const { assets, addAsset, updateAsset, removeAsset } = useAssetsStore(
    useShallow((s) => ({
      assets: s.assets,
      addAsset: s.addAsset,
      updateAsset: s.updateAsset,
      removeAsset: s.removeAsset,
    })),
  );
  const [open, setOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<AssetWithId | undefined>(undefined);

  const effective = useEffectiveAssets();
  const cdi = useCdi();
  // Com dois ou mais ativos, destaca o de maior rentabilidade líquida ao ano
  const rates = effective.map((asset) => computeAsset(asset, cdi).netYearlyRate);
  const bestRate = Math.max(...rates);
  const bestId =
    effective.length >= 2 && rates.filter((rate) => rate === bestRate).length === 1
      ? effective[rates.indexOf(bestRate)].id
      : null;

  function handleSubmit(asset: Asset) {
    if (selectedAsset) {
      updateAsset(selectedAsset.id, asset);
      toast.success("Investimento atualizado");
    } else {
      addAsset(asset);
      toast.success("Investimento criado");
    }
    setOpen(false);
    setSelectedAsset(undefined);
  }

  function handleEdit(asset: AssetWithId) {
    setSelectedAsset(asset);
    setOpen(true);
  }

  function handleDelete(id: string) {
    removeAsset(id);
    toast.success("Investimento removido");
  }

  return (
    <>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {assets.map((asset, index) => (
          <AssetCard
            key={asset.id}
            asset={effective[index]}
            best={asset.id === bestId}
            onEdit={() => handleEdit(asset)}
            onDelete={handleDelete}
          />
        ))}
        <AddAssetCard onClick={() => setOpen(true)} />
      </div>

      <AssetFormDialog
        key={open ? (selectedAsset?.id ?? "create") : undefined}
        open={open}
        asset={selectedAsset}
        onOpenChange={(isOpen) => {
          setOpen(isOpen);
          if (!isOpen) setSelectedAsset(undefined);
        }}
        onSubmit={handleSubmit}
      />
    </>
  );
}
