"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import SiteBrand from "@/components/site-brand";
import type { AttemptRecord, AttemptSummary } from "@/lib/attempts";
import { summarizeAttempt } from "@/lib/attempts";
import type { AdventContext } from "@/lib/advent-context";
import type { Dataset, YearConfig } from "@/lib/year";

type YearLink = { year: number; language: string };

const days = Array.from({ length: 25 }, (_, index) => index + 1);
const heroPreferenceKey = "wizzleby-workbench-hero";
const prettyLanguage = (language: string) => language.charAt(0).toUpperCase() + language.slice(1);

function Snowflake({ small = false }: { small?: boolean }) {
  return <span className={small ? "snowflake snowflake-small" : "snowflake"} aria-hidden="true">✳</span>;
}

export default function YearWorkbench({ config, initialDatasets, initialAttempts, initialStars, initialContext, years }: { config: YearConfig; initialDatasets: Dataset[]; initialAttempts: AttemptSummary[]; initialStars: number; initialContext: AdventContext | null; years: YearLink[] }) {
  const [datasets, setDatasets] = useState(initialDatasets);
  const [attempts, setAttempts] = useState(initialAttempts);
  const [totalStars, setTotalStars] = useState(initialStars);
  const [starSaving, setStarSaving] = useState(false);
  const [adventContext, setAdventContext] = useState(initialContext);
  const [day, setDay] = useState(1);
  const [part, setPart] = useState(1);
  const [sameAsPart1, setSameAsPart1] = useState(false);
  const [inputText, setInputText] = useState("");
  const [inputDirty, setInputDirty] = useState(false);
  const [inputLoading, setInputLoading] = useState(false);
  const [inputBusy, setInputBusy] = useState(false);
  const [inputError, setInputError] = useState("");
  const [inputEditorOpen, setInputEditorOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<AttemptRecord | null>(null);
  const [loadingAttemptId, setLoadingAttemptId] = useState<string | null>(null);
  const [copiedAttemptId, setCopiedAttemptId] = useState<string | null>(null);
  const [heroExpanded, setHeroExpanded] = useState(true);
  const [heroPreferenceLoaded, setHeroPreferenceLoaded] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const selectedPuzzleRef = useRef({ day: 1, part: 1 });
  const reopenPending = useRef(false);
  const inputPart = part === 2 && sameAsPart1 ? 1 : part;
  const currentDatasets = useMemo(() => datasets.filter((dataset) => dataset.day === day && dataset.part === inputPart), [datasets, day, inputPart]);
  const currentAttempts = useMemo(() => attempts.filter((attempt) => attempt.day === day && attempt.part === part), [attempts, day, part]);
  const activeDataset = currentDatasets[0];
  const currentStarOrdinal = (day - 1) * 2 + part;
  const currentStarEarned = totalStars >= currentStarOrdinal;
  const isNextStar = totalStars + 1 === currentStarOrdinal;
  const hasCurrentRun = currentAttempts.length > 0;
  const currentRunBusy = busy && selectedPuzzleRef.current.day === day && selectedPuzzleRef.current.part === part;
  const inputBytes = new TextEncoder().encode(inputText).byteLength;
  const inputTooLarge = inputBytes > 1_000_000;
  const isClojureYear = config.language.toLowerCase() === "clojure";
  const heroImageSrc = isClojureYear ? "/images/wizzleby-clojure-workbench.png" : "/images/wizzleby-workbench.png";
  const heroImageAlt = isClojureYear
    ? "Wizzleby explores nested Lisp forms and persistent data structures while telemetry scrolls across his bracer."
    : "Wizzleby studies a magical code diagram while telemetry scrolls across his touchpad bracer.";

  useEffect(() => {
    try {
      if (window.localStorage.getItem(heroPreferenceKey) === "collapsed") setHeroExpanded(false);
    } catch {
      // The hero still works when browser storage is unavailable.
    }
    setHeroPreferenceLoaded(true);
  }, []);

  useEffect(() => {
    if (!heroPreferenceLoaded || !heroExpanded) return;
    const collapseWhenOutOfView = () => {
      const heroBounds = heroRef.current?.getBoundingClientRect();
      if (!heroBounds) return;
      if (reopenPending.current) {
        if (heroBounds.bottom > 0) reopenPending.current = false;
        else return;
      }
      if (heroBounds.bottom <= 0) {
        setHeroExpanded(false);
        try {
          window.localStorage.setItem(heroPreferenceKey, "collapsed");
        } catch {
          // Keep the current tab usable when browser storage is unavailable.
        }
      }
    };
    window.addEventListener("scroll", collapseWhenOutOfView, { passive: true });
    collapseWhenOutOfView();
    return () => window.removeEventListener("scroll", collapseWhenOutOfView);
  }, [heroExpanded, heroPreferenceLoaded]);

  function reopenHero() {
    reopenPending.current = true;
    setHeroExpanded(true);
    try {
      window.localStorage.setItem(heroPreferenceKey, "expanded");
    } catch {
      // The hero can still reopen for this visit.
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function collapseHero() {
    setHeroExpanded(false);
    try {
      window.localStorage.setItem(heroPreferenceKey, "collapsed");
    } catch {
      // Keep the hero toggle usable for this visit when browser storage is unavailable.
    }
  }

  function chooseDay(nextDay: number) {
    selectedPuzzleRef.current = { day: nextDay, part };
    setDay(nextDay);
    setResult(null);
    setCopiedAttemptId(null);
    setNotice("");
  }

  function choosePart(nextPart: number) {
    selectedPuzzleRef.current = { day, part: nextPart };
    setPart(nextPart);
    setResult(null);
    setCopiedAttemptId(null);
    setNotice("");
  }

  useEffect(() => {
    if (!activeDataset) {
      setInputText("");
      setInputDirty(false);
      setInputLoading(false);
      setInputError("");
      return;
    }

    const controller = new AbortController();
    setInputLoading(true);
    setInputDirty(false);
    setInputError("");
    fetch(`/api/years/${config.year}/datasets?filename=${encodeURIComponent(activeDataset.filename)}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Could not load this input.");
        return payload.dataset.content as string;
      })
      .then((content) => setInputText(content))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setInputError(error instanceof Error ? error.message : "Could not load this input.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setInputLoading(false);
      });
    return () => controller.abort();
  }, [activeDataset?.filename, config.year]);

  useEffect(() => {
    let cancelled = false;
    async function refreshStars() {
      try {
        const response = await fetch(`/api/years/${config.year}/stars`);
        if (!response.ok) return;
        const payload = await response.json();
        if (!cancelled) setTotalStars(payload.progress.stars as number);
      } catch {
        // The page can continue using its last known progress while offline.
      }
    }
    function refreshWhenVisible() {
      if (document.visibilityState === "visible") void refreshStars();
    }
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [config.year]);

  useEffect(() => {
    let cancelled = false;
    async function syncAdventContext() {
      try {
        const response = await fetch("/api/advent-context", { cache: "no-store" });
        const payload = await response.json();
        if (!response.ok || cancelled) return;
        setAdventContext(payload.context as AdventContext | null);
      } catch {
        // Keep the last known focus markers when context cannot be read.
      }
    }
    function syncWhenVisible() {
      if (document.visibilityState === "visible") void syncAdventContext();
    }
    window.addEventListener("focus", syncWhenVisible);
    document.addEventListener("visibilitychange", syncWhenVisible);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", syncWhenVisible);
      document.removeEventListener("visibilitychange", syncWhenVisible);
    };
  }, []);

  async function saveInput() {
    if (!inputText || inputTooLarge || inputBusy || inputLoading) return;
    setInputBusy(true);
    setInputError("");
    try {
      const response = await fetch(`/api/years/${config.year}/datasets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day, part: inputPart, input: inputText }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Could not save this input.");
      setDatasets((existing) => [...existing.filter((dataset) => dataset.filename !== payload.dataset.filename), payload.dataset].sort((a, b) => a.day - b.day || a.part - b.part));
      setInputDirty(false);
      setInputEditorOpen(false);
      setNotice(`${payload.dataset.filename} saved locally.`);
    } catch (error) {
      setInputError(error instanceof Error ? error.message : "Could not save this input.");
    } finally {
      setInputBusy(false);
    }
  }

  async function removeDataset(dataset: Dataset) {
    setNotice("");
    try {
      const response = await fetch(`/api/years/${config.year}/datasets`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ filename: dataset.filename }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Could not remove dataset.");
      setDatasets((existing) => existing.filter((item) => item.filename !== dataset.filename));
      setInputEditorOpen(false);
      setNotice(`${dataset.filename} removed.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not remove dataset.");
    }
  }

  async function recordCurrentStar() {
    if (!hasCurrentRun || currentStarEarned || !isNextStar || starSaving) return;
    const targetDay = day;
    const targetPart = part;
    setStarSaving(true);
    setNotice("");
    try {
      const response = await fetch(`/api/years/${config.year}/stars`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day: targetDay, part: targetPart }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Could not record this star.");
      setTotalStars(payload.progress.stars as number);
    } catch (error) {
      if (selectedPuzzleRef.current.day === targetDay && selectedPuzzleRef.current.part === targetPart) {
        setNotice(error instanceof Error ? error.message : "Could not record this star.");
      }
    } finally {
      setStarSaving(false);
    }
  }

  async function runSolution() {
    if (!activeDataset || inputDirty || inputLoading || busy) return;
    const target = { day, part };
    setBusy(true);
    setResult(null);
    setCopiedAttemptId(null);
    setNotice("");
    try {
      const response = await fetch(`/api/years/${config.year}/run`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...target, dataset: activeDataset.filename }) });
      const payload = await response.json();
      if (payload.attempt) {
        if (selectedPuzzleRef.current.day === target.day && selectedPuzzleRef.current.part === target.part) setResult(payload.attempt);
        setAttempts((existing) => [summarizeAttempt(payload.attempt), ...existing.filter((attempt) => attempt.id !== payload.attempt.id)].slice(0, 25));
      }
      if (!response.ok) throw new Error(payload.error ?? "The harness could not save the attempt record.");
      if (selectedPuzzleRef.current.day === target.day && selectedPuzzleRef.current.part === target.part) setResult(payload);
      setAttempts((existing) => [summarizeAttempt(payload), ...existing.filter((attempt) => attempt.id !== payload.id)].slice(0, 25));
    } catch (error) {
      if (selectedPuzzleRef.current.day === target.day && selectedPuzzleRef.current.part === target.part) {
        setNotice(error instanceof Error ? error.message : "The harness could not start the run.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function openAttempt(attempt: AttemptSummary) {
    if (loadingAttemptId || busy) return;
    const target = { day, part };
    setLoadingAttemptId(attempt.id);
    setCopiedAttemptId(null);
    setNotice("");
    try {
      const response = await fetch(`/api/years/${config.year}/runs/${attempt.id}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Could not load this attempt.");
      if (selectedPuzzleRef.current.day === target.day && selectedPuzzleRef.current.part === target.part) setResult(payload.attempt);
    } catch (error) {
      if (selectedPuzzleRef.current.day === target.day && selectedPuzzleRef.current.part === target.part) {
        setNotice(error instanceof Error ? error.message : "Could not load this attempt.");
      }
    } finally {
      setLoadingAttemptId(null);
    }
  }

  async function copyStdout() {
    if (!result?.stdout) return;
    try {
      await navigator.clipboard.writeText(result.stdout);
      setCopiedAttemptId(result.id);
      setNotice("");
    } catch {
      setNotice("Clipboard access failed. Select the STDOUT text and copy it manually.");
    }
  }

  const passed = result?.status === "completed";
  const runStatus = currentRunBusy ? "running" : result ? (passed ? "success" : "failure") : "idle";

  return (
    <main className="app-shell">
      <header className="topbar">
        <SiteBrand />
        <nav className="year-tabs" aria-label="Advent of Code years">
          {years.map((year) => <a key={year.year} className={`year-tab ${year.year === config.year ? "year-tab-active" : ""}`} href={`/${year.year}`} aria-current={year.year === config.year ? "page" : undefined}>{year.year}</a>)}
          <span className="tab-add" title="Add a year by creating its year folder and config">+</span>
        </nav>
        <button className={`hero-tray-handle ${heroExpanded ? "hero-tray-handle-expanded" : ""}`} type="button" onClick={heroExpanded ? collapseHero : reopenHero} aria-label={`${heroExpanded ? "Hide" : "Expand"} Wizzleby's workbench banner`} aria-controls="year-hero" aria-expanded={heroExpanded} title={heroExpanded ? "Hide Wizzleby's banner" : "Bring Wizzleby back into view"}><Snowflake small /><span>WIZZLEBY</span><span className="tray-expand-icon" aria-hidden="true">{heroExpanded ? "↑" : "↓"}</span></button>
      </header>

      <div className="page-wrap">
        <section ref={heroRef} id="year-hero" className={`hero ${heroExpanded ? "" : "hero-collapsed"}`} aria-hidden={!heroExpanded}>
          <div className="hero-art">
            <Image src={heroImageSrc} alt={heroImageAlt} width={1536} height={1024} priority />
          </div>
          <div className="hero-card" aria-label="Year project information">
            <div className="hero-card-top"><span>THIS YEAR’S TOOLKIT</span><Snowflake /></div>
            <div className="language-display">{prettyLanguage(config.language)}<span className="language-dot">.</span></div>
            <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
          </div>
          <div className="hero-star star-a">✦</div><div className="hero-star star-b">✧</div>
        </section>

        <section className="workbench" aria-label={`${config.year} puzzle workbench`}>
          <aside className="day-panel">
            <div className="section-kicker"><span>01</span> CHOOSE A DAY</div>
            <div className="day-grid" role="group" aria-label="Puzzle day">
              {days.map((item) => {
                const count = Math.max(0, Math.min(2, totalStars - (item - 1) * 2));
                const wizzlebyFocused = adventContext?.year === config.year && adventContext.day === item;
                return <button key={item} type="button" onClick={() => chooseDay(item)} className={`day-cell ${item === day ? "day-selected" : ""} day-earned-${count} ${wizzlebyFocused ? "day-wizzleby-focus" : ""}`} aria-pressed={item === day} aria-label={`Day ${item}, ${count} ${count === 1 ? "star" : "stars"} earned${wizzlebyFocused ? ", Wizzleby's focus" : ""}`}><span>{String(item).padStart(2, "0")}</span><small aria-hidden="true">{"★".repeat(count)}</small>{wizzlebyFocused && <span className="wizzleby-focus-marker" aria-hidden="true"><Image src="/images/wizzleby-focus-chibi.png" alt="" width={20} height={20} /></span>}</button>;
              })}
            </div>
            <div className="day-progress"><div className="progress-copy"><span>STARS EARNED</span><span>{String(totalStars).padStart(2, "0")} <b>/ 50</b></span></div><div className="progress-track"><i style={{ width: `${(totalStars / 50) * 100}%` }} /></div></div>
          </aside>

          <div className="run-panel">
            <div className="section-kicker"><span>02</span> SET UP A RUN <span className="selected-day">DAY {String(day).padStart(2, "0")}</span></div>
            <div className="run-controls">
              <div className="control-block part-control"><label>PUZZLE PART</label><div className="segmented" role="group" aria-label="Puzzle part">{[1, 2].map((item) => {
                const wizzlebyFocused = adventContext?.year === config.year && adventContext.day === day && adventContext.part === item;
                return <button type="button" key={item} onClick={() => choosePart(item)} className={`${part === item ? "segment-active" : ""} ${wizzlebyFocused ? "segment-wizzleby-focus" : ""}`} aria-pressed={part === item} aria-label={`Part ${item}${wizzlebyFocused ? ", Wizzleby's focus" : ""}`}>PART {item}{wizzlebyFocused && <span className="wizzleby-focus-marker" aria-hidden="true"><Image src="/images/wizzleby-focus-chibi.png" alt="" width={20} height={20} /></span>}</button>;
              })}</div></div>
              <div className="control-block dataset-control"><div className="dataset-label-row"><label>INPUT DESTINATION</label>{part === 2 && <label className="same-as-part1"><input type="checkbox" checked={sameAsPart1} onChange={(event) => { setSameAsPart1(event.target.checked); setInputEditorOpen(false); setInputDirty(false); }} /><span>SAME AS PART 1</span></label>}</div><button className={`dataset-destination ${activeDataset ? "dataset-exists" : "dataset-missing"}`} type="button" onClick={() => setInputEditorOpen((open) => !open)} aria-label={`${inputEditorOpen ? "Close" : activeDataset ? "Edit saved" : "Add missing"} input for day ${day}, part ${inputPart}${part === 2 && sameAsPart1 ? ", shared with part 2" : ""}`} aria-expanded={inputEditorOpen} aria-controls="raw-input-editor" title={inputEditorOpen ? "Close input editor" : activeDataset ? "Edit saved input" : "Add the missing input"}><span className="dataset-path"><span>{config.year}/data/</span><code>d{day}-p{inputPart}.txt</code></span><svg className="dataset-action-icon" viewBox="0 0 24 24" aria-hidden="true">{activeDataset ? <><path d="m14 5 5 5" /><path d="M4 20l4.2-.9L19 8.3a2.1 2.1 0 0 0-3-3L5.2 16.1 4 20Z" /></> : <><path d="M6 3.8h8l4 4V20H6z" /><path d="M14 4v4h4" /><path d="M12 11v6M9 14h6" /></>}</svg></button></div>
            </div>

            {inputEditorOpen && <section id="raw-input-editor" className="input-paste" aria-labelledby="raw-input-label">
              <div className="input-paste-heading">
                <div><label id="raw-input-label" htmlFor="raw-puzzle-input">PASTE RAW INPUT</label><small>Copy the puzzle data from Advent of Code and paste it here.</small></div>
                {activeDataset && <button className="input-remove-button" type="button" onClick={() => removeDataset(activeDataset)} disabled={inputBusy || inputLoading}>REMOVE SAVED INPUT</button>}
              </div>
              <textarea id="raw-puzzle-input" value={inputText} onChange={(event) => { setInputText(event.target.value); setInputDirty(true); setInputError(""); }} placeholder="Paste the raw puzzle input…" rows={8} maxLength={1_000_000} disabled={inputLoading || inputBusy} aria-describedby="raw-input-status" spellCheck={false} />
              <div className="input-paste-footer"><span id="raw-input-status" aria-live="polite">{inputLoading ? "LOADING SAVED INPUT…" : `${inputBytes.toLocaleString()} / 1,000,000 BYTES · ${activeDataset ? (inputDirty ? "UNSAVED CHANGES" : "SAVED LOCALLY") : inputText ? "NOT SAVED" : "EMPTY"}`}</span><button className="input-save-button" type="button" onClick={saveInput} disabled={!inputText || inputTooLarge || inputBusy || inputLoading || !inputDirty && !!activeDataset}>{inputBusy ? "SAVING…" : activeDataset ? "UPDATE INPUT" : "SAVE INPUT"}</button></div>
              {inputTooLarge && <p className="input-error" role="alert">Input must be 1 MB or smaller.</p>}
              {inputError && <p className="input-error" role="alert">{inputError}</p>}
            </section>}

            <div className="launch-row"><div className="entrypoint"><span className="entrypoint-led" /><span><small>ENTRY POINT</small><code>{config.entrypoint}</code></span></div><button type="button" className="run-button" onClick={runSolution} disabled={!activeDataset || inputDirty || inputLoading || busy}>{busy ? <><span className="spinner spinner-light" /> RUNNING</> : <>RUN PART {part}<span className="run-arrow">↗</span></>}</button></div>

            {notice && <p className="notice" role="status">{notice}</p>}
            <section className={`output-panel output-${runStatus}`} aria-live="polite" aria-label="Run output">
              <div className="output-heading"><div><span className={`status-light status-${runStatus}`} /><strong>{currentRunBusy ? "RUN IN PROGRESS" : result ? (passed ? "RUN COMPLETE" : "RUN FINISHED WITH ERRORS") : "RUN OUTPUT"}</strong></div><span className="mono output-meta">{result ? `EXIT ${result.exitCode ?? "—"} · ${result.day}.${result.part}` : "STDOUT / STDERR"}</span></div>
              {!result && !currentRunBusy ? <div className="output-empty"><span className="output-prompt">$</span><span>Choose an input and launch a run. Output will appear here.</span></div> : null}
              {currentRunBusy && <div className="output-empty"><span className="output-prompt pulse">$</span><span>Waiting for the solution process…</span></div>}
              {result && <div className="output-body">
                <div className="output-command"><code>{result.executable} {result.args.join(" ")}</code></div>
                <div className="output-command output-run-details"><code>{result.id.slice(0, 7)} · {result.startedAt} · {result.durationMs} ms · {result.datasetBytes} B</code></div>
                <div className="stream-block"><div className="stream-label"><span>STDOUT</span><div className="stream-tools"><span>{result.stdout ? "OUTPUT" : "EMPTY"}</span><button type="button" className="copy-output-button" onClick={copyStdout} disabled={!result.stdout}>{copiedAttemptId === result.id ? "COPIED" : "COPY"}</button></div></div><pre>{result.stdout || "(no output)"}</pre></div>
                <div className="stream-block stream-stderr"><div className="stream-label"><span>STDERR</span><span>{result.stderr ? "OUTPUT" : "EMPTY"}</span></div><pre>{result.stderr || "(no output)"}</pre></div>
                <details className="attempt-input"><summary>INPUT SNAPSHOT · {result.dataset}</summary><pre>{result.datasetContent}</pre></details>
                {result.timedOut && <p className="run-warning">The process was stopped after 120 seconds.</p>}
                {result.spawnError && <p className="run-warning">Could not start the configured command: {result.spawnError}</p>}
              </div>}
              <div className="star-confirmation"><span>{currentStarEarned ? `Day ${String(day).padStart(2, "0")} · Part ${part} star recorded` : !isNextStar ? `Record the Day ${String(Math.ceil((totalStars + 1) / 2)).padStart(2, "0")} · Part ${(totalStars + 1) % 2 === 1 ? 1 : 2} star first.` : hasCurrentRun ? `Earned the Day ${String(day).padStart(2, "0")} · Part ${part} star on Advent of Code?` : `Run Day ${String(day).padStart(2, "0")} · Part ${part} before recording a star.`}</span><button type="button" onClick={recordCurrentStar} disabled={!hasCurrentRun || currentStarEarned || !isNextStar || starSaving}><span className="star-button-icon" aria-hidden="true">★</span>{starSaving ? "SAVING…" : currentStarEarned ? "STAR RECORDED" : !isNextStar ? "EARN PREVIOUS STARS FIRST" : hasCurrentRun ? "GOT MY STAR!" : "RUN PART FIRST"}</button></div>
            </section>
            <section className="attempt-history" aria-label="Recent attempts">
              <div className="attempt-history-heading"><strong>DAY {String(day).padStart(2, "0")} · PART {part} ATTEMPTS</strong><span>LAST {currentAttempts.length}</span></div>
              {currentAttempts.length === 0 ? <p className="attempt-history-empty">Runs for this day and part will appear here.</p> : <ol>{currentAttempts.map((attempt) => <li key={attempt.id}>
                <button type="button" className={`attempt-row ${result?.id === attempt.id ? "attempt-row-active" : ""}`} onClick={() => openAttempt(attempt)} disabled={loadingAttemptId !== null || busy} aria-pressed={result?.id === attempt.id}>
                  <span className={`attempt-status-dot attempt-status-${attempt.status}`} />
                  <span className="attempt-row-main"><strong>DAY {String(attempt.day).padStart(2, "0")} · PART {attempt.part}</strong><small>{attempt.dataset} · {new Date(attempt.startedAt).toLocaleString()}</small></span>
                  <span className="attempt-row-result">{loadingAttemptId === attempt.id ? "LOADING" : attempt.status.replaceAll("_", " ").toUpperCase()}<small>{attempt.durationMs} ms · {attempt.stdoutBytes + attempt.stderrBytes} B OUT</small></span>
                </button>
              </li>)}</ol>}
            </section>
          </div>
        </section>

        <footer className="page-footer"><span className="footer-right">{config.year} <i>·</i> {prettyLanguage(config.language)} <i>·</i> LOCAL DATA ONLY</span></footer>
      </div>
    </main>
  );
}
