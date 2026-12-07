import { FC, ReactElement, useMemo } from "react";
import { NavLink } from "react-router-dom";
import { NavArrowRight, Tools } from "iconoir-react";

import { Product, ProductStatus } from "@/data/interface";
import { KindPill } from "@/components/component";
import { ProductActions } from "@/components/product/ProductActions";
import { formatPrice } from "@/data/utils";
import { useAppDispatch, useAppSelector } from "@/data/redux/hooks";
import { useDiffuseUsers, useMarketConfidence } from "@/data/hooks/useMarket";
import { computeProductRevenues } from "@/data/utils/audience";
import {
  PATCH_CODE_PER_BUG,
  productBugs,
  productFreshness,
} from "@/data/utils/product";
import { patchProductThunk } from "@/data/utils/productLifecycle";
import { kindLabel, recipeToRequirements } from "@/data/utils/recipes";
import { pct } from "@/components/product/productView";

/** Carte d'un produit actif : chantier à finir, ou état sur le marché. */
const ProductCard: FC<{ product: Product; revenue: number; time: number }> = ({
  product: p,
  revenue,
  time,
}): ReactElement => {
  const dispatch = useAppDispatch();
  const developing = p.status === ProductStatus.DEVELOPING;
  const bugs = productBugs(p);

  return (
    <article className="shrink-0 space-y-3 rounded-[1.1rem] border-2 border-ink bg-white p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-lg leading-tight font-semibold">
            <NavLink
              to="/game/product"
              state={{ productId: p.id }}
              className="link link-hover"
            >
              {p.name}
            </NavLink>
          </h3>
          <p className="mt-0.5 text-xs font-bold text-base-content/70">
            {p.genre} · {developing ? "en développement" : "sur le marché"}
          </p>
        </div>
        {!developing && (
          <span className="rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap tabular-nums">
            +{formatPrice(revenue)} €/mois
          </span>
        )}
      </div>

      {developing ? (
        <>
          <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
            {recipeToRequirements(p.requirements).map(({ kind, quantity }) => (
              <li
                key={kind}
                className="flex items-center gap-1 text-xs font-extrabold tabular-nums"
                title={kindLabel(kind)}
              >
                <KindPill kind={kind} size={18} />
                <span className="sr-only">{kindLabel(kind)}</span>
                {p.invested[kind] ?? 0}/{quantity}
              </li>
            ))}
          </ul>
          <ProductActions product={p} />
        </>
      ) : (
        <>
          <p className="text-xs font-bold text-base-content/70 tabular-nums">
            Fraîcheur {pct(productFreshness(p, time))}
            {bugs > 0 && (
              <span className="text-warning">
                {" "}
                · {bugs} bug{bugs > 1 ? "s" : ""}
              </span>
            )}
          </p>
          {bugs > 0 && (
            <button
              type="button"
              className="btn btn-outline btn-sm w-full"
              onClick={() => dispatch(patchProductThunk(p.id))}
            >
              <Tools /> Corriger ({bugs * PATCH_CODE_PER_BUG} Code)
            </button>
          )}
        </>
      )}
    </article>
  );
};

/**
 * Les produits actifs dans la colonne de droite de l'Accueil : le chantier
 * d'abord (c'est là qu'il y a à faire), puis ce qui rapporte le plus.
 */
export const CurrentProductsSection: FC = (): ReactElement => {
  const products = useAppSelector((s) => s.product.products);
  const time = useAppSelector((s) => s.engine.time);
  const campaign = useAppSelector((s) => s.company.activeCampaign);
  const rivals = useAppSelector((s) => s.competitor.products);
  const confidence = useMarketConfidence();
  const diffuse = useDiffuseUsers();
  const revenues = useMemo(
    () =>
      computeProductRevenues(
        products,
        time,
        campaign,
        rivals,
        confidence,
        diffuse,
      ),
    [products, time, campaign, rivals, confidence, diffuse],
  );

  const rank = (p: Product): number =>
    p.status === ProductStatus.DEVELOPING ? Infinity : (revenues[p.id] ?? 0);
  const active = products
    .filter((p) => p.status !== ProductStatus.RETIRED)
    .sort((a, b) => rank(b) - rank(a));

  return (
    <section aria-label="Produits" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
          Produits
          <span className="rounded-full border-2 border-ink bg-base-200 px-2 font-sans text-xs font-extrabold">
            {active.length}
          </span>
        </h2>
        <NavLink
          to="/game/product"
          className="btn btn-ghost btn-sm gap-1 rounded-full"
        >
          Tous
          <NavArrowRight width={14} height={14} strokeWidth={2.4} />
        </NavLink>
      </div>

      {active.length === 0 ? (
        <p className="rounded-[1.1rem] border-2 border-dashed border-base-content/25 px-4 py-4 text-center text-sm font-bold text-base-content/70">
          Aucun produit actif.
        </p>
      ) : (
        active.map((p) => (
          <ProductCard
            key={p.id}
            product={p}
            revenue={revenues[p.id] ?? 0}
            time={time}
          />
        ))
      )}
    </section>
  );
};
