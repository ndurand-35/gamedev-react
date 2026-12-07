import { CompetitorProduct, Product } from "@/data/interface";
import { BusinessModel, defaultPrice } from "@/data/utils/businessModel";
import { normalizeProduct } from "@/data/utils/product";

// Parties commencées avant le produit-audience : leurs produits, les nôtres et
// ceux des concurrents, n'ont ni modèle économique, ni prix, ni utilisateurs.
// Ils passent en vente unitaire au prix de référence et repartent sans public.
// Idempotent : un produit qui a déjà son modèle garde ses valeurs.

const normalizeRival = (r: CompetitorProduct): CompetitorProduct => {
  const model = r.model ?? BusinessModel.SALE;
  return {
    ...r,
    model,
    price: r.price ?? defaultPrice(model, r.genre),
    users: r.users ?? 0,
  };
};

/** Les deux slices qui portent des produits. */
interface AudienceSlices {
  product?: { products?: Product[] };
  competitor?: { products?: CompetitorProduct[] };
}

export const migrateToAudience = <T extends object>(state: T): T => {
  const { product, competitor } = state as AudienceSlices;
  return {
    ...state,
    ...(product?.products && {
      product: {
        ...product,
        products: product.products.map(normalizeProduct),
      },
    }),
    ...(competitor?.products && {
      competitor: {
        ...competitor,
        products: competitor.products.map(normalizeRival),
      },
    }),
  };
};
