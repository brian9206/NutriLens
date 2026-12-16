import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  ChartColumn,
  CheckCircle2,
  ChevronDown,
  Droplet,
  FileText,
  ImageIcon,
  Lock,
  NotebookText,
  Pencil,
  ScanBarcode,
  ScanLine,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  WifiOff,
} from "lucide-react";
import { auth, signIn } from "@/lib/auth";
import { env } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/ui/logo";
import { NutriScore } from "@/components/ui/nutri-score";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { assertLocale } from "@/lib/i18n/locale";
import { LOCALE_LABELS, LOCALES, localizedHref } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const locale = assertLocale((await params).lang);
  return {
    alternates: {
      canonical: localizedHref("/", locale),
      languages: { en: "/en", "zh-TW": "/zh-TW" },
    },
  };
}

const FEATURE_CARDS = [
  { key: "photo", Icon: Camera },
  { key: "barcode", Icon: ScanBarcode },
  { key: "text", Icon: FileText },
  { key: "diary", Icon: NotebookText },
  { key: "allergens", Icon: ShieldCheck },
  { key: "edit", Icon: Pencil },
  { key: "clarify", Icon: Sparkles },
  { key: "weekly", Icon: ChartColumn },
] as const;

const STEP_CARDS = [
  { key: "one", Icon: ScanLine },
  { key: "two", Icon: Sparkles },
  { key: "three", Icon: NotebookText },
] as const;

const PRIVACY_CARDS = [
  { key: "media", Icon: Lock },
  { key: "share", Icon: Share2 },
  { key: "allergen", Icon: ShieldCheck },
  { key: "zero", Icon: AlertTriangle },
  { key: "control", Icon: Trash2 },
  { key: "device", Icon: WifiOff },
] as const;

const FAQ_ENTRIES = [
  { question: "q1", answer: "a1" },
  { question: "q2", answer: "a2" },
  { question: "q3", answer: "a3" },
  { question: "q4", answer: "a4" },
] as const;

const GRADE_STYLES: Record<string, { backgroundColor: string; color: string }> = {
  A: { backgroundColor: "#038141", color: "#FFFFFF" },
  B: { backgroundColor: "#85BB2F", color: "#101012" },
};

const WEEK_DAYS = ["dayMon", "dayTue", "dayWed", "dayThu", "dayFri", "daySat", "daySun"] as const;
const WEEK_HEIGHTS = [62, 81, 55, 92, 74, 0, 0];


function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.955-1.07 7.94-2.91l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.96H1.1v3.09A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28V6.63H1.1a12 12 0 0 0 0 10.74l4.17-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A11.99 11.99 0 0 0 1.1 6.63l4.17 3.09C6.22 6.88 8.87 4.77 12 4.77Z"
      />
    </svg>
  );
}

function SectionHeading({
  eyebrow,
  title,
  copy,
  align = "left",
}: {
  eyebrow: string;
  title: string;
  copy: string;
  align?: "left" | "center";
}) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <span className="text-xs font-bold uppercase tracking-[0.2em] text-accent">{eyebrow}</span>
      <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-4xl">
        {title}
      </h2>
      <p className="mt-4 text-base leading-7 text-subtle">{copy}</p>
    </div>
  );
}

function DemoMealRow({
  title,
  meta,
  grade,
}: {
  title: string;
  meta: string;
  grade: "A" | "B";
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-hairline bg-panel p-2">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-amber-400/30 via-amber-500/10 to-recovery/20 text-accent">
        <ImageIcon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-semibold text-ink">{title}</p>
        <p className="mt-0.5 truncate text-[10px] text-faint">{meta}</p>
      </div>
      <span
        className="grid size-6 shrink-0 place-items-center rounded-md text-[11px] font-extrabold"
        style={GRADE_STYLES[grade]}
      >
        {grade}
      </span>
    </div>
  );
}

