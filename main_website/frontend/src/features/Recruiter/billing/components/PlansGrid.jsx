import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { formatInr, planLengthText } from '../../../../utils/format';
import { BRAND_GRADIENT_X, CARD, MUTED, PRIMARY_BUTTON } from '../../components/accountStyles';

/** What one recruiter pack grants as crisp scannable checklist items. */
function planFeatures(offer) {
  const items = [];
  if (offer.jobCredits > 0) {
    items.push(`${offer.jobCredits} job post${offer.jobCredits === 1 ? '' : 's'} & ${offer.jobCredits} gig${offer.jobCredits === 1 ? '' : 's'} (credits never expire)`);
  }
  items.push(offer.profileViews === null ? 'Unlimited candidate profile views' : `${offer.profileViews} candidate profile views`);
  items.push(offer.profileDownloads === null ? 'Unlimited resume & Excel downloads' : `${offer.profileDownloads} resume & Excel downloads`);
  items.push(
    offer.durationMonths
      ? `Views & downloads active for ${planLengthText(offer.durationMonths, 'RECRUITER')}`
      : 'Lifetime views & downloads (no end date)'
  );
  return items;
}

/** Responsive grid of all active recruiter plan cards (reused on page & in UpgradePlanModal). */
export function OfferCards({ offers, onBuy }) {
  if (!offers || offers.length === 0) {
    return (
      <div role="alert" className={`${CARD} flex flex-col gap-1 p-5`}>
        <span className="text-sm font-semibold text-[#B91C1C]">No plans are on sale for this account right now.</span>
      </div>
    );
  }

  const featuredIndex = offers.length > 1 ? offers.length - 1 : 0;
  const gridCols = offers.length === 1
    ? 'grid-cols-1 max-w-[460px]'
    : offers.length === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <div className={`grid gap-4 ${gridCols}`}>
      {offers.map((offer, index) => {
        const isFeatured = index === featuredIndex && offers.length > 1;
        const features = planFeatures(offer);
        const lengthBadge = offer.durationMonths ? planLengthText(offer.durationMonths, 'RECRUITER') : 'No expiry';

        return (
          <article
            key={offer.planType}
            className={`relative flex flex-col justify-between gap-5 overflow-hidden rounded-[14px] bg-white p-6 transition-all duration-200 ${
              isFeatured
                ? 'border-2 border-[#0F7A55] shadow-[0_14px_34px_-22px_rgba(15,122,85,0.45)]'
                : 'border border-[#E4E6EA] shadow-[0_10px_28px_-24px_rgba(2,56,54,0.35)] hover:border-[#CBD5E1]'
            }`}
          >
            {isFeatured && <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${BRAND_GRADIENT_X}`} />}

            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col gap-1">
                  <span className="text-[16px] font-bold text-[#023836]">{offer.label}</span>
                  <span className="inline-flex w-fit items-center rounded-full bg-[#F4F8F6] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0F7A55]">
                    {lengthBadge}
                  </span>
                </div>
                {isFeatured && (
                  <span className="shrink-0 rounded-full bg-[#E3F1EE] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#023836]">
                    Best value
                  </span>
                )}
              </div>

              <div className="flex items-baseline gap-1.5 border-b border-[#EEF0F3] pb-4">
                <span className="text-[32px] font-bold leading-none tracking-tight tabular-nums text-[#023836]">
                  {formatInr(offer.amount)}
                </span>
                <span className={`text-xs font-medium ${MUTED}`}>INR · one-time</span>
              </div>

              <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[13.5px] text-[#374151]">
                {features.map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0F7A55]" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onBuy(offer)}
              className={`${PRIMARY_BUTTON} h-11 w-full justify-between px-4`}
            >
              <span>Buy {offer.label}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </article>
        );
      })}
    </div>
  );
}
