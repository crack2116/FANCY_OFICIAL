import { t, type TranslationKey } from "@lib/i18n/translations"
import type { HomeSecondaryBanner } from "@lib/home-config"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"
import Image from "next/image"

type DepartmentIconKind = "droplet" | "plus" | "paw"

type DepartmentRow = {
  id: string
  index: string
  href: string
  titleKey: TranslationKey
  descriptionKey: TranslationKey
  bg: string
  accentText: string
  icon: DepartmentIconKind
}

const DEPARTMENT_ROWS: DepartmentRow[] = [
  {
    id: "hygiene",
    index: "01",
    href: "/categories/higiene",
    titleKey: "home.banner.pillar.hygiene.title",
    descriptionKey: "home.banner.pillar.hygiene.description",
    bg: "#E6F2FF",
    accentText: "text-[#1D64A8]",
    icon: "droplet",
  },
  {
    id: "health",
    index: "02",
    href: "/categories/salud",
    titleKey: "home.banner.pillar.health.title",
    descriptionKey: "home.banner.pillar.health.description",
    bg: "#E4F7EC",
    accentText: "text-[#0E7A4B]",
    icon: "plus",
  },
  {
    id: "accessories",
    index: "03",
    href: "/categories/accesorios",
    titleKey: "home.banner.pillar.accessories.title",
    descriptionKey: "home.banner.pillar.accessories.description",
    bg: "#ECE8FF",
    accentText: "text-[#5B3FD1]",
    icon: "paw",
  },
]

function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4.5 10h11M11 5.5 15.5 10 11 14.5" />
    </svg>
  )
}

function PawSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 80"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <ellipse cx="40" cy="52" rx="17" ry="13.5" />
      <ellipse cx="19" cy="34" rx="6.8" ry="9" transform="rotate(-18 19 34)" />
      <ellipse cx="32" cy="22" rx="6.2" ry="8.5" transform="rotate(-6 32 22)" />
      <ellipse cx="48" cy="22" rx="6.2" ry="8.5" transform="rotate(6 48 22)" />
      <ellipse cx="61" cy="34" rx="6.8" ry="9" transform="rotate(18 61 34)" />
    </svg>
  )
}

function DepartmentIcon({ kind }: { kind: DepartmentIconKind }) {
  if (kind === "droplet") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M12 3.5c-3.8 4.6-6 7.9-6 10.7a6 6 0 1 0 12 0c0-2.8-2.2-6.1-6-10.7Z" />
      </svg>
    )
  }

  if (kind === "plus") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M12 5v14M5 12h14" />
      </svg>
    )
  }

  return <PawSvg className="h-5 w-5" />
}

/**
 * Playful Fancy Pets daily-care section pairing a framed rounded pet portrait
 * with pastel department cards and display typography matching the catalog rails.
 */
