import { CatalogManager } from "@/components/catalog/CatalogManager";
import { requirePageSession } from "@/lib/page-auth";

export default function CategoriesPage({ shopAccessOk }) {
  return (
    <CatalogManager
      shopAccessOk={shopAccessOk}
      titleKey="categories"
      subtitleKey="categoriesSubtitle"
      endpoint="/api/categories"
      listKey="categories"
      singularKey="category"
      emptyKey="noCategoriesYet"
      placeholderKey="categoryPlaceholderProduct"
    />
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
