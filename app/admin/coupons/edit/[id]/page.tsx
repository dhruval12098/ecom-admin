import { CouponList } from '../../_components/coupon-list';

/** The list with the window of this code open. */
export default async function EditCouponPage({ params }: { params: Promise<{ id: string }> }) {
  return <CouponList open={Number((await params).id)} />;
}