export default function SecondaryBanner({
  banner,
}: {
  banner: HomeSecondaryBanner
}) {
  return (
    <section
      className="relative overflow-hidden border-y border-[#EFE6D8] bg-[var(--surface,#FAF6EF)] py-12 small:py-16"
      aria-labelledby={`${banner.id}-heading`}
    >
      <PawSvg className="pointer-events-none absolute left-[42%] top-8 hidden h-14 w-14 -rotate-12 text-[#F3E2C9] opacity-75 small:block" />
      <PawSvg className="pointer-events-none absolute right-[12%] top-12 hidden h-12 w-12 rotate-12 text-[#F3E2C9] opacity-75 small:block" />

      <div className="site-container relative z-10">
        <div className="grid grid-cols-1 items-center gap-8 small:grid-cols-12 small:gap-10 medium:gap-12">
          <div className="small:col-span-5">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[1.75rem] border border-white/85 bg-[#FDEBD5] shadow-[0_12px_32px_rgba(15,53,46,0.09)] small:aspect-[4/5]">
              <Image
                src={banner.image}
                alt={t(banner.imageAltKey)}
                fill
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="object-cover object-center"
              />
              <span className="absolute left-3.5 top-3.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-[#10B981] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm">
                <PawSvg className="h-3.5 w-3.5 text-white" />
                <span>Cuidado diario</span>
              </span>
            </div>
          </div>

          <div className="small:col-span-7">
            {banner.eyebrowKey ? (
              <div className="inline-flex items-center gap-2.5 text-xs font-extrabold uppercase tracking-[0.12em] text-[#D96B27]">
                <span>{t(banner.eyebrowKey)}</span>
                <span
                  aria-hidden="true"
                  className="h-[2px] w-6 rounded-full bg-[#D96B27]"
                />
              </div>
            ) : null}

            <h2
              id={`${banner.id}-heading`}
              className="mt-2 font-display text-[2.1rem] font-extrabold leading-[1.06] tracking-tight small:text-[2.65rem]"
            >
              <span className="text-[#0E352E]">Baño, cepillado y </span>
              <span className="relative inline-block text-[#F36F21]">
                paseo diario
                <svg
                  viewBox="0 0 28 26"
                  fill="none"
                  className="pointer-events-none absolute -right-7 -top-3.5 h-6 w-6 text-[#F36F21]"
                  aria-hidden="true"
                >
                  <path
                    d="M4 18V5M11 20L19 7M14 23L25 17"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h2>

            <p className="mt-2 max-w-[34rem] text-sm font-medium leading-relaxed text-[#3F524E] small:text-[15.5px]">
              {t(banner.subtitleKey)}
            </p>

            <ul className="mt-6 space-y-3.5">
              {DEPARTMENT_ROWS.map((item) => (
                <li key={item.id}>
                  <LocalizedClientLink
                    href={item.href}
                    style={{ backgroundColor: item.bg }}
                    className="group relative flex items-center justify-between gap-4 overflow-hidden rounded-[1.5rem] border border-white/90 p-4 sm:p-5 shadow-[0_8px_24px_rgba(15,53,46,0.06)] outline-none transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(15,53,46,0.10)] focus-visible:ring-2 focus-visible:ring-[#F36F21]"
                  >
                    <PawSvg className="pointer-events-none absolute right-24 top-2 h-16 w-16 rotate-12 text-white opacity-35" />

                    <div className="relative z-10 min-w-0 flex-1">
                      <span
                        aria-hidden="true"
                        className={clx(
                          "block font-display text-xs font-extrabold leading-none sm:text-sm",
                          item.accentText
                        )}
                      >
                        {item.index}
                      </span>

                      <span className="mt-1 block font-display text-lg font-extrabold leading-tight text-[#0E352E] sm:text-xl">
                        {t(item.titleKey)}
                      </span>

                      <span className="mt-1 block max-w-[30rem] text-xs font-medium leading-relaxed text-[#4A5D58] sm:text-sm">
                        {t(item.descriptionKey)}
                      </span>

                      <span
                        className={clx(
                          "mt-2 inline-flex items-center gap-1.5 text-xs font-bold",
                          item.accentText
                        )}
                      >
                        <span>Ver categoría</span>
                        <ArrowIcon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className="relative z-10 flex h-11 min-w-[68px] shrink-0 items-center justify-center rounded-full bg-white text-[#0E352E] shadow-2xs transition-transform duration-200 group-hover:scale-105"
                    >
                      <DepartmentIcon kind={item.icon} />
                    </span>
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>

            <div className="mt-6">
              <LocalizedClientLink
                href={banner.ctaHref}
                className="inline-flex items-center gap-2 rounded-full border border-[#0E352E]/55 bg-white px-5 py-2.5 text-xs font-bold text-[#0E352E] shadow-2xs outline-none transition-all hover:bg-[#FFF9F2] focus-visible:ring-2 focus-visible:ring-[#F36F21] small:text-[13.5px]"
              >
                <span>{t(banner.ctaKey)}</span>
                <ArrowIcon className="h-4 w-4 text-[#F36F21]" />
              </LocalizedClientLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
