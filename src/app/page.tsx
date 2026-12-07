import Image from "next/image";
import Link from "next/link";
import SiteBrand from "@/components/site-brand";
import { listYears } from "@/lib/year";

export default async function Home() {
  const years = await listYears();
  const latestYear = years.at(-1);
  const workbenchHref = latestYear ? `/${latestYear.year}` : "/2026";

  return (
    <main className="app-shell home-shell">
      <header className="topbar">
        <SiteBrand />
        <nav className="year-tabs home-nav" aria-label="Site navigation">
          <Link className="year-tab" href={workbenchHref}>WORKBENCH</Link>
          <a className="year-tab" href="#wizzleby">WIZZLEBY</a>
        </nav>
        <div className="topbar-note"><span className="live-dot" />LOCAL FIRST</div>
      </header>

      <div className="home-wrap">
        <section className="home-hero">
          <div className="home-copy">
            <div className="eyebrow"><span>ADVENT OF CODE</span><span className="eyebrow-rule" /><span>A LOCAL PUZZLE WORKSHOP</span></div>
            <h1>Learn the puzzle.<br /><em>Earn the star.</em></h1>
            <p>One Advent season at a time, one primary language per year. A local workbench for testing ideas, keeping useful evidence, and returning to the code with Wizzleby.</p>
            <Link className="home-primary-link" href={workbenchHref}>OPEN {latestYear?.year ?? 2026} WORKBENCH <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="home-art">
            <Image src="/images/wizzleby-workbench.png" alt="Wizzleby traces a magical software bug while telemetry scrolls across his bracer." width={1536} height={1024} priority />
          </div>
          <span className="home-spark home-spark-one" aria-hidden="true">✦</span>
          <span className="home-spark home-spark-two" aria-hidden="true">✧</span>
        </section>

        <section className="home-section" aria-labelledby="workbench-intro-title">
          <div className="home-section-heading">
            <div className="section-kicker"><span>01</span> THE WORKBENCH</div>
            <h2 id="workbench-intro-title">A place to try, inspect, and try again.</h2>
            <p>Each year gets its own language and entry point. Upload a puzzle dataset, run a specific day and part, then return to the exact input and full process output later.</p>
          </div>
          <div className="home-feature-grid">
            <article className="home-feature">
              <span className="feature-number">A</span>
              <h3>Run locally</h3>
              <p>The workbench invokes the year’s configured command on your machine. Your puzzle datasets and attempt history stay local.</p>
            </article>
            <article className="home-feature">
              <span className="feature-number">B</span>
              <h3>Keep the evidence</h3>
              <p>Every attempt saves its input snapshot, command, timing, exit status, stdout, and stderr so the next debugging step has context.</p>
            </article>
            <article className="home-feature">
              <span className="feature-number">C</span>
              <h3>Learn the shape</h3>
              <p>Work through the puzzle’s assumptions, edge cases, and algorithm before reaching for a complete solution.</p>
            </article>
          </div>
        </section>

        <section className="wizzleby-section" id="wizzleby" aria-labelledby="wizzleby-title">
          <div className="wizzleby-quote" aria-hidden="true">✳</div>
          <div className="wizzleby-copy">
            <div className="section-kicker"><span>02</span> YOUR PUZZLE GUIDE</div>
            <h2 id="wizzleby-title">Meet Wizzleby,<br /><em>the Computational Sage.</em></h2>
            <p>Wizzleby is a patient, playful Advent of Code guide who helps you understand the puzzle, discover a path, and review your own code. His default is a progressive hint, not a spoiler.</p>
            <p>His always-on repository instructions keep the same teaching voice available in supported coding agents. The native chat remains where you reason through the next step.</p>
          </div>
          <div className="companion-card">
            <div className="companion-status">ON THE ROADMAP</div>
            <h3>Wizzleby in VS Code</h3>
            <p>A companion extension is planned to give Wizzleby a visual presence beside your editor and connect intentional expressions and puzzle context to the same workbench.</p>
            <span className="companion-note">THE AGENT THINKS. THE WORKBENCH KEEPS THE EVIDENCE. THE EXTENSION GIVES HIM A FACE.</span>
          </div>
        </section>

        <section className="home-steps" aria-label="The puzzle workflow">
          <div><span>01</span><strong>Work in your editor</strong><small>Wizzleby helps you reason through the puzzle.</small></div>
          <b aria-hidden="true">→</b>
          <div><span>02</span><strong>Run an attempt</strong><small>The workbench records the exact input and output.</small></div>
          <b aria-hidden="true">→</b>
          <div><span>03</span><strong>Pick up the thread</strong><small>Bring the evidence back to Wizzleby for your next move.</small></div>
        </section>

        <footer className="home-footer">
          <span>THE STARS ARE EARNED, NOT GIVEN.</span>
          <Link href={workbenchHref}>GO TO THE {latestYear?.year ?? 2026} WORKBENCH <span aria-hidden="true">↗</span></Link>
        </footer>
      </div>
    </main>
  );
}
