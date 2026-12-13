"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import SiteBrand from "@/components/site-brand";
import type { AttemptRecord, AttemptSummary } from "@/lib/attempts";
import { summarizeAttempt } from "@/lib/attempts";
import type { AdventContext } from "@/lib/advent-context";
import type { Dataset, YearConfig } from "@/lib/year";

type YearLink = { year: number; language: string };
type WorkbenchTab = "test" | 1 | 2;
type DayTestTarget = { available: boolean; target: string | null; command: string[]; message: string };
type DayTestResult = {
  id: string;
  day: number;
  target: string;
  command: string[];
  startedAt: string;
  durationMs: number;
  status: "completed" | "failed" | "timed_out" | "spawn_error";
  exitCode: number | null;
  timedOut: boolean;
  spawnError?: string;
  stdout: string;
  stderr: string;
};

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
  const [activeTab, setActiveTab] = useState<WorkbenchTab>(1);
  const [testTarget, setTestTarget] = useState<DayTestTarget | null>(null);
  const [testTargetError, setTestTargetError] = useState("");
  const [testBusy, setTestBusy] = useState(false);
  const [testResult, setTestResult] = useState<DayTestResult | null>(null);
  const [sameAsPart1, setSameAsPart1] = useState(false);
  const [inputText, setInputText] = useState("");
  const [inputDirty, setInputDirty] = useState(false);
  const [inputLoading, setInputLoading] = useState(false);
  const [inputBusy, setInputBusy] = useState(false);
  const [inputError, setInputError] = useState("");
  const [inputEditorOpen, setInputEditorOpen] = useState(false);
  const [inputViewOpen, setInputViewOpen] = useState(false);
  const [inputViewLoading, setInputViewLoading] = useState(false);
  const [inputViewError, setInputViewError] = useState("");
  const [inputViewFilename, setInputViewFilename] = useState("");
  const [inputViewText, setInputViewText] = useState("");
  const [inputViewRun, setInputViewRun] = useState<AttemptRecord | null>(null);
  const [inputViewRunLoading, setInputViewRunLoading] = useState(false);
  const [inputViewRunError, setInputViewRunError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<AttemptRecord | null>(null);
  const [loadingAttemptId, setLoadingAttemptId] = useState<string | null>(null);
  const [copiedAttemptId, setCopiedAttemptId] = useState<string | null>(null);
  const [heroExpanded, setHeroExpanded] = useState(true);
  const [heroPreferenceLoaded, setHeroPreferenceLoaded] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const inputViewDialogRef = useRef<HTMLElement>(null);
  const inputViewRequestId = useRef(0);
  const selectedPuzzleRef = useRef({ day: 1, part: 1 });
  const reopenPending = useRef(false);
  const inputPart = part === 2 && sameAsPart1 ? 1 : part;
  const currentDatasets = useMemo(() => datasets.filter((dataset) => dataset.day === day && dataset.part === inputPart), [datasets, day, inputPart]);
  const currentAttempts = useMemo(() => attempts.filter((attempt) => attempt.day === day && attempt.part === part).slice(0, 12), [attempts, day, part]);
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
    setTestTarget(null);
    setTestTargetError("");
    setTestResult(null);
  }

  function choosePart(nextPart: number) {
    selectedPuzzleRef.current = { day, part: nextPart };
    setPart(nextPart);
    setActiveTab(nextPart as 1 | 2);
    setResult(null);
    setCopiedAttemptId(null);
    setNotice("");
  }

  function chooseTestTab() {
    if (activeTab === "test") return;
    setActiveTab("test");
    setInputEditorOpen(false);
    setTestResult(null);
    setTestTarget(null);
    setTestTargetError("");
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
    if (!inputViewOpen) return;
    const previouslyFocused = document.activeElement;
    const dialog = inputViewDialogRef.current;
    const closeButton = dialog?.querySelector<HTMLButtonElement>(".input-view-close");
    closeButton?.focus();

    function handleDialogKeys(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        inputViewRequestId.current += 1;
        setInputViewOpen(false);
        return;
      }
      if (event.key === "Tab" && dialog) {
        event.preventDefault();
        closeButton?.focus();
      }
    }

    document.addEventListener("keydown", handleDialogKeys);
    return () => {
      document.removeEventListener("keydown", handleDialogKeys);
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) previouslyFocused.focus();
    };
  }, [inputViewOpen]);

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

  useEffect(() => {
    if (activeTab !== "test") return;
    const controller = new AbortController();
    setTestTarget(null);
    setTestTargetError("");
    fetch(`/api/years/${config.year}/tests?day=${day}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Could not check for tests.");
        return payload as DayTestTarget;
      })
      .then((target) => setTestTarget(target))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setTestTargetError(error instanceof Error ? error.message : "Could not check for tests.");
      });
    return () => controller.abort();
  }, [activeTab, config.year, day]);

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

  async function openSavedInput() {
    if (!activeDataset) return;
    const dataset = activeDataset;
    const latestAttempt = currentAttempts[0] ?? null;
    const requestId = inputViewRequestId.current + 1;
    inputViewRequestId.current = requestId;
    setInputViewFilename(dataset.filename);
    setInputViewText("");
    setInputViewError("");
    setInputViewLoading(true);
    setInputViewRun(null);
    setInputViewRunError("");
    setInputViewRunLoading(Boolean(latestAttempt));
    setInputViewOpen(true);
    const inputRequest = fetch(`/api/years/${config.year}/datasets?filename=${encodeURIComponent(dataset.filename)}`)
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Could not load this saved input.");
        if (inputViewRequestId.current === requestId) setInputViewText(payload.dataset.content as string);
      })
      .catch((error: unknown) => {
        if (inputViewRequestId.current === requestId) setInputViewError(error instanceof Error ? error.message : "Could not load this saved input.");
      })
      .finally(() => {
        if (inputViewRequestId.current === requestId) setInputViewLoading(false);
      });
    const runRequest = latestAttempt
      ? fetch(`/api/years/${config.year}/runs/${latestAttempt.id}`)
        .then(async (response) => {
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error ?? "Could not load the latest run.");
          if (inputViewRequestId.current === requestId) setInputViewRun(payload.attempt as AttemptRecord);
        })
        .catch((error: unknown) => {
          if (inputViewRequestId.current === requestId) setInputViewRunError(error instanceof Error ? error.message : "Could not load the latest run.");
        })
        .finally(() => {
          if (inputViewRequestId.current === requestId) setInputViewRunLoading(false);
        })
      : Promise.resolve();
    await Promise.all([inputRequest, runRequest]);
  }

  function closeSavedInput() {
    inputViewRequestId.current += 1;
    setInputViewOpen(false);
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
    if (!activeDataset || inputDirty || inputLoading || busy || testBusy) return;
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
        setAttempts((existing) => [summarizeAttempt(payload.attempt), ...existing.filter((attempt) => attempt.id !== payload.attempt.id)]);
      }
      if (!response.ok) throw new Error(payload.error ?? "The harness could not save the attempt record.");
      if (selectedPuzzleRef.current.day === target.day && selectedPuzzleRef.current.part === target.part) setResult(payload);
      setAttempts((existing) => [summarizeAttempt(payload), ...existing.filter((attempt) => attempt.id !== payload.id)]);
    } catch (error) {
      if (selectedPuzzleRef.current.day === target.day && selectedPuzzleRef.current.part === target.part) {
        setNotice(error instanceof Error ? error.message : "The harness could not start the run.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function runDayTests() {
    if (!testTarget?.available || busy || testBusy) return;
    const targetDay = day;
    setTestBusy(true);
    setTestResult(null);
    setNotice("");
    try {
      const response = await fetch(`/api/years/${config.year}/tests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day: targetDay }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Could not run this day's tests.");
      if (selectedPuzzleRef.current.day === targetDay) setTestResult(payload.test as DayTestResult);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not run this day's tests.");
    } finally {
      setTestBusy(false);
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
  const isTestMode = activeTab === "test";
  const runStatus = isTestMode
    ? testBusy ? "running" : testResult ? (testResult.status === "completed" ? "success" : "failure") : "idle"
    : currentRunBusy ? "running" : result ? (passed ? "success" : "failure") : "idle";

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
            <div className="section-kicker"><span>02</span> {isTestMode ? "RUN DAY TESTS" : "SET UP A RUN"} <span className="selected-day">DAY {String(day).padStart(2, "0")}</span></div>
            <div className="run-controls">
              <div className="control-block part-control"><label>RUN MODE</label><div className="segmented segmented-three" role="group" aria-label="Run mode"><button type="button" onClick={chooseTestTab} className={activeTab === "test" ? "segment-active" : ""} aria-pressed={activeTab === "test"}>TEST</button>{[1, 2].map((item) => {
                const wizzlebyFocused = adventContext?.year === config.year && adventContext.day === day && adventContext.part === item;
                return <button type="button" key={item} onClick={() => choosePart(item)} className={`${activeTab === item ? "segment-active" : ""} ${wizzlebyFocused ? "segment-wizzleby-focus" : ""}`} aria-pressed={activeTab === item} aria-label={`Part ${item}${wizzlebyFocused ? ", Wizzleby's focus" : ""}`}>PART {item}{wizzlebyFocused && <span className="wizzleby-focus-marker" aria-hidden="true"><Image src="/images/wizzleby-focus-chibi.png" alt="" width={20} height={20} /></span>}</button>;
              })}</div></div>
              {activeTab === "test" ? <div className="control-block test-target-control"><label>UNIT TEST TARGET</label><div className="test-target-path">{testTargetError ? "UNAVAILABLE" : !testTarget ? "CHECKING FOR TESTS…" : testTarget.target ?? testTarget.message}</div></div> : <div className="control-block dataset-control"><div className="dataset-label-row"><label>INPUT DESTINATION</label>{part === 2 && <label className="same-as-part1"><input type="checkbox" checked={sameAsPart1} onChange={(event) => { setSameAsPart1(event.target.checked); setInputEditorOpen(false); setInputDirty(false); }} /><span>SAME AS PART 1</span></label>}</div><div className="dataset-destination-row"><button className={`dataset-destination ${activeDataset ? "dataset-exists" : "dataset-missing"}`} type="button" onClick={() => setInputEditorOpen((open) => !open)} aria-label={`${inputEditorOpen ? "Close" : activeDataset ? "Edit saved" : "Add missing"} input for day ${day}, part ${inputPart}${part === 2 && sameAsPart1 ? ", shared with part 2" : ""}`} aria-expanded={inputEditorOpen} aria-controls="raw-input-editor" title={inputEditorOpen ? "Close input editor" : activeDataset ? "Edit saved input" : "Add the missing input"}><span className="dataset-path"><span>{config.year}/data/</span><code>d{day}-p{inputPart}.txt</code></span><svg className="dataset-action-icon" viewBox="0 0 24 24" aria-hidden="true">{activeDataset ? <><path d="m14 5 5 5" /><path d="M4 20l4.2-.9L19 8.3a2.1 2.1 0 0 0-3-3L5.2 16.1 4 20Z" /></> : <><path d="M6 3.8h8l4 4V20H6z" /><path d="M14 4v4h4" /><path d="M12 11v6M9 14h6" /></>}</svg></button>{activeDataset && <button type="button" className="view-input-button" onClick={openSavedInput} aria-label={`Compare saved input and latest run for day ${day}, part ${part}`} title="Compare input with latest run"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></svg><span>INSPECT</span></button>}</div></div>}
            </div>

            {inputEditorOpen && !isTestMode && <section id="raw-input-editor" className="input-paste" aria-labelledby="raw-input-label">
              <div className="input-paste-heading">
                <div><label id="raw-input-label" htmlFor="raw-puzzle-input">PASTE RAW INPUT</label><small>Copy the puzzle data from Advent of Code and paste it here.</small></div>
                {activeDataset && <button className="input-remove-button" type="button" onClick={() => removeDataset(activeDataset)} disabled={inputBusy || inputLoading}>REMOVE SAVED INPUT</button>}
              </div>
              <textarea id="raw-puzzle-input" value={inputText} onChange={(event) => { setInputText(event.target.value); setInputDirty(true); setInputError(""); }} placeholder="Paste the raw puzzle input…" rows={8} maxLength={1_000_000} disabled={inputLoading || inputBusy} aria-describedby="raw-input-status" spellCheck={false} />
              <div className="input-paste-footer"><span id="raw-input-status" aria-live="polite">{inputLoading ? "LOADING SAVED INPUT…" : `${inputBytes.toLocaleString()} / 1,000,000 BYTES · ${activeDataset ? (inputDirty ? "UNSAVED CHANGES" : "SAVED LOCALLY") : inputText ? "NOT SAVED" : "EMPTY"}`}</span><button className="input-save-button" type="button" onClick={saveInput} disabled={!inputText || inputTooLarge || inputBusy || inputLoading || !inputDirty && !!activeDataset}>{inputBusy ? "SAVING…" : activeDataset ? "UPDATE INPUT" : "SAVE INPUT"}</button></div>
              {inputTooLarge && <p className="input-error" role="alert">Input must be 1 MB or smaller.</p>}
              {inputError && <p className="input-error" role="alert">{inputError}</p>}
            </section>}

            <div className="launch-row"><div className="entrypoint"><span className="entrypoint-led" /><span><small>{activeTab === "test" ? "TEST COMMAND" : "ENTRY POINT"}</small><code>{activeTab === "test" ? testTarget?.command.length ? testTarget.command.join(" ") : testTargetError ? "Test command unavailable" : "Checking…" : config.entrypoint}</code></span></div>{activeTab === "test" ? <button type="button" className="run-button" onClick={runDayTests} disabled={!testTarget?.available || busy || testBusy}>{testBusy ? <><span className="spinner spinner-light" /> RUNNING</> : busy ? "WAIT FOR PUZZLE RUN" : <>RUN TESTS<span className="run-arrow">↗</span></>}</button> : <button type="button" className="run-button" onClick={runSolution} disabled={!activeDataset || inputDirty || inputLoading || busy || testBusy}>{busy ? <><span className="spinner spinner-light" /> RUNNING</> : testBusy ? <><span className="spinner spinner-light" /> TESTS RUNNING</> : <>RUN PART {part}<span className="run-arrow">↗</span></>}</button>}</div>

            {notice && <p className="notice" role="status">{notice}</p>}
            <section className={`output-panel output-${runStatus}`} aria-live="polite" aria-label={isTestMode ? "Unit test output" : "Run output"}>
              <div className="output-heading"><div><span className={`status-light status-${runStatus}`} /><strong>{isTestMode ? testBusy ? "TESTS RUNNING" : testResult ? (testResult.status === "completed" ? "TESTS PASSED" : "TESTS FINISHED WITH ERRORS") : "UNIT TEST OUTPUT" : currentRunBusy ? "RUN IN PROGRESS" : result ? (passed ? "RUN COMPLETE" : "RUN FINISHED WITH ERRORS") : "RUN OUTPUT"}</strong></div><span className="mono output-meta">{isTestMode ? testResult ? `EXIT ${testResult.exitCode ?? "—"} · DAY ${String(day).padStart(2, "0")}` : testTarget?.target ?? "UNIT TESTS" : result ? `EXIT ${result.exitCode ?? "—"} · ${result.day}.${result.part}` : "STDOUT / STDERR"}</span></div>
              {isTestMode ? <>
                {!testResult && !testBusy && <div className="output-empty"><span className="output-prompt">$</span><span>{testTargetError || (testTarget ? testTarget.available ? `Run the Day ${String(day).padStart(2, "0")} unit tests to see output here.` : testTarget.message : "Checking for this day’s test target…")}</span></div>}
                {testBusy && <div className="output-empty"><span className="output-prompt pulse">$</span><span>Running the Day {String(day).padStart(2, "0")} unit tests…</span></div>}
                {testResult && <div className="output-body"><div className="output-command"><code>{testResult.command.join(" ")}</code></div><div className="output-command output-run-details"><code>{testResult.id.slice(0, 7)} · {testResult.startedAt} · {testResult.durationMs} ms · {testResult.target}</code></div><div className="stream-block"><div className="stream-label"><span>STDOUT</span><span>{testResult.stdout ? "OUTPUT" : "EMPTY"}</span></div><pre>{testResult.stdout || "(no output)"}</pre></div><div className="stream-block stream-stderr"><div className="stream-label"><span>STDERR</span><span>{testResult.stderr ? "OUTPUT" : "EMPTY"}</span></div><pre>{testResult.stderr || "(no output)"}</pre></div>{testResult.timedOut && <p className="run-warning">The test process was stopped after 120 seconds.</p>}{testResult.spawnError && <p className="run-warning">Could not start the configured test command: {testResult.spawnError}</p>}</div>}
              </> : <>
                {!result && !currentRunBusy ? <div className="output-empty"><span className="output-prompt">$</span><span>Choose an input and launch a run. Output will appear here.</span></div> : null}
                {currentRunBusy && <div className="output-empty"><span className="output-prompt pulse">$</span><span>Waiting for the solution process…</span></div>}
                {result && <div className="output-body"><div className="output-command"><code>{result.executable} {result.args.join(" ")}</code></div><div className="output-command output-run-details"><code>{result.id.slice(0, 7)} · {result.startedAt} · {result.durationMs} ms · {result.datasetBytes} B</code></div><div className="stream-block"><div className="stream-label"><span>STDOUT</span><div className="stream-tools"><span>{result.stdout ? "OUTPUT" : "EMPTY"}</span><button type="button" className="copy-output-button" onClick={copyStdout} disabled={!result.stdout}>{copiedAttemptId === result.id ? "COPIED" : "COPY"}</button></div></div><pre>{result.stdout || "(no output)"}</pre></div><div className="stream-block stream-stderr"><div className="stream-label"><span>STDERR</span><span>{result.stderr ? "OUTPUT" : "EMPTY"}</span></div><pre>{result.stderr || "(no output)"}</pre></div><details className="attempt-input"><summary>INPUT SNAPSHOT · {result.dataset}</summary><pre>{result.datasetContent}</pre></details>{result.timedOut && <p className="run-warning">The process was stopped after 120 seconds.</p>}{result.spawnError && <p className="run-warning">Could not start the configured command: {result.spawnError}</p>}</div>}
                <div className="star-confirmation"><span>{currentStarEarned ? `Day ${String(day).padStart(2, "0")} · Part ${part} star recorded` : !isNextStar ? `Record the Day ${String(Math.ceil((totalStars + 1) / 2)).padStart(2, "0")} · Part ${(totalStars + 1) % 2 === 1 ? 1 : 2} star first.` : hasCurrentRun ? `Earned the Day ${String(day).padStart(2, "0")} · Part ${part} star on Advent of Code?` : `Run Day ${String(day).padStart(2, "0")} · Part ${part} before recording a star.`}</span><button type="button" onClick={recordCurrentStar} disabled={!hasCurrentRun || currentStarEarned || !isNextStar || starSaving}><span className="star-button-icon" aria-hidden="true">★</span>{starSaving ? "SAVING…" : currentStarEarned ? "STAR RECORDED" : !isNextStar ? "EARN PREVIOUS STARS FIRST" : hasCurrentRun ? "GOT MY STAR!" : "RUN PART FIRST"}</button></div>
              </>}
            </section>
            {!isTestMode && <section className="attempt-history" aria-label="Recent attempts">
              <div className="attempt-history-heading"><strong>DAY {String(day).padStart(2, "0")} · PART {part} ATTEMPTS</strong><span>LAST {currentAttempts.length}</span></div>
              {currentAttempts.length === 0 ? <p className="attempt-history-empty">Runs for this day and part will appear here.</p> : <ol>{currentAttempts.map((attempt) => <li key={attempt.id}>
                <button type="button" className={`attempt-row ${result?.id === attempt.id ? "attempt-row-active" : ""}`} onClick={() => openAttempt(attempt)} disabled={loadingAttemptId !== null || busy} aria-pressed={result?.id === attempt.id}>
                  <span className={`attempt-status-dot attempt-status-${attempt.status}`} />
                  <span className="attempt-row-main"><strong>DAY {String(attempt.day).padStart(2, "0")} · PART {attempt.part}</strong><small>{attempt.dataset} · {new Date(attempt.startedAt).toLocaleString()}</small></span>
                  <span className="attempt-row-result">{loadingAttemptId === attempt.id ? "LOADING" : attempt.status.replaceAll("_", " ").toUpperCase()}<small>{attempt.durationMs} ms · {attempt.stdoutBytes + attempt.stderrBytes} B OUT</small></span>
                </button>
              </li>)}</ol>}
            </section>}
          </div>
        </section>

        {inputViewOpen && <div className="input-view-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeSavedInput(); }}><section ref={inputViewDialogRef} className="input-view-dialog" role="dialog" aria-modal="true" aria-labelledby="input-view-title" aria-describedby="input-view-description" tabIndex={-1}><div className="input-view-heading"><div><p id="input-view-description">INPUT &amp; LATEST RUN · READ ONLY</p><h2 id="input-view-title">{inputViewFilename}</h2></div><button type="button" className="input-view-close" onClick={closeSavedInput} aria-label="Close input and run viewer">×</button></div><div className="input-view-grid"><section className="input-view-pane" aria-labelledby="input-view-saved-title"><div className="input-view-pane-heading"><h3 id="input-view-saved-title">SAVED INPUT</h3><span>{inputViewFilename}</span></div>{inputViewLoading ? <p className="input-view-status" role="status">Loading saved input…</p> : inputViewError ? <p className="input-view-error" role="alert">{inputViewError}</p> : <pre className="input-view-content">{inputViewText}</pre>}</section><section className="input-view-pane" aria-labelledby="input-view-run-title"><div className="input-view-pane-heading"><h3 id="input-view-run-title">LATEST RUN</h3>{inputViewRun && <span>{inputViewRun.id.slice(0, 7)} · {new Date(inputViewRun.startedAt).toLocaleString()}</span>}</div>{inputViewRunLoading ? <p className="input-view-status" role="status">Loading latest run…</p> : inputViewRunError ? <p className="input-view-error" role="alert">{inputViewRunError}</p> : inputViewRun ? <div className="input-view-run"><div className="input-view-run-meta"><span>{inputViewRun.status.replaceAll("_", " ").toUpperCase()}</span><span>{inputViewRun.durationMs} ms · EXIT {inputViewRun.exitCode ?? "—"}</span></div><code className="input-view-command">{inputViewRun.command} {inputViewRun.args.join(" ")}</code><label>STDOUT</label><pre className="input-view-stream input-view-stdout">{inputViewRun.stdout || "(no output)"}</pre><label>STDERR</label><pre className="input-view-stream input-view-stderr">{inputViewRun.stderr || "(no output)"}</pre><details className="input-view-snapshot"><summary>INPUT SNAPSHOT USED · {inputViewRun.dataset}</summary><pre>{inputViewRun.datasetContent}</pre></details></div> : <p className="input-view-status">No run has been recorded for this day and part yet.</p>}</section></div></section></div>}

        <footer className="page-footer"><span className="footer-right">{config.year} <i>·</i> {prettyLanguage(config.language)} <i>·</i> LOCAL DATA ONLY</span></footer>
      </div>
    </main>
  );
}
