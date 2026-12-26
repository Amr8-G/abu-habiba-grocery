import {
  Clock,
  ExternalLink,
  Info,
  MapPin,
  MessageCircle,
  Phone,
  ShoppingBag,
  Store,
} from 'lucide-react';
import type { StoreInfo } from '../types/store';
import { buildTelHref, sanitizeExternalUrl, sanitizeImageUrl } from '../utils/url';
import { buildFeedbackWhatsAppUrl } from '../utils/whatsapp';
import { PWAInstallButton } from './PWAInstallButton';

interface MoreScreenProps {
  storeInfo: StoreInfo;
}

export function MoreScreen({ storeInfo }: MoreScreenProps) {
  const safeLogoUrl = sanitizeImageUrl(storeInfo.logoUrl);
  const safeMapsUrl = sanitizeExternalUrl(storeInfo.mapsUrl);
  const telHref = buildTelHref(storeInfo.phoneNumber);
  const feedbackUrl = buildFeedbackWhatsAppUrl(storeInfo);

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 pb-24 pt-5 sm:px-6 sm:pt-7 md:pb-8">
      <h1 className="font-display text-2xl font-extrabold text-[var(--color-ink)]">
        المزيد
      </h1>

      {/* Store Identity Card */}
      <section className="flex items-center gap-3.5 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-5">
        {safeLogoUrl ? (
          <img
            src={safeLogoUrl}
            alt={storeInfo.storeName}
            referrerPolicy="no-referrer"
            className="h-14 w-14 shrink-0 rounded-2xl object-cover"
          />
        ) : (
          <span
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-brand)] text-white"
            aria-hidden="true"
          >
            <ShoppingBag className="h-7 w-7 stroke-[2]" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="font-display text-xl font-extrabold text-[var(--color-ink)]">
            {storeInfo.storeName}
          </h2>
          <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-[var(--color-brand)]">
            <Store className="h-3.5 w-3.5 shrink-0" />
            <span>استلام من المحل فقط</span>
          </p>
        </div>
      </section>

      {/* Pickup Note / About Text */}
      {storeInfo.pickupNote.trim() && (
        <section className="flex items-start gap-3 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-soft)] text-[var(--color-brand)]">
            <Info className="h-5 w-5" />
          </span>
          <p className="pt-1 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            {storeInfo.pickupNote}
          </p>
        </section>
      )}

      {/* Store Details */}
      <section className="divide-y divide-[var(--color-border-subtle)] overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-white">
        {storeInfo.openingHours.trim() && (
          <div className="flex items-start gap-3 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-soft)] text-[var(--color-brand)]">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[var(--color-ink)]">مواعيد العمل</h3>
              <p className="mt-0.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                {storeInfo.openingHours}
              </p>
            </div>
          </div>
        )}

        {storeInfo.address.trim() && (
          <div className="flex items-start gap-3 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-soft)] text-[var(--color-brand)]">
              <MapPin className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-[var(--color-ink)]">عنوان الاستلام</h3>
              <p className="mt-0.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                {storeInfo.address}
              </p>
              {safeMapsUrl && (
                <a
                  href={safeMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2.5 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-xs font-bold text-[var(--color-brand)] transition-colors hover:bg-[var(--color-brand-soft)]"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span>موقع المحل على الخريطة</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" />
                </a>
              )}
            </div>
          </div>
        )}

        {!storeInfo.address.trim() && safeMapsUrl && (
          <div className="flex items-start gap-3 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-soft)] text-[var(--color-brand)]">
              <MapPin className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-[var(--color-ink)]">موقع المحل</h3>
              <a
                href={safeMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-xs font-bold text-[var(--color-brand)] transition-colors hover:bg-[var(--color-brand-soft)]"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>موقع المحل على الخريطة</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" />
              </a>
            </div>
          </div>
        )}

        {telHref && (
          <div className="flex items-center justify-between gap-3 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-soft)] text-[var(--color-brand)]">
                <Phone className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[var(--color-ink)]">رقم الهاتف</h3>
                <p
                  dir="ltr"
                  className="mt-0.5 truncate text-start font-mono text-sm font-bold text-[var(--color-ink-muted)]"
                >
                  {storeInfo.phoneNumber.trim()}
                </p>
              </div>
            </div>
            <a
              href={telHref}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-xs font-bold text-[var(--color-ink)] transition-colors hover:border-[var(--color-brand)] hover:text-[var(--color-brand)]"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" />
              <span>اتصال</span>
            </a>
          </div>
        )}
      </section>

      {/* Support / Complaints WhatsApp CTA */}
      <section className="rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4">
        <a
          href={feedbackUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-brand)] px-4 text-sm font-bold text-white transition-colors hover:bg-[var(--color-brand-hover)] active:scale-[0.99]"
        >
          <MessageCircle className="h-5 w-5 shrink-0" />
          <span>الشكاوى والاقتراحات / تواصل عبر واتساب</span>
        </a>
      </section>

      {/* Install App Shortcut when eligible */}
      <div className="flex justify-center pt-1">
        <PWAInstallButton storeName={storeInfo.storeName} />
      </div>
    </main>
  );
}
