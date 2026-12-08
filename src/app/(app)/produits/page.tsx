import type { Metadata } from "next";
import { Package } from "lucide-react";
import { ProductThumb } from "@/components/ProductThumb";
import { DeleteProductButton, ProductDialog } from "@/components/products/ProductDialog";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { money, num } from "@/lib/format";
import { listProducts } from "@/lib/queries";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Produits" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { shop } = await requireSession();
  const products = await listProducts(shop.id);
  return (
    <div>
      <PageHeader eyebrow="Catalogue" title="Mes produits" text="Enregistrez vos produits et prix habituels : ils s’ajoutent en un geste à vos factures." action={<ProductDialog />} />
      <Card className="p-4 sm:p-5">
        {products.length ? (
          <ul className="divide-y divide-line">
            {products.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <ProductThumb id={p.id} name={p.name} hasImage={p.has_image} v={p.image_v} className="size-14 text-[20px]" />
                <span className="min-w-0 flex-1"><b className="block truncate text-[14.5px]">{p.name}</b><small className="text-[12.5px] text-muted">{p.times_sold > 0 ? `${num(p.times_sold)} vendu${p.times_sold > 1 ? "s" : ""}` : "Jamais facturé"}</small></span>
                <b className="num text-[14.5px]">{money(p.price)}</b>
                <ProductDialog product={p} variant="edit" />
                <DeleteProductButton id={p.id} name={p.name} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<Package />} title="Votre catalogue est vide" text="Ajoutez un premier produit, ou créez une facture : vos nouveaux produits s’enregistrent automatiquement." action={<ProductDialog />} />
        )}
      </Card>
    </div>
  );
}
