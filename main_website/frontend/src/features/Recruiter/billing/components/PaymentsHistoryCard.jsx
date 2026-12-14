import { CheckCircle2, Receipt } from 'lucide-react';
import { formatInr, formatLongDate } from '../../../../utils/format';
import { CARD, MUTED } from '../../components/accountStyles';

const TH = 'border-y border-[#EEF0F3] bg-[#F9FBFA] py-2.5 font-semibold';

/** Completed Razorpay transactions for this recruiter account. */
export default function PaymentsHistoryCard({ payments }) {
  return (
    <section aria-labelledby="payments-title" className={`${CARD} min-w-0 overflow-hidden shadow-[0_10px_28px_-24px_rgba(2,56,54,0.35)]`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-[8px] bg-[#E7EDFF] text-[#0052C8]">
            <Receipt className="size-4" />
          </span>
          <h2 id="payments-title" className="m-0 text-base leading-[1.45] tracking-normal text-[#023836]">
            <span className="font-bold">Payment history</span>
          </h2>
        </div>
        <span className={`rounded-full bg-[#F4F8F6] px-2.5 py-0.5 text-xs font-semibold tabular-nums ${MUTED}`}>
          {payments.length} transaction{payments.length === 1 ? '' : 's'}
        </span>
      </div>

      {payments.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-1.5 border-t border-[#EEF0F3] px-6 py-8 text-center">
          <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-[#F4F8F6] text-[#4B5563]">
            <Receipt className="size-5" />
          </span>
          <p className="m-0 text-sm font-semibold text-[#023836]">No payments yet</p>
          <p className={`m-0 text-[13px] ${MUTED}`}>Completed credit pack and plan purchases will appear here automatically.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[500px] border-collapse">
            <thead>
              <tr className={`text-left text-[11.5px] uppercase tracking-[0.05em] ${MUTED}`}>
                <th scope="col" className={`${TH} px-6`}>Date</th>
                <th scope="col" className={`${TH} px-3`}>Plan / Item</th>
                <th scope="col" className={`${TH} px-3 text-right`}>Amount</th>
                <th scope="col" className={`${TH} pl-3 pr-6 text-right`}>Status</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment, index) => {
                const border = index < payments.length - 1 ? 'border-b border-[#EEF0F3]' : '';
                return (
                  <tr key={payment.id} className="transition-colors hover:bg-[#F9FBFA]">
                    <td className={`${border} px-6 py-3.5 text-[13.5px] text-[#374151] tabular-nums`}>
                      {formatLongDate(payment.paidAt)}
                    </td>
                    <td className={`${border} px-3 py-3.5 text-[13.5px] font-semibold text-[#023836]`}>
                      {payment.label}
                    </td>
                    <td className={`${border} px-3 py-3.5 text-right text-[13.5px] font-semibold tabular-nums text-[#023836]`}>
                      {formatInr(payment.amount)}
                    </td>
                    <td className={`${border} pl-3 pr-6 py-3.5 text-right`}>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#166534]">
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                        Paid
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
