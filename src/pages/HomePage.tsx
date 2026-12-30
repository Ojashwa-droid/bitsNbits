import { useLayoutEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useLocation } from 'react-router-dom';
import { PageTransitionLink as Link, usePageNavigate } from '../components/PageTransition';
import { Layout } from '../components/Layout';
import { Illustration } from '../components/Illustration';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useAuth } from '../hooks/useAuth';
import { useDemoAccess } from '../hooks/useDemoAccess';

const JOURNEY_STEPS = [
  { title: 'Your notes, your way', copy: 'Add handwritten notes, lecture notes, PDFs or photos. Use the material you already study from.', illustration: 'text-files' as const },
  { title: 'Pick a quiz', copy: 'Choose what you want to practise. Take on challenging MCQs and MSQs based on your study material.', illustration: 'choose-animate' as const },
  { title: 'Check your answers', copy: 'See whether you got it right. Understand the reasoning behind the answer, not just the correct option.', illustration: 'online-test' as const },
  { title: 'Come back daily', copy: "Build a regular practice habit. You don't always need a long study session to test what you know.", illustration: 'turn-back-time' as const },
  { title: 'Fix your weak spots', copy: 'Revisit questions you got wrong. Spend more time on concepts that need another look.', illustration: 'peek-inside' as const },
];

const HOW_IT_WORKS_STEPS = [
  ['Start with your notes.', 'Add handwritten notes, lecture PDFs or photos, organised by subject and topic.'],
  ["Practise what you've studied.", 'Turn your notes into challenging GATE-style MCQs and MSQs.'],
  ['Test your understanding.', 'Solve questions and understand the reasoning behind each answer.'],
  ['Build a daily rhythm.', 'Fill your 20 recall squares, maintain your streak and track your progress.'],
  ['Work on your weak spots.', 'Revisit incorrect answers and focus on concepts that need more attention.'],
];

function HowItWorksSection() {
  return (
    <section className="home-how" id="how-it-works" aria-labelledby="home-how-heading">
      <div className="home-how-intro">
        <h2 id="home-how-heading">How bitsNbits works</h2>
        <p>Turn what you study into what you practise. Test your understanding, learn from your mistakes, and make revision a daily habit.</p>
      </div>
      <div className="home-how-details">
        <ol className="home-how-list">
          {HOW_IT_WORKS_STEPS.map(([title, copy]) => (
            <li key={title}><strong>{title}</strong> {copy}</li>
          ))}
        </ol>
        <p className="home-how-note"><em>The full workflow is in development. Try sample GATE CSE questions in the current demo.</em></p>
      </div>
    </section>
  );
}

function JourneySection() {
  const reducedMotion = useReducedMotion();

  return (
    <section className="home-journey" id="journey" aria-labelledby="journey-heading">
      <div className="home-section-head home-journey-head">
        <h2 id="journey-heading">From your notes to better practice.</h2>
        <p>A simple idea. Study something, test yourself on it, and keep coming back.</p>
      </div>
      <div className="home-journey-steps">
        {JOURNEY_STEPS.map((step, index) => (
          <motion.article
            key={step.title}
            className={`home-journey-step${index % 2 === 1 ? ' is-reversed' : ''}`}
            initial={reducedMotion ? false : { opacity: 0.82 }}
            whileInView={reducedMotion ? undefined : { opacity: 1 }}
            viewport={{ once: true, amount: 0.25 }}
          >
            <div className="home-journey-copy">
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
            </div>
            <div className="home-journey-image">
              <Illustration name={step.illustration} maxWidthDesktop={250} maxWidthMobile={180} />
            </div>
          </motion.article>
        ))}
      </div>
    </section>
  );
}

