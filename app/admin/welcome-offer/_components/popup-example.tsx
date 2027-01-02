import { X } from 'lucide-react';

export type Shown = { discount: string; is_first_order: boolean; conditions: string[] };

/** The pop-up the way a visitor of the shop sees it. Only to look at. The colours are those of the shop, also when the admin is dark. */
export const PopupExample = ({ title, message, shown }: { title: string; message: string | null; shown: Shown | null }) => (
  <figure aria-label="How visitors see it" className="flex flex-col rounded-lg border border-border bg-muted">
    <figcaption className="border-b border-border px-5 py-3 text-xs font-medium text-muted-foreground">How visitors see it</figcaption>
    <div className="grid flex-1 place-items-center p-5">
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 text-gray-900 shadow-lg ring-1 ring-black/5">
        <X className="absolute right-4 top-4 size-4 text-gray-500" aria-hidden />
        <p className="break-words pr-8 text-lg font-bold">{title}</p>
        {shown ? (
          <>
            <p className="mt-2 text-3xl font-bold text-[#266000]">{shown.discount} off</p>
            <p className="mt-0.5 text-sm font-semibold">{shown.is_first_order ? 'your first order' : 'your order'}</p>
          </>
        ) : <p className="mt-2 rounded-lg border border-dashed border-gray-300 px-3 py-4 text-center text-sm text-gray-600">Choose a coupon to see the discount here</p>}
        {message && <p className="mt-3 break-words text-sm text-gray-700">{message}</p>}
        <div aria-hidden className="mt-4 space-y-2">
          <div className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-600">you@email.com</div>
          <div className="rounded-xl bg-[#266000] py-2.5 text-center text-sm font-semibold text-white">Email me my code</div>
        </div>
        {shown && (
          <ul className="mt-4 list-disc space-y-0.5 border-t border-gray-200 pl-4 pt-3 text-xs text-gray-600">
            {shown.conditions.map((condition) => <li key={condition}>{condition}</li>)}
          </ul>
        )}
      </div>
    </div>
  </figure>
);