export default async function LandingPage({ params }: { params: Promise<{ lang: string }> }) {
  const locale = assertLocale((await params).lang);
  const session = await auth();
  if (session?.user) redirect("/home");
  const dict = await getDictionary(locale);
  const { marketing } = dict;
  const { demo } = marketing;
  const configured = Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);

  async function googleSignIn() {
    "use server";
    await signIn("google", { redirectTo: "/home" });
  }

  const highlights = [
    {
      value: marketing.highlights.captureValue,
      title: marketing.highlights.captureTitle,
      copy: marketing.highlights.captureCopy,
    },
    {
      value: marketing.highlights.zeroValue,
      title: marketing.highlights.zeroTitle,
      copy: marketing.highlights.zeroCopy,
    },
    {
      value: marketing.highlights.photoValue,
      title: marketing.highlights.photoTitle,
      copy: marketing.highlights.photoCopy,
    },
    {
      value: marketing.highlights.linkValue,
      title: marketing.highlights.linkTitle,
      copy: marketing.highlights.linkCopy,
    },
  ];

  const trustItems = [
    { Icon: ShieldCheck, label: marketing.hero.trustPrivate },
    { Icon: NotebookText, label: marketing.hero.trustInstant },
    { Icon: Smartphone, label: marketing.hero.trustPwa },
  ];

  return (
    <div className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[56rem] overflow-hidden">
        <div className="absolute left-1/2 top-[-18rem] h-[42rem] w-[42rem] -translate-x-1/2 rounded-full bg-accent/[0.09] blur-[120px]" />
        <div className="absolute right-[-12rem] top-[18rem] h-[32rem] w-[32rem] rounded-full bg-recovery/[0.06] blur-[120px]" />
        <div
          className="absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage: "radial-gradient(ellipse 70% 55% at 50% 0%, black, transparent)",
            WebkitMaskImage: "radial-gradient(ellipse 70% 55% at 50% 0%, black, transparent)",
          }}
        />
      </div>

      <header className="sticky top-0 z-40 border-b border-hairline/70 bg-canvas/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-10">
          <Link href={localizedHref("/", locale)} className="flex items-center gap-2.5">
            <BrandLogo />
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-subtle md:flex">
            <a href="#features" className="transition-colors hover:text-ink">{marketing.nav.features}</a>
            <a href="#screens" className="transition-colors hover:text-ink">{marketing.nav.screens}</a>
            <a href="#how" className="transition-colors hover:text-ink">{marketing.nav.how}</a>
            <a href="#privacy" className="transition-colors hover:text-ink">{marketing.nav.privacy}</a>
          </nav>
          <a
            href="#start"
            className="inline-flex h-9 items-center rounded-md border border-hairline bg-raised px-3.5 text-xs font-semibold text-ink transition-colors hover:border-accent/40"
          >
            {marketing.nav.start}
          </a>
        </div>
      </header>
      <section className="relative z-10">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-5 pb-16 pt-10 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-10 lg:pb-24 lg:pt-16">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent/10 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
              <span className="size-1.5 rounded-full bg-accent" />
              {marketing.badge}
            </span>
            <h1 className="mt-6 font-display text-[2.75rem] font-extrabold leading-[1.02] tracking-[-0.055em] text-ink sm:text-6xl xl:text-[4.5rem]">
              {marketing.heroTitle}
              <span className="block text-accent">{marketing.heroAccent}</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-subtle sm:text-lg sm:leading-8">
              {marketing.heroCopy}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <form action={googleSignIn}>
                <Button type="submit" size="lg" disabled={!configured} className="w-full sm:w-auto">
                  <GoogleIcon className="size-[18px]" />
                  {marketing.continueWithGoogle}
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              </form>
              <Button asChild variant="outline" size="lg">
                <a href="#how">
                  {marketing.hero.explore}
                  <ArrowRight className="size-4" aria-hidden />
                </a>
              </Button>
            </div>
            {!configured && (
              <p className="mt-4 max-w-xl rounded-xl border border-accent/15 bg-accent/10 p-3 text-xs leading-5 text-amber-200">
                {marketing.notConfigured}
              </p>
            )}
            <p className="mt-4 max-w-xl text-xs leading-5 text-faint">
              {marketing.agreePrefix}{" "}
              <Link href={localizedHref("/terms", locale)} className="text-subtle underline underline-offset-2 hover:text-ink">
                {marketing.terms}
              </Link>{" "}
              {marketing.and}{" "}
              <Link href={localizedHref("/privacy", locale)} className="text-subtle underline underline-offset-2 hover:text-ink">
                {marketing.privacyPolicy}
              </Link>
              .
            </p>
            <ul className="mt-8 grid gap-2.5 border-t border-hairline pt-6 text-xs text-subtle sm:grid-cols-3">
              {trustItems.map(({ Icon, label }) => (
                <li key={label} className="flex items-center gap-2">
                  <Icon className="size-4 shrink-0 text-accent" aria-hidden />
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative mx-auto w-full max-w-[22rem] lg:mx-0 lg:justify-self-end">
            <div className="relative rounded-[2.6rem] border border-hairline bg-panel p-2 shadow-[0_50px_100px_-30px_rgba(0,0,0,0.9)]">
              <div aria-hidden="true" className="relative overflow-hidden rounded-[2.05rem] border border-hairline bg-canvas">
                <div className="flex items-center justify-between px-5 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">
                  <span>9:41</span>
                  <span className="h-4 w-16 rounded-full border border-hairline bg-black/60" />
                  <span className="flex items-center gap-1">
                    <span className="h-1.5 w-3 rounded-sm bg-faint" />
                    <span className="h-1.5 w-1.5 rounded-sm bg-faint" />
                  </span>
                </div>
                <div className="space-y-3 px-4 pb-4 pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">{demo.today}</p>
                      <p className="mt-0.5 font-display text-lg font-bold tracking-tight text-ink">{demo.greeting}</p>
                    </div>
                    <span className="grid size-8 place-items-center rounded-full border border-hairline bg-raised text-[11px] font-bold text-subtle">
                      A
                    </span>
                  </div>

                  <div className="rounded-2xl border border-hairline bg-panel p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
                        {demo.dailyIntake}
                      </span>
                      <span className="text-[10px] tabular-nums text-faint">{demo.remaining}</span>
                    </div>
                    <p className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink tabular">{demo.calories}</p>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-raised">
                      <div className="h-full w-[59%] rounded-full bg-gradient-to-r from-amber-500 to-amber-300" />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <div className="rounded-lg border border-hairline bg-canvas px-2 py-1.5">
                        <p className="text-[9px] uppercase tracking-wider text-faint">{demo.protein}</p>
                        <p className="mt-0.5 text-xs font-bold tabular text-ink">{demo.proteinValue}</p>
                      </div>
                      <div className="rounded-lg border border-hairline bg-canvas px-2 py-1.5">
                        <p className="text-[9px] uppercase tracking-wider text-faint">{demo.carbs}</p>
                        <p className="mt-0.5 text-xs font-bold tabular text-ink">{demo.carbsValue}</p>
                      </div>
                      <div className="rounded-lg border border-hairline bg-canvas px-2 py-1.5">
                        <p className="text-[9px] uppercase tracking-wider text-faint">{demo.fats}</p>
                        <p className="mt-0.5 text-xs font-bold tabular text-ink">{demo.fatsValue}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-recovery/20 bg-recovery/10 px-3 py-2">
                    <span className="flex items-center gap-2 text-[11px] font-semibold text-subtle">
                      <Droplet className="size-3.5 text-recovery" aria-hidden />
                      {demo.water}
                    </span>
                    <span className="text-[10px] font-semibold tabular text-recovery">{demo.waterValue}</span>
                  </div>

                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">{demo.recent}</p>
                    <div className="space-y-2">
                      <DemoMealRow title={demo.meal1} meta={demo.meal1Meta} grade="A" />
                      <DemoMealRow title={demo.meal2} meta={demo.meal2Meta} grade="B" />
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-xs font-bold text-canvas">
                    <ScanLine className="size-4" aria-hidden />
                    {demo.scanFood}
                  </div>
                </div>
                <div className="mx-auto mb-2 h-1 w-24 rounded-full bg-hairline" />
              </div>
            </div>
            <div
              aria-hidden="true"
              className="absolute -right-4 top-20 hidden w-52 rounded-2xl border border-hairline bg-panel/95 p-3 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.9)] backdrop-blur sm:block xl:-right-10"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-accent">
                  <Sparkles className="size-3" aria-hidden />
                  {demo.aiEstimate}
                </span>
                <span className="text-[9px] tabular text-faint">{demo.confidence}</span>
              </div>
              <div className="mt-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">{demo.resultTitle}</p>
                  <p className="mt-0.5 text-[10px] text-faint">{demo.resultCalories}</p>
                </div>
                <span
                  className="grid size-7 shrink-0 place-items-center rounded-md text-sm font-extrabold"
                  style={GRADE_STYLES.A}
                >
                  A
                </span>
              </div>
              <div className="mt-3 flex items-center gap-1.5 border-t border-hairline pt-2.5 text-[10px] text-subtle">
                <CheckCircle2 className="size-3.5 shrink-0 text-recovery" aria-hidden />
                {demo.autoLogged}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-hairline bg-panel/30">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-5 py-10 sm:px-8 md:grid-cols-4 lg:px-10">
          {highlights.map((item) => (
            <div key={item.title} className="border-l border-hairline pl-4 sm:pl-5">
              <p className="font-display text-3xl font-extrabold tracking-tight text-accent sm:text-4xl">
                {item.value}
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">{item.title}</p>
              <p className="mt-1 text-xs leading-5 text-subtle">{item.copy}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="relative scroll-mt-20 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10">
          <SectionHeading
            eyebrow={marketing.features.eyebrow}
            title={marketing.features.title}
            copy={marketing.features.copy}
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURE_CARDS.map(({ key, Icon }) => (
              <div
                key={key}
                className="group rounded-2xl border border-hairline bg-panel/50 p-5 transition-colors hover:border-accent/30 hover:bg-panel"
              >
                <span className="grid size-10 place-items-center rounded-xl border border-hairline bg-canvas text-accent transition-colors group-hover:border-accent/40">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                <h3 className="mt-4 font-display text-base font-bold tracking-tight text-ink">
                  {marketing.features[key].title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-subtle">{marketing.features[key].copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="screens" className="relative scroll-mt-20 border-y border-hairline bg-panel/30 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10">
          <SectionHeading
            eyebrow={marketing.screens.eyebrow}
            title={marketing.screens.title}
            copy={marketing.screens.copy}
          />
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            <div className="flex flex-col rounded-3xl border border-hairline bg-panel/40 p-2">
              <div className="flex-1 rounded-[1.35rem] border border-hairline bg-canvas p-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">{demo.today}</p>
                      <p className="mt-0.5 font-display text-sm font-bold tracking-tight text-ink">{demo.greeting}</p>
                    </div>
                    <span className="grid size-7 place-items-center rounded-full border border-hairline bg-raised text-[10px] font-bold text-subtle">
                      A
                    </span>
                  </div>
                  <div className="rounded-xl border border-hairline bg-panel p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-subtle">{demo.dailyIntake}</span>
                      <span className="text-[10px] tabular text-faint">{demo.remaining}</span>
                    </div>
                    <p className="mt-1 font-display text-xl font-extrabold tracking-tight text-ink tabular">{demo.calories}</p>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-raised">
                      <div className="h-full w-[59%] rounded-full bg-gradient-to-r from-amber-500 to-amber-300" />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <div className="rounded-lg border border-hairline bg-canvas px-2 py-1.5">
                        <p className="text-[9px] uppercase tracking-wider text-faint">{demo.protein}</p>
                        <p className="mt-0.5 text-xs font-bold tabular text-ink">{demo.proteinValue}</p>
                      </div>
                      <div className="rounded-lg border border-hairline bg-canvas px-2 py-1.5">
                        <p className="text-[9px] uppercase tracking-wider text-faint">{demo.carbs}</p>
                        <p className="mt-0.5 text-xs font-bold tabular text-ink">{demo.carbsValue}</p>
                      </div>
                      <div className="rounded-lg border border-hairline bg-canvas px-2 py-1.5">
                        <p className="text-[9px] uppercase tracking-wider text-faint">{demo.fats}</p>
                        <p className="mt-0.5 text-xs font-bold tabular text-ink">{demo.fatsValue}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-recovery/20 bg-recovery/10 px-3 py-2">
                    <span className="flex items-center gap-2 text-[11px] font-semibold text-subtle">
                      <Droplet className="size-3.5 text-recovery" aria-hidden />
                      {demo.water}
                    </span>
                    <span className="text-[10px] font-semibold tabular text-recovery">{demo.waterValue}</span>
                  </div>
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">{demo.recent}</p>
                    <div className="space-y-2">
                      <DemoMealRow title={demo.meal1} meta={demo.meal1Meta} grade="A" />
                      <DemoMealRow title={demo.meal2} meta={demo.meal2Meta} grade="B" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="px-4 pb-4 pt-5">
                <h3 className="font-display text-base font-bold tracking-tight text-ink">
                  {marketing.screens.dashboard.title}
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-subtle">{marketing.screens.dashboard.copy}</p>
              </div>
            </div>
            <div className="flex flex-col rounded-3xl border border-hairline bg-panel/40 p-2">
              <div className="flex-1 rounded-[1.35rem] border border-hairline bg-canvas p-4">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-amber-400/30 via-amber-500/10 to-recovery/20 text-accent">
                      <ImageIcon className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{demo.resultTitle}</p>
                      <p className="mt-0.5 truncate text-[10px] text-faint">{demo.resultMeta}</p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-hairline bg-panel p-3">
                    <div className="flex items-center justify-between gap-3">
                      <NutriScore rating="A" />
                      <span className="font-display text-lg font-extrabold tabular tracking-tight text-accent">
                        {demo.resultCalories}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[9px] uppercase tracking-wider text-faint">{demo.gradeCaption}</p>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <div className="rounded-lg border border-hairline bg-canvas px-2 py-1.5">
                        <p className="text-[9px] uppercase tracking-wider text-faint">{demo.protein}</p>
                        <p className="mt-0.5 text-xs font-bold tabular text-ink">{demo.proteinValue}</p>
                      </div>
                      <div className="rounded-lg border border-hairline bg-canvas px-2 py-1.5">
                        <p className="text-[9px] uppercase tracking-wider text-faint">{demo.carbs}</p>
                        <p className="mt-0.5 text-xs font-bold tabular text-ink">{demo.carbsValue}</p>
                      </div>
                      <div className="rounded-lg border border-hairline bg-canvas px-2 py-1.5">
                        <p className="text-[9px] uppercase tracking-wider text-faint">{demo.fats}</p>
                        <p className="mt-0.5 text-xs font-bold tabular text-ink">{demo.fatsValue}</p>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-xl border border-accent/20 bg-accent/[0.06] p-3">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-accent">
                      <Sparkles className="size-3.5" aria-hidden />
                      {demo.insightTitle}
                    </p>
                    <p className="mt-1.5 text-[11px] leading-5 text-subtle">{demo.insightCopy}</p>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-recovery/20 bg-recovery/10 px-3 py-2 text-[10px] font-medium text-subtle">
                    <CheckCircle2 className="size-3.5 shrink-0 text-recovery" aria-hidden />
                    {demo.allergenOk}
                  </div>
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">
                      {demo.ingredientsTitle}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {[demo.ingredient1, demo.ingredient2, demo.ingredient3, demo.ingredient4].map((ingredient) => (
                        <span
                          key={ingredient}
                          className="rounded-full border border-hairline bg-panel px-2 py-0.5 text-[9px] text-subtle"
                        >
                          {ingredient}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <div className="px-4 pb-4 pt-5">
                <h3 className="font-display text-base font-bold tracking-tight text-ink">
                  {marketing.screens.result.title}
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-subtle">{marketing.screens.result.copy}</p>
              </div>
            </div>
            <div className="flex flex-col rounded-3xl border border-hairline bg-panel/40 p-2">
              <div className="flex-1 rounded-[1.35rem] border border-hairline bg-canvas p-4">
                <div className="flex h-full flex-col space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-bold tracking-tight text-ink">{demo.weeklyTitle}</p>
                      <p className="mt-0.5 text-[10px] text-faint">{demo.weeklyRange}</p>
                    </div>
                    <ChartColumn className="size-4 text-accent" aria-hidden />
                  </div>
                  <div className="rounded-xl border border-hairline bg-panel p-3">
                    <div className="flex h-28 items-end gap-1.5">
                      {WEEK_HEIGHTS.map((height, index) => (
                        <div key={WEEK_DAYS[index]} className="flex h-full flex-1 flex-col justify-end gap-1.5">
                          <div
                            className={
                              height > 0
                                ? "rounded-t-[4px] bg-gradient-to-t from-amber-500/60 to-amber-400"
                                : "rounded-full bg-hairline"
                            }
                            style={{ height: height > 0 ? `${height}%` : "3px" }}
                          />
                          <span className="text-center text-[9px] text-faint">{demo[WEEK_DAYS[index]]}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    {[demo.loggedDays, demo.average, demo.hydration].map((item) => (
                      <div
                        key={item}
                        className="flex items-center gap-2 rounded-lg border border-hairline bg-panel px-2.5 py-1.5 text-[10px] text-subtle"
                      >
                        <span className="size-1.5 shrink-0 rounded-full bg-accent" />
                        {item}
                      </div>
                    ))}
                  </div>
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">
                      {demo.mostLogged}
                    </p>
                    <div className="space-y-2">
                      {[
                        { label: demo.mostFood1, width: "100%" },
                        { label: demo.mostFood2, width: "64%" },
                        { label: demo.mostFood3, width: "38%" },
                      ].map((food) => (
                        <div key={food.label}>
                          <p className="truncate text-[10px] text-subtle">{food.label}</p>
                          <div className="mt-1 h-1 overflow-hidden rounded-full bg-raised">
                            <div className="h-full rounded-full bg-recovery/70" style={{ width: food.width }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <p className="border-t border-hairline pt-2 text-[10px] leading-4 text-faint">{demo.trendNote}</p>
                </div>
              </div>
              <div className="px-4 pb-4 pt-5">
                <h3 className="font-display text-base font-bold tracking-tight text-ink">
                  {marketing.screens.weekly.title}
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-subtle">{marketing.screens.weekly.copy}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="relative scroll-mt-20 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10">
          <SectionHeading
            align="center"
            eyebrow={marketing.steps.eyebrow}
            title={marketing.steps.title}
            copy={marketing.steps.copy}
          />
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {STEP_CARDS.map(({ key, Icon }, index) => (
              <li key={key} className="rounded-2xl border border-hairline bg-panel/50 p-6">
                <div className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-xl border border-hairline bg-canvas text-accent">
                    <Icon className="size-[18px]" aria-hidden />
                  </span>
                  <span className="font-display text-3xl font-extrabold tracking-tight text-hairline">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-lg font-bold tracking-tight text-ink">
                  {marketing.steps[key].title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-subtle">{marketing.steps[key].copy}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="privacy" className="relative scroll-mt-20 border-y border-hairline bg-panel/30 py-20 sm:py-28">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14 lg:px-10">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <SectionHeading
              eyebrow={marketing.privacySection.eyebrow}
              title={marketing.privacySection.title}
              copy={marketing.privacySection.copy}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {PRIVACY_CARDS.map(({ key, Icon }) => (
              <div key={key} className="rounded-2xl border border-hairline bg-panel/60 p-5">
                <span className="grid size-9 place-items-center rounded-xl border border-hairline bg-canvas text-recovery">
                  <Icon className="size-4" aria-hidden />
                </span>
                <h3 className="mt-4 font-display text-base font-bold tracking-tight text-ink">
                  {marketing.privacySection[key].title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-subtle">{marketing.privacySection[key].copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="relative scroll-mt-20 py-20 sm:py-28">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14 lg:px-10">
          <SectionHeading
            eyebrow={marketing.faq.eyebrow}
            title={marketing.faq.title}
            copy={marketing.faq.copy}
          />
          <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-panel/50">
            {FAQ_ENTRIES.map((entry) => (
              <details key={entry.question} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  <span>{marketing.faq[entry.question]}</span>
                  <ChevronDown
                    className="size-4 shrink-0 text-faint transition-transform group-open:rotate-180"
                    aria-hidden
                 />
                </summary>
                <p className="px-5 pb-5 text-sm leading-6 text-subtle">{marketing.faq[entry.answer]}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="start" className="relative scroll-mt-20 pb-20 pt-4 sm:pb-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10">
          <div className="relative overflow-hidden rounded-3xl border border-hairline bg-panel px-6 py-12 text-center sm:px-12 sm:py-16">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{ background: "radial-gradient(60% 80% at 50% 0%, rgba(251,191,36,0.16), transparent 70%)" }}
            />
            <div className="relative mx-auto max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
                {marketing.cta.eyebrow}
              </span>
              <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-4xl lg:text-5xl">
                {marketing.cta.title}
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-subtle">{marketing.cta.copy}</p>
              <form action={googleSignIn} className="mt-8 flex justify-center">
                <Button type="submit" size="lg" disabled={!configured}>
                  <GoogleIcon className="size-[18px]" />
                  {marketing.continueWithGoogle}
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              </form>
              <p className="mt-4 text-xs text-faint">{marketing.cta.note}</p>
            </div>
          </div>
        </div>
      </section>

      <footer className="relative border-t border-hairline">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:px-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <Link href={localizedHref("/", locale)} className="flex items-center gap-2.5">
              <BrandLogo />
            </Link>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-subtle">
              <Link href={localizedHref("/privacy", locale)} className="transition-colors hover:text-ink">
                {marketing.privacy}
              </Link>
              <Link href={localizedHref("/terms", locale)} className="transition-colors hover:text-ink">
                {marketing.terms}
              </Link>
              <span className="hidden h-4 w-px bg-hairline sm:block" />
              <span className="text-xs text-faint">{marketing.footer.language}</span>
              {LOCALES.map((code) => (
                <Link
                  key={code}
                  href={localizedHref("/", code)}
                  className={cn(
                    "text-sm transition-colors hover:text-ink",
                    code === locale ? "text-accent" : "text-subtle",
                  )}
                >
                  {LOCALE_LABELS[code]}
                </Link>
              ))}
            </div>
          </div>
          <div className="mt-8 flex flex-col gap-2 border-t border-hairline pt-6 text-xs leading-5 text-faint sm:flex-row sm:items-center sm:justify-between">
            <span>{marketing.footer.attribution}</span>
            <span>{marketing.disclaimer}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
