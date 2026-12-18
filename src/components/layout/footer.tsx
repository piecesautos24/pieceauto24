import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { getSettings } from "@/lib/settings";
import { getCategoryTree } from "@/lib/catalog/queries";
import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/ui/misc";

export async function Footer() {
  const { d, locale } = await getI18n();
  const [settings, cats] = await Promise.all([getSettings(), getCategoryTree(locale)]);
  const col = "text-sm text-white/70 hover:text-brand";
  return (
    <footer className="mt-16 bg-[#111111] text-white">
      <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="[&_.text-fg]:text-white"><Logo /></div>
          <p className="mt-3 text-sm text-white/70">{d.footer.tagline}</p>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide">{d.common.categories}</h3>
          <ul className="space-y-2">
            {cats.slice(0, 6).map((c) => <li key={c.slug}><Link className={col} href={`/c/${c.slug}`}>{c.name}</Link></li>)}
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide">{d.footer.policies}</h3>
          <ul className="space-y-2">
            <li><Link className={col} href="/info/terms">{d.footer.terms}</Link></li>
            <li><Link className={col} href="/info/privacy">{d.footer.privacy}</Link></li>
            <li><Link className={col} href="/info/delivery">{d.footer.deliveryPolicy}</Link></li>
            <li><Link className={col} href="/info/returns">{d.footer.returns}</Link></li>
            <li><Link className={col} href="/info/about">{d.footer.about}</Link></li>
            <li><Link className={col} href="/info/faq">{d.footer.faq}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide">{d.footer.contact}</h3>
          <ul className="space-y-2.5 text-sm text-white/70">
            <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-brand" /><a href={`tel:${settings.store.phone.replace(/\s/g, "")}`} dir="ltr" className="hover:text-brand">{settings.store.phone}</a></li>
            <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-brand" /><a href={`mailto:${settings.store.email}`} className="hover:text-brand">{settings.store.email}</a></li>
            <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-brand" />{settings.store.address}</li>
            <li className="flex items-center gap-2"><Clock className="h-4 w-4 text-brand" />{d.footer.hours}</li>
          </ul>
        </div>
      </Container>
      <div className="border-t border-white/10">
        <Container className="py-4 text-xs text-white/50">© {new Date().getFullYear()} PieceAuto24. {d.footer.rights}</Container>
      </div>
    </footer>
  );
}
