'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { HeroTab } from './_components/hero-tab';
import { OfferTab } from './_components/offer-tab';
import { TrendsTab } from './_components/trends-tab';

const ABOUT = [
  { mark: 'AS', title: 'Our Story', text: 'Manage the company\'s history and mission.', href: '/admin/about/our-story' },
  { mark: 'F', title: 'Meet Our Founders', text: 'Add and edit founder profiles.', href: '/admin/about/founders' },
  { mark: 'L', title: 'Our Leadership Team', text: 'Manage leadership team members.', href: '/admin/about/leadership' }
];
const CONTACT = [
  { mark: 'BI', title: 'Business Information', text: 'Edit address, email, phone, and hours shown on the Contact page.', href: '/admin/contact/business-info' },
  { mark: 'IN', title: 'Inquiries', text: 'View Contact form submissions.', href: '/admin/contact/inquiries' }
];

const TABS = {
  hero: <HeroTab />,
  about: (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-foreground">About Us Sections</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"><PageLinks pages={ABOUT} /></div>
    </div>
  ),
  contact: <div className="grid grid-cols-1 gap-4 max-w-2xl"><PageLinks pages={CONTACT} /></div>,
  trends: <TrendsTab />,
  offer: <OfferTab />
};
type Tab = keyof typeof TABS;

function PageLinks({ pages }: { pages: typeof ABOUT }) {
  return pages.map(({ mark, title, text, href }) => (
    <Link key={href} href={href}>
      <Card className="p-5 h-full rounded-lg shadow-sm hover:shadow transition-shadow">
        <div className="flex items-start gap-3">
          <div className="h-8 w-8 shrink-0 rounded-md bg-muted flex items-center justify-center text-muted-foreground text-xs" aria-hidden>{mark}</div>
          <div>
            <h3 className="text-base font-semibold text-foreground">{title}</h3>
            <p className="text-muted-foreground text-sm mt-1">{text}</p>
          </div>
        </div>
      </Card>
    </Link>
  ));
}

export default function ContentPage() {
  return (
    <Content />
  );
}

function Content() {
  const router = useRouter();
  const pathname = usePathname();
  const asked = useSearchParams().get('tab') as Tab | null;
  const active: Tab = asked && asked in TABS ? asked : 'hero';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Content Management</h1>
        <p className="text-muted-foreground mt-1">Manage website content and sections</p>
      </div>
      <div className="flex gap-4 overflow-x-auto border-b border-border">
        {(Object.keys(TABS) as Tab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={active === tab}
            onClick={() => router.replace(`${pathname}?tab=${tab}`)}
            className={`px-4 py-3 font-medium text-sm capitalize border-b-2 transition ${
              active === tab ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
      {TABS[active]}
    </div>
  );
}
