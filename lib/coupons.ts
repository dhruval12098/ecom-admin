import { API_BASE_URL, apiFetch } from '@/lib/api-client';

export type Coupon = {
  id: number; code: string; discount_type: 'percentage' | 'fixed'; discount_value: number; status: 'active' | 'inactive';
  starts_at: string | null; expiry_date: string | null; valid_days: number | null; is_personal: boolean;
  usage_limit: number | null; used_count: number; uses_per_email: number | null; first_order_only: boolean; min_subtotal: number | null;
  for_products: boolean; for_meals: boolean; for_deals: boolean; category_ids: (number | string)[] | null;
};

/** What is in the window while typing. Empty text: no limit. Dates as the browser writes them: 2027-01-31. */
export type CouponDraft = {
  id?: number; code: string; type: 'percentage' | 'fixed'; value: string; isActive: boolean;
  isPersonal: boolean; starts: string; ends: string; days: string;
  minimum: string; firstOrderOnly: boolean; uses: string; usesEach: string;
  forProducts: boolean; forMeals: boolean; forDeals: boolean; categoryIds: number[] | null;
  /** What is saved now, so a date that is not touched keeps its exact time. */
  saved?: Coupon;
};

const NEW: CouponDraft = {
  code: '', type: 'percentage', value: '', isActive: true, isPersonal: false, starts: '', ends: '', days: '', minimum: '', firstOrderOnly: false, uses: '', usesEach: '',
  forProducts: true, forMeals: true, forDeals: true, categoryIds: null
};
export const newCoupon = (): CouponDraft => ({ ...NEW });
/** What was agreed for the welcome offer. Everything can be changed before saving. */
export const newWelcomeCoupon = (): CouponDraft => ({
  ...NEW, code: 'WELCOME', value: '5', isPersonal: true, days: '30', minimum: '40', firstOrderOnly: true, usesEach: '1', forMeals: false, forDeals: false
});

const text = (value: number | null) => (value === null || value === undefined ? '' : String(Number(value)));
const two = (value: number) => String(value).padStart(2, '0');
const toDay = (moment: string | null) => {
  if (!moment) return '';
  const date = new Date(moment);
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
};
/** The first or the last moment of a day, so "until 31 January" includes the 31st. */
const toMoment = (day: string, isEnd: boolean, saved?: string | null) => {
  if (!day) return null;
  return saved && toDay(saved) === day ? saved : new Date(`${day}T${isEnd ? '23:59:59' : '00:00:00'}`).toISOString();
};

export const draftOf = (coupon: Coupon): CouponDraft => ({
  id: coupon.id, code: coupon.code, type: coupon.discount_type, value: text(coupon.discount_value), isActive: coupon.status === 'active',
  isPersonal: coupon.is_personal, starts: toDay(coupon.starts_at), ends: toDay(coupon.expiry_date), days: text(coupon.valid_days),
  minimum: text(coupon.min_subtotal), firstOrderOnly: coupon.first_order_only, uses: text(coupon.usage_limit), usesEach: text(coupon.uses_per_email),
  forProducts: coupon.for_products, forMeals: coupon.for_meals, forDeals: coupon.for_deals, categoryIds: coupon.category_ids?.map(Number) ?? null, saved: coupon
});

const number = (value: string) => (value.trim() ? Number(value) : null);
const bodyOf = (draft: CouponDraft) => ({
  code: draft.code.trim(), discountType: draft.type, discountValue: Number(draft.value), status: draft.isActive ? 'active' : 'inactive',
  isPersonal: draft.isPersonal, validDays: draft.isPersonal ? number(draft.days) : null,
  startsAt: toMoment(draft.starts, false, draft.saved?.starts_at), expiryDate: toMoment(draft.ends, true, draft.saved?.expiry_date),
  minSubtotal: number(draft.minimum), firstOrderOnly: draft.firstOrderOnly, usageLimit: number(draft.uses), usesPerEmail: number(draft.usesEach),
  forProducts: draft.forProducts, forMeals: draft.forMeals, forDeals: draft.forDeals, categoryIds: draft.forProducts ? draft.categoryIds : null
});

