import { useEffect, useId } from 'react';
import { Layers, X } from 'lucide-react';
import { MUTED } from '../../components/accountStyles';
import { OfferCards } from './PlansGrid';

/**
 * Popup opened from the "Upgrade plan" button on Plan & billing,
 * showing every server-priced plan & credit pack ready to buy.
 */
export default function UpgradePlanModal({ open, onClose, offers, onSelectPlan }) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close upgrade plan popup"
        onClick={onClose}
        className="absolute inset-0 bg-[#023836]/40 backdrop-blur-[2px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[90vh] w-full max-w-[1040px] flex-col overflow-hidden rounded-[16px] border border-[#E4E6EA] bg-[#F4F8F6] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E4E6EA] bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E3F1EE] text-[#023836]">
              <Layers className="size-4" />
            </span>
            <div>
              <h2 id={titleId} className="m-0 text-[18px] leading-snug text-[#023836]">
                <span className="font-bold">Upgrade plan &amp; credit packs</span>
              </h2>
              <p className={`m-0 text-[13px] ${MUTED}`}>
                Choose any plan below to continue with instant Razorpay checkout.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-[#D5D9E0] bg-white text-[#4B5563] transition-colors hover:bg-[#F4F8F6] hover:text-[#023836]"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          <OfferCards
            offers={offers}
            onBuy={(offer) => {
              onClose();
              onSelectPlan(offer);
            }}
          />
        </div>
      </div>
    </div>
  );
}
