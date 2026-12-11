// Home / landing page (hero with looping quiz carousel, course marquee, release highlights, how-it-works). Route: /
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Flag, History, Layers, Repeat, Search, Sparkles, Target, Trophy } from 'lucide-react'
import { useCourses, useCoursesWithContent, useHomeStats } from '../hooks/queries'
import t from '../content/home.json'
import news from '../content/news.json'

const MODE_BADGE_TONE = {
  brand: 'bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border-brand-200/70 dark:border-brand-800/70',
  rose: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-900/70',
  amber: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/70',
}

const SLIDE_INTERVAL_MS = 5000

const STEP_ICON_MAP = {
  search: {
    Icon: Search,
    tone: 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border-sky-200/80 dark:border-sky-800/70',
  },
  layers: {
    Icon: Layers,
    tone: 'bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 border-brand-200/80 dark:border-brand-800/70',
  },
  target: {
    Icon: Target,
    tone: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-200/80 dark:border-amber-800/70',
  },
}

const NEWS_ICON_MAP = {
  trophy: {
    Icon: Trophy,
    tone: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-200/80 dark:border-amber-800/70',
  },
  repeat: {
    Icon: Repeat,
    tone: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-200/80 dark:border-rose-900/70',
  },
  flag: {
    Icon: Flag,
    tone: 'bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 border-teal-200/80 dark:border-teal-800/70',
  },
  history: {
    Icon: History,
    tone: 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border-sky-200/80 dark:border-sky-800/70',
  },
}