export function HomePage() {
  const { status } = useAuth();
  const { pathname } = useLocation();
  const { startDemo } = useDemoAccess();
  const navigate = usePageNavigate();
  const isPublic = status !== 'authenticated';
  useDocumentTitle(pathname === '/home' ? 'bitsNbits | GATE CSE practice' : 'Home | bitsNbits');

  const handleStartDemo = () => {
    startDemo();
    navigate('/demo');
  };

  useLayoutEffect(() => {
    document.body.classList.add('home-page');
    return () => document.body.classList.remove('home-page');
  }, []);

  return (
    <Layout
      homeMode
      minimalFooter={isPublic}
      footerLinks={[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Upload', to: '/upload' },
        { label: 'Quiz', to: '/quiz' },
        { label: 'Progress', to: '/progress' },
      ]}
    >
      <section className="home-hero" aria-labelledby="home-hero-title">
        <div className="home-hero-copy">
          <h1 id="home-hero-title"><span>Your notes.</span> <span>Your questions.</span> <span>Your GATE preparation.</span></h1>
          <p>Your notes shouldn't just sit in a folder. Turn what you study into a way to practise, test yourself and revise.</p>
          <div className="home-hero-actions">
            {isPublic ? <button type="button" className="btn btn-primary btn-hero" onClick={handleStartDemo}>
              <span className="hero-cta-shine" aria-hidden="true" />
              <span className="hero-cta-content">Try the demo</span>
            </button> : <Link className="btn btn-primary btn-hero" to="/quiz">
              <span className="hero-cta-shine" aria-hidden="true" />
              <span className="hero-cta-content">Start practising</span>
            </Link>}
            {isPublic ? <Link className="btn btn-secondary btn-hero" to="/home#how-it-works">See how it works</Link> :
              <Link className="btn btn-secondary btn-hero" to="/upload">Upload your notes</Link>}
          </div>
        </div>
        <Illustration name="exams" maxWidthDesktop={440} maxWidthMobile={280} className="home-hero-art" />
      </section>

      <HowItWorksSection />
      <JourneySection />
      <section className="home-features" aria-labelledby="home-features-heading">
        <div className="home-section-head">
          <h2 id="home-features-heading">Built for real study sessions</h2>
          <p>Make your notes useful for focused practice and daily revision.</p>
        </div>
        <div className="home-feature-grid">
          <article className="home-feature">
            <Illustration name="text-files" maxWidthDesktop={280} maxWidthMobile={200} />
            <h3>Your notes, any format</h3>
            <p>Add handwritten notes, lecture PDFs or photos, organised by subject and topic.</p>
          </article>
          <article className="home-feature">
            <Illustration name="online-test-bro" maxWidthDesktop={280} maxWidthMobile={200} />
            <h3>Practise and improve</h3>
            <p>Practise GATE-style MCQs and MSQs, then review the reasoning behind each answer.</p>
          </article>
          <article className="home-feature">
            <Illustration name="confident-presenter" maxWidthDesktop={280} maxWidthMobile={200} />
            <h3>Build a daily rhythm</h3>
            <p>Fill your 20 recall squares, track your progress and revisit mistakes to strengthen weak topics.</p>
          </article>
        </div>
      </section>

      <section className="home-gate" aria-labelledby="home-gate-heading">
        <div className="home-gate-copy">
          <h2 id="home-gate-heading">Built for any field, starting with GATE CSE.</h2>
          <p>Whether you're revising DBMS, OS or Algorithms, your own notes can be the starting point for practice. We're starting with GATE CSE.</p>
          <div className="home-gate-actions">
            {isPublic ? <>
              <button type="button" className="btn btn-primary" onClick={handleStartDemo}>Try the demo</button>
              <Link className="btn btn-secondary" to="/login">Sign in</Link>
            </> : <>
              <Link className="btn btn-primary" to="/dashboard">Open dashboard</Link>
              <Link className="btn btn-secondary" to="/upload">Upload your first notes</Link>
            </>}
          </div>
        </div>
        <Illustration name="exams-rafiki" maxWidthDesktop={380} maxWidthMobile={245} />
      </section>

    </Layout>
  );
}
