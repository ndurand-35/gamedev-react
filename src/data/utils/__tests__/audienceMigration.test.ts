import { describe, expect, it } from "vitest";

import {
  CompetitorProduct,
  Product,
  ProductGenre,
  ProductStatus,
} from "@/data/interface";
import { computeProductRevenues } from "@/data/utils/audience";
import { migrateToAudience } from "@/data/utils/audienceMigration";
import { BusinessModel, defaultPrice } from "@/data/utils/businessModel";
import {
  SAVE_SCHEMA_VERSION,
  SaveMeta,
  fnv1a,
  validateLoaded,
} from "@/data/utils/saveStorage";

// Une partie d'avant le produit-audience : ni modèle, ni prix, ni utilisateurs.
const legacyState = () => ({
  product: {
    products: [
      {
        id: 1,
        name: "Ancien",
        genre: ProductGenre.OUTIL,
        status: ProductStatus.LAUNCHED,
        requirements: {},
        invested: {},
        qualitySum: 0,
        qualityCount: 0,
        launchTime: 0,
      },
    ],
  },
  competitor: {
    roster: [],
    products: [
      {
        id: 1,
        competitorId: "c1",
        name: "Rival",
        genre: ProductGenre.JEU,
        size: 40,
        quality: 3,
        launchTime: 0,
        retireAt: 100_000,
      },
    ],
  },
});

interface MarketState {
  product: { products: Product[] };
  competitor: { products: CompetitorProduct[] };
}

const revenuesOf = (state: object) => {
  const { product, competitor } = state as MarketState;
  return computeProductRevenues(
    product.products,
    24,
    undefined,
    competitor.products,
  );
};

const migrated = () =>
  migrateToAudience(legacyState()) as unknown as MarketState;

describe("migrateToAudience", () => {
  it("rend jouable une partie sans modèle économique", () => {
    expect(() => revenuesOf(legacyState())).toThrow("lever");

    const state = migrated();

    expect(state.product.products[0]).toMatchObject({
      name: "Ancien",
      model: BusinessModel.SALE,
      price: defaultPrice(BusinessModel.SALE, ProductGenre.OUTIL),
      users: 0,
      usersHistory: [],
    });
    expect(state.competitor.products[0]).toMatchObject({
      model: BusinessModel.SALE,
      price: defaultPrice(BusinessModel.SALE, ProductGenre.JEU),
      users: 0,
    });
    expect(Number.isFinite(revenuesOf(state)[1])).toBe(true);
  });

  it("ne touche pas à un produit qui a déjà son modèle", () => {
    const state = migrated();
    Object.assign(state.product.products[0], {
      model: BusinessModel.SUBSCRIPTION,
      price: 42,
      users: 7,
    });
    Object.assign(state.competitor.products[0], { price: 12, users: 3 });

    expect(migrateToAudience(state)).toEqual(state);
  });

  it("laisse passer un état sans produits", () => {
    expect(migrateToAudience({ engine: {} })).toEqual({ engine: {} });
  });

  it("répare un emplacement écrit en schéma 13", () => {
    const json = JSON.stringify(legacyState());
    const meta = { schemaVersion: 13, checksum: fnv1a(json) } as SaveMeta;
    const loaded = validateLoaded(meta, json);

    expect(SAVE_SCHEMA_VERSION).toBe(14);
    expect(loaded.integrity).toBe("ok");
    expect(() => revenuesOf(loaded.state!)).not.toThrow();
  });
});
