import { useEffect } from 'react';
import { Layout } from '../components/Layout';
import { Illustration } from '../components/Illustration';
import { PageTransitionLink as Link } from '../components/PageTransition';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function HomePage() {
  useDocumentTitle('bitsNbits | Turn Your Notes into Daily Recall');

  useEffect(() => {
    document.body.classList.add('home-page');
    return () => {
      document.body.classList.remove('home-page');
    };
  }, []);

  useEffect(() => {
    if (
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) return;

    const sections = document.querySelectorAll<HTMLElement>(
      '.home-main > .tgg-guide, .home-main .hm-journey-step, .home-main > .hm-pillars, .home-main > .hm-band',
    );
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        (entry.target as HTMLElement).dataset.scrollReveal = 'visible';
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -32px 0px', threshold: 0.05 });

    sections.forEach((section) => {
      if (section.getBoundingClientRect().top < window.innerHeight - 32) return;
      section.dataset.scrollReveal = 'pending';
      observer.observe(section);
    });

    return () => {
      observer.disconnect();
      sections.forEach((section) => delete section.dataset.scrollReveal);
    };
  }, []);

  return (
    <Layout
      homeMode
      footerLinks={[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Upload', to: '/upload' },
        { label: 'Quiz', to: '/quiz' },
        { label: 'Progress', to: '/progress' },
      ]}
    >
      <section className="hm-hero" aria-label="Welcome to bitsNbits">
        <div className="hm-hero-copy">
          <h1 className="hm-hero-title">Turn your notes into daily recall.</h1>
          <p className="hm-hero-sub">
            Your notes, transformed into practice questions. Track your accuracy as you improve.
          </p>
          <div className="hm-hero-actions">
            <Link
              className="btn btn-primary btn-hero"
              to="/quiz"
            >
                <span className="hero-cta-shine" aria-hidden="true" />
                <span className="hero-cta-content">
                  Start practising
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M3 8h10M8 3l5 5-5 5" />
              </svg>
                </span>
            </Link>
            <Link className="btn btn-secondary btn-hero" to="/upload">
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M8 10V2.5M5 5.5l3-3 3 3M2.5 9.5v3A1.5 1.5 0 0 0 4 14h8a1.5 1.5 0 0 0 1.5-1.5v-3" />
              </svg>
              Upload notes
            </Link>
          </div>
        </div>

        <Illustration name="exams" maxWidthDesktop={520} maxWidthMobile={280} className="illustration-home" />
      </section>

      <section className="tgg-guide" aria-label="How bitsNbits works">
        <div className="tgg-guide-copy">
          <h2 className="hm-section-heading">How bitsNbits works</h2>
          <p className="tgg-guide-lead">
            bitsNbits is not a static question bank. It is where your own study notes become active recall.
          </p>
        </div>

        <ol className="tgg-steps">
            <li className="tgg-step">
              <span className="tgg-step-num">1</span>
              <div>
                <strong>Upload your notes.</strong> Add handwritten pages, rough notes, or lecture PDFs by subject.
              </div>
            </li>
            <li className="tgg-step">
              <span className="tgg-step-num">2</span>
              <div>
                <strong>Generate clean questions.</strong> Turn key concepts into single-select MCQ and exact-match MSQ items.
              </div>
            </li>
            <li className="tgg-step">
              <span className="tgg-step-num">3</span>
              <div>
                <strong>Practise with instant keys.</strong> Shuffled options, zero negative marking, and source-linked explanations.
              </div>
            </li>
            <li className="tgg-step">
              <span className="tgg-step-num">4</span>
              <div>
                <strong>Fill your 20 recall squares.</strong> Build a daily streak and track 30-day accuracy without clutter.
              </div>
            </li>
            <li className="tgg-step">
              <span className="tgg-step-num">5</span>
              <div>
                <strong>Drill your weak points.</strong> Spot low-accuracy topics and active mistakes, then clear them in one click.
              </div>
            </li>
        </ol>


      </section>

      <section className="hm-journey" aria-label="Step-by-step study journey">
        <div className="hm-journey-head">
          <h2 className="hm-section-heading">Your study journey, step by step</h2>
          <p className="hm-section-sub">
            From raw class notes to cleared mistakes, every stage stays focused on one clear action.
          </p>
        </div>

        <article className="hm-journey-step">
          <div className="hm-journey-copy">
            <span className="hm-journey-kicker">Step 01 · Note Ingestion</span>
            <h3 className="hm-journey-title">Upload PDFs, scans, or phone photos</h3>
            <p className="hm-journey-text">
              Pick a subject, optional topic, and note type. The staged extraction pipeline reads your pages and turns
              key definitions, formulas, and edge cases into structured questions.
            </p>
            <Link className="btn btn-secondary" to="/upload">
              Go to Upload
            </Link>
          </div>
          <div className="hm-journey-media">
            <Illustration name="data-extraction-once" maxWidthDesktop={460} maxWidthMobile={320} />
          </div>
        </article>

        <article className="hm-journey-step is-reversed">
          <div className="hm-journey-copy">
            <span className="hm-journey-kicker">Step 02 · Focused Setup</span>
            <h3 className="hm-journey-title">Filter by subject, topic, and MCQ or MSQ</h3>
            <p className="hm-journey-text">
              Choose a quick 5-question warm-up or a full 20-question daily sprint. Options shuffle on every attempt so
              you recall concepts rather than memorizing option letters.
            </p>
            <Link className="btn btn-secondary" to="/quiz">
              Configure a quiz
            </Link>
          </div>
          <div className="hm-journey-media">
            <Illustration name="choose-animate" maxWidthDesktop={460} maxWidthMobile={300} />
          </div>
        </article>

        <article className="hm-journey-step">
          <div className="hm-journey-copy">
            <span className="hm-journey-kicker">Step 03 · Instant Feedback</span>
            <h3 className="hm-journey-title">Exact-match MSQ grading with source references</h3>
            <p className="hm-journey-text">
              Check your answer immediately with zero negative marking, read the explanation, and jump straight back to
              the exact page in your uploaded notes.
            </p>
          </div>
          <div className="hm-journey-media">
            <Illustration name="online-test" maxWidthDesktop={460} maxWidthMobile={300} />
          </div>
        </article>

        <article className="hm-journey-step is-reversed">
          <div className="hm-journey-copy">
            <span className="hm-journey-kicker">Step 04 · Daily Habit</span>
            <h3 className="hm-journey-title">Fill 20 recall squares and protect your streak</h3>
            <p className="hm-journey-text">
              Every answered question fills a square in your daily grid. Track your 30-day accuracy trend and daily
              activity heatmap on your dedicated Dashboard.
            </p>
            <Link className="btn btn-secondary" to="/dashboard">
              Open dashboard
            </Link>
          </div>
          <div className="hm-journey-media">
            <Illustration name="turn-back-time" maxWidthDesktop={460} maxWidthMobile={300} className="hm-journey-illus-sm" />
          </div>
        </article>

        <article className="hm-journey-step">
          <div className="hm-journey-copy">
            <span className="hm-journey-kicker">Step 05 · Targeted Review</span>
            <h3 className="hm-journey-title">Inspect weak topics and clear active mistakes</h3>
            <p className="hm-journey-text">
              Wrong answers stay queued in your Mistakes drill until you solve them correctly, while Progress highlights
              the exact topics that need another pass.
            </p>
            <Link className="btn btn-secondary" to="/progress?tab=mistakes">
              Review Progress
            </Link>
          </div>
          <div className="hm-journey-media">
            <Illustration name="peek-inside" maxWidthDesktop={460} maxWidthMobile={320} className="hm-journey-illus-sm" />
          </div>
        </article>
      </section>

      <section className="hm-pillars" aria-label="Core study workflow">
        <div className="hm-pillars-head">
          <h2 className="hm-section-heading">Built for real study sessions</h2>
          <p className="hm-section-sub">
            Designed for phones and laptops so you can revise between classes or sit focused topic drills.
          </p>
        </div>
        <div className="hm-pillars-grid">
          <article className="hm-pillar-card">
            <div className="hm-pillar-illus">
              <Illustration name="text-files" maxWidthDesktop={320} maxWidthMobile={240} />
            </div>
            <h3 className="hm-pillar-title">Your notes, any format</h3>
            <p className="hm-pillar-copy">
              Drop handwritten scans, professor slides, or short formula sheets. Track every batch from reading to
              verified questions.
            </p>
          </article>
          <article className="hm-pillar-card">
            <div className="hm-pillar-illus">
              <Illustration name="online-test-bro" maxWidthDesktop={320} maxWidthMobile={240} />
            </div>
            <h3 className="hm-pillar-title">Responsive on every screen</h3>
            <p className="hm-pillar-copy">
              Keyboard shortcuts (1–4 and Enter) on desktop, compact top navigation and 44px tap targets on phones,
              with zero horizontal scrolling.
            </p>
          </article>
          <article className="hm-pillar-card">
            <div className="hm-pillar-illus">
              <Illustration name="confident-presenter" maxWidthDesktop={320} maxWidthMobile={240} />
            </div>
            <h3 className="hm-pillar-title">Mistakes clear as you learn</h3>
            <p className="hm-pillar-copy">
              Every wrong answer stays in your mistakes queue until you solve it right, while weak topics surface first
              in Progress.
            </p>
          </article>
        </div>
      </section>

      <section className="hm-band" aria-label="Start your recall streak">
        <div className="hm-band-inner">
          <div className="hm-band-copy-col">
            <h2 className="hm-band-title">Built for any field, starting with GATE CSE.</h2>
            <p className="hm-band-copy">
              Whether you are revising DBMS, OS, Algorithms, DSAI, or Physics, your own notes stay the source of truth.
            </p>
            <div className="hm-band-actions">
              <Link className="btn btn-primary" to="/dashboard">
                Open dashboard
              </Link>
              <Link className="btn btn-secondary" to="/upload">
                Upload your first notes
              </Link>
            </div>
          </div>
          <Illustration name="exams-rafiki" maxWidthDesktop={360} maxWidthMobile={260} className="hm-band-illus" />
        </div>
      </section>
    </Layout>
  );
}