/** What is missing, or null. The server checks everything again. */
export const problemOf = (draft: CouponDraft) =>
  (!draft.code.trim() || !draft.value ? 'Fill in the code and the discount.' : null) ??
  (!draft.forProducts && !draft.forMeals ? 'Choose what the code is for: normal products, meals or both.' : null) ??
  (draft.forProducts && draft.categoryIds?.length === 0 ? 'Choose at least one category, or choose all categories.' : null) ??
  (!draft.ends && !(draft.isPersonal && draft.days) ? (draft.isPersonal ? 'Fill in a number of days or an end date.' : 'Fill in the end date.') : null);

export const sendCoupon = async (method: 'POST' | 'PUT' | 'DELETE', draft: { id?: number } & Partial<CouponDraft>) => {
  const response = await apiFetch(`${API_BASE_URL}/api/coupons${draft.id ? `/${draft.id}` : ''}`, {
    method, headers: { 'Content-Type': 'application/json' }, body: method === 'DELETE' ? undefined : JSON.stringify(bodyOf(draft as CouponDraft))
  });
  const result = await response.json();
  if (!result.success) throw new Error(result.error || 'The server refused this.');
  return result.data as Coupon;
};

/** Whether a code works now, in one word. */
export const stateOf = (coupon: Coupon) => {
  if (coupon.status !== 'active') return 'inactive';
  if (coupon.expiry_date && new Date(coupon.expiry_date) < new Date()) return 'expired';
  return coupon.starts_at && new Date(coupon.starts_at) > new Date() ? 'scheduled' : 'active';
};

const euro = (value: number | string) => `€${Number(value).toFixed(2)}`;
const day = (moment: string) => new Date(moment).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const valueOf = (type: string, value: number | string) => (type === 'fixed' ? euro(value) : `${Number(value)}%`);

/** How long a code works, in a few words. */
export const validityOf = (coupon: Pick<Coupon, 'starts_at' | 'expiry_date' | 'valid_days'>) => {
  const parts = [coupon.valid_days && `${coupon.valid_days} days after it is sent`, coupon.expiry_date && `until ${day(coupon.expiry_date)}`].filter(Boolean).join(', ');
  const starts = coupon.starts_at && new Date(coupon.starts_at) > new Date() ? `From ${day(coupon.starts_at)}, ` : '';
  return starts ? starts + parts : parts.charAt(0).toUpperCase() + parts.slice(1);
};

/** The rules that are not "everything for everyone". */
export const rulesOf = (coupon: Coupon, categoryName: (id: number) => string) => [
  coupon.min_subtotal && `From ${euro(coupon.min_subtotal)}`,
  coupon.first_order_only && 'First order only',
  coupon.uses_per_email && `${coupon.uses_per_email}× per customer`,
  !coupon.for_products && 'Meals only',
  !coupon.for_meals && 'No meals',
  !coupon.for_deals && 'No Tulsi Deals',
  coupon.category_ids && `Only ${coupon.category_ids.map((id) => categoryName(Number(id))).join(', ')}`
].filter(Boolean) as string[];

export const asCoupon = (draft: CouponDraft) => {
  const body = bodyOf(draft);
  return {
    id: draft.id ?? 0, code: body.code, discount_type: body.discountType, discount_value: body.discountValue, status: body.status, starts_at: body.startsAt, expiry_date: body.expiryDate,
    valid_days: body.validDays, is_personal: body.isPersonal, usage_limit: body.usageLimit, used_count: 0, uses_per_email: body.usesPerEmail, first_order_only: body.firstOrderOnly,
    min_subtotal: body.minSubtotal, for_products: body.forProducts, for_meals: body.forMeals, for_deals: body.forDeals, category_ids: body.categoryIds
  } as Coupon;
};