function Home() {
  const stats = useHomeStats()

  const hasStats = stats.tests != null || stats.courses != null || stats.users != null

  return (
    <div>
      {/* HERO — copy left, live quiz preview right.
          overflow-hidden because the glow sits on -inset-6, so on narrow screens
          it reaches past the viewport and pushes out a horizontal scrollbar.
          Clipping a blurred, low-opacity decoration is invisible. */}
      <section className="pt-10 sm:pt-14 lg:pt-20 pb-14 overflow-hidden">
        <div className="grid lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          <div className="lg:col-span-6 text-center lg:text-left animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 dark:border-brand-900 bg-brand-50 dark:bg-brand-950/40 px-3 py-1 text-xs font-semibold text-brand-700 dark:text-brand-300">
              {t.hero.badge}
            </span>

            <h1 className="mt-5 text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.1]">
              {t.hero.titlePrefix}{' '}
              {/* The highlight is painted behind the text so the letters keep
                  full contrast in both themes. */}
              <span className="relative inline-block">
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-1 h-3 sm:h-4 bg-brand-400/40 dark:bg-brand-500/30 -rotate-1 rounded-sm"
                />
                <span className="relative">{t.hero.titleHighlight}</span>
              </span>
              ,{' '}{t.hero.titleSuffix}{' '}
              <span className="text-brand-600 dark:text-brand-400">{t.hero.brand}</span>
            </h1>

            <p className="mt-5 text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto lg:mx-0">
              {t.hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap gap-3 justify-center lg:justify-start">
              <Link
                to="/courses"
                className="group inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-700 active:translate-y-px text-white font-semibold px-6 py-3 rounded-xl shadow-md shadow-brand-600/20 transition-all"
              >
                {t.hero.ctaPractice}
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center px-6 py-3 rounded-xl font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {t.hero.ctaHow}
              </a>
            </div>

            {hasStats && (
              <div className="mt-10 flex flex-wrap gap-8 sm:gap-10 justify-center lg:justify-start">
                {stats.tests != null && <HeroStat value={stats.tests} label={t.hero.statTests} />}
                {stats.courses != null && <HeroStat value={stats.courses} label={t.hero.statCourses} />}
                {stats.users != null && <HeroStat value={stats.users} label={t.hero.statUsers} />}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 animate-fade-up" style={{ animationDelay: '0.12s' }}>
            <QuizPreview />
          </div>
        </div>
      </section>

      {/* Seamless infinite course marquee loop */}
      <CourseMarquee />

      {/* ΝΕΑ & ΤΙ ΕΡΧΕΤΑΙ — αντικατέστησε το EXAM SIMULATION κομμάτι.
          Το περιεχόμενο ζει στο content/news.json, που τροφοδοτεί και το
          Roadmap του /info: μία λίστα να ενημερώνεις, όχι δύο που ξεφεύγουν. */}
      <NewsSection />

      {/* HOW IT WORKS — 3 cohesive step cards matching Hero & NewsSection.
          scroll-mt clears the sticky header when the hero link jumps here. */}
      <section
        id="how-it-works"
        className="scroll-mt-24 py-14 lg:py-16 animate-fade-up"
        style={{ animationDelay: '0.16s' }}
      >
        <div className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center rounded-full border border-brand-200 dark:border-brand-800/80 bg-brand-50/70 dark:bg-brand-950/40 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300">
            {t.howItWorks.eyebrow}
          </span>
          <h2 className="mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            {t.howItWorks.title}
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {t.howItWorks.subtitle}
          </p>
        </div>

        <ol className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {t.howItWorks.steps.map((step, i) => (
            <Step
              key={step.number}
              number={step.number}
              icon={step.icon}
              title={step.title}
              body={step.body}
              delayMs={i * 75}
            />
          ))}
        </ol>

        <div className="mt-8 text-center">
          <Link
            to="/courses"
            className="group inline-flex items-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 active:translate-y-px px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/20 transition-all"
          >
            <span>{t.howItWorks.cta}</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </section>
    </div>
  )
}

/*
 * Μόνο ό,τι μπήκε στην τρέχουσα έκδοση. Τα επόμενα ζουν στο roadmap του /info:
 * η Αρχική απαντά «τι καινούργιο έχει τώρα», όχι «τι σχεδιάζουμε» -- ένας
 * επισκέπτης που βλέπει μισή σελίδα υποσχέσεις δεν ξέρει τι μπορεί να κάνει.
 */
function NewsSection() {
  const release = news.releases.find((r) => r.version === news.currentVersion)
  if (!release || release.items.length === 0) return null

  return (
    <section className="py-14">
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-gradient-to-br from-brand-50/90 via-white to-slate-50/80 dark:from-brand-950/40 dark:via-slate-900 dark:to-slate-950/80 p-6 sm:p-10 shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-brand-400/15 dark:bg-brand-500/10 blur-3xl"
        />

        <div className="relative text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 dark:border-brand-800/80 bg-white/85 dark:bg-slate-900/80 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300 shadow-xs">
            <span>{news.home.eyebrow}</span>
            <span className="font-mono normal-case tracking-normal px-1.5 py-0.5 rounded-full bg-brand-100/80 dark:bg-brand-900/60 text-brand-800 dark:text-brand-200">
              v{release.version}
            </span>
          </div>

          <h2 className="mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
            {news.home.title}:{' '}
            <span className="text-brand-600 dark:text-brand-400">{release.title}</span>
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {news.home.subtitle}
          </p>
        </div>

        <ul className="relative mt-9 grid sm:grid-cols-2 gap-4">
          {release.items.map((item, idx) => {
            const meta = NEWS_ICON_MAP[item.icon]
            const Icon = meta?.Icon || Sparkles
            const iconTone =
              meta?.tone ||
              'bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 border-brand-200/80 dark:border-brand-800/70'

            const cardBody = (
              <>
                <div className="flex items-start gap-3.5">
                  <span
                    aria-hidden="true"
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${iconTone}`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-brand-700 dark:group-hover:text-brand-300 transition-colors">
                      {item.title}
                    </p>
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.body}
                    </p>
                  </div>
                </div>

                {item.to && item.cta && (
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs font-semibold text-brand-600 dark:text-brand-400">
                    <span>{item.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                )}
              </>
            )

            return (
              <li
                key={item.title}
                className="flex animate-fade-up"
                style={{ animationDelay: `${idx * 65}ms` }}
              >
                {item.to ? (
                  <Link
                    to={item.to}
                    className="group flex flex-col justify-between w-full rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-5 shadow-xs hover:shadow-md hover:border-brand-300 dark:hover:border-brand-700/80 hover:-translate-y-0.5 transition-all duration-200"
                  >
                    {cardBody}
                  </Link>
                ) : (
                  <div className="group flex flex-col justify-between w-full rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-5 shadow-xs">
                    {cardBody}
                  </div>
                )}
              </li>
            )
          })}
        </ul>

        <div className="relative mt-8 text-center">
          <Link
            to="/info#roadmap"
            className="group inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-700 dark:hover:text-brand-300 transition-colors"
          >
            <span>{news.home.ctaInfo}</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </section>
  )
}

function HeroStat({ value, label }) {
  return (
    <div className="text-center lg:text-left">
      <p className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
        {value.toLocaleString('el-GR')}
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-[9rem]">{label}</p>
    </div>
  )
}

function CourseMarquee() {
  const { data: courses = [] } = useCourses()
  const { data: withContentIds } = useCoursesWithContent()

  const activeCourses = courses
    .filter((c) => !withContentIds || withContentIds.size === 0 || withContentIds.has(c.id))
    .slice(0, 14)
    .map((c) => ({ id: c.id, name: c.name, to: `/courses/${c.id}/start` }))

  const items =
    activeCourses.length >= 4
      ? activeCourses
      : t.hero.marqueeFallback.map((name, i) => ({ id: `fb-${i}`, name, to: '/courses' }))

  const loopItems = [...items, ...items]

  return (
    <section
      aria-label="Μαθήματα με διαθέσιμο υλικό"
      className="py-4 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
    >
      <div className="group flex w-max animate-marquee hover:[animation-play-state:paused]">
        {loopItems.map((item, idx) => (
          <Link
            key={`${item.id}-${idx}`}
            to={item.to}
            tabIndex={idx >= items.length ? -1 : undefined}
            aria-hidden={idx >= items.length ? true : undefined}
            className="mx-2 inline-flex items-center gap-2 rounded-full border border-slate-200/90 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 shadow-xs hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-700 dark:hover:text-brand-300 transition-colors shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-brand-500 shrink-0" aria-hidden="true" />
            <span>{item.name}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}

/*
 * Interactive auto-looping mini-quiz carousel showcasing real study modes
 * (Simulation, Mistakes Quiz, Midterm). Pauses on hover/focus and respects reduced motion.
 */
function QuizPreview() {
  const demos = t.hero.demos
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused || demos.length <= 1) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % demos.length)
    }, SLIDE_INTERVAL_MS)
    return () => clearInterval(id)
  }, [paused, demos.length])

  const demo = demos[index] || demos[0]
  const modeTone = MODE_BADGE_TONE[demo.modeTone] || MODE_BADGE_TONE.brand
  const totalSlides = demos.length || 1
  const progressFrom = index / totalSlides
  const progressTo = (index + 1) / totalSlides

  return (
    <div
      className="relative mx-auto max-w-md lg:max-w-full"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        aria-hidden="true"
        className="absolute -inset-6 rounded-[2.5rem] bg-brand-400/20 dark:bg-brand-500/10 blur-2xl animate-float"
      />
      <div className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
        {/* Step-proportional auto-advance progress bar (1/3 -> 2/3 -> 3/3 -> reset) */}
        <div className="h-1 w-full bg-slate-100 dark:bg-slate-800/80 overflow-hidden" aria-hidden="true">
          <div
            key={index}
            style={{
              '--progress-from': progressFrom,
              '--progress-to': progressTo,
              animationPlayState: paused ? 'paused' : 'running',
            }}
            className="h-full w-full bg-gradient-to-r from-brand-500 to-emerald-400 animate-slide-progress"
          />
        </div>

        <div key={index} className="p-5 sm:p-6 animate-reveal">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                {demo.course}
              </span>
              {demo.mode && (
                <span className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[10px] font-bold ${modeTone}`}>
                  {demo.mode}
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
              <span aria-hidden="true">⏱</span>
              {demo.timer}
            </span>
          </div>

          <p className="mt-4 text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
            {demo.question}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{demo.progress}</p>

          <ul className="mt-4 space-y-2">
            {demo.options.map((option) => {
              const isCorrect = option.key === demo.correctKey
              return (
                <li
                  key={option.key}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                    isCorrect
                      ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isCorrect
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                    aria-hidden="true"
                  >
                    {isCorrect ? '✓' : option.key}
                  </span>
                  <span className="font-mono">{option.text}</span>
                </li>
              )
            })}
          </ul>

          <p className="mt-4 rounded-xl border border-brand-200 dark:border-brand-900 bg-brand-50 dark:bg-brand-950/40 px-3 py-2.5 text-[11px] leading-relaxed text-brand-800 dark:text-brand-200">
            {demo.explanation}
          </p>
        </div>

        {/* Carousel dot indicators */}
        <div className="px-5 sm:px-6 pb-4 flex items-center justify-center gap-2">
          {demos.map((d, i) => {
            const active = i === index
            return (
              <button
                key={d.course}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Προεπισκόπηση ${i + 1}: ${d.course}`}
                aria-current={active ? 'true' : undefined}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  active
                    ? 'w-7 bg-brand-600 dark:bg-brand-400'
                    : 'w-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600'
                }`}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}

function Step({ number, icon, title, body, delayMs = 0 }) {
  const meta = STEP_ICON_MAP[icon]
  const Icon = meta?.Icon || Sparkles
  const iconTone =
    meta?.tone ||
    'bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 border-brand-200/80 dark:border-brand-800/70'

  return (
    <li
      style={{ animationDelay: `${delayMs}ms` }}
      className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-6 shadow-xs hover:shadow-md hover:border-brand-300/80 dark:hover:border-brand-700/70 hover:-translate-y-0.5 transition-all duration-200 flex flex-col animate-fade-up"
    >
      <div className="flex items-center justify-between gap-3">
        <span
          aria-hidden="true"
          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconTone}`}
        >
          <Icon className="w-5 h-5" />
        </span>
        <span className="font-mono text-xs font-bold tracking-wider px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 tabular-nums">
          {number}
        </span>
      </div>
      <h3 className="mt-5 font-bold text-slate-900 dark:text-slate-100 text-base leading-snug">
        {title}
      </h3>
      <p className="mt-2 text-slate-600 dark:text-slate-400 text-xs sm:text-sm leading-relaxed">
        {body}
      </p>
    </li>
  )
}

export default Home