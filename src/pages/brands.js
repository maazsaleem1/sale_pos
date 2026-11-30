import { CatalogManager } from "@/components/catalog/CatalogManager";
import { requirePageSession } from "@/lib/page-auth";

export default function BrandsPage({ shopAccessOk }) {
  return (
    <CatalogManager
      shopAccessOk={shopAccessOk}
      titleKey="brands"
      subtitleKey="brandsSubtitle"
      endpoint="/api/brands"
      listKey="brands"
      singularKey="brand"
      emptyKey="noBrandsYet"
      placeholderKey="brandPlaceholder"
    />
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
