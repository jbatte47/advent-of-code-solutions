# Advent of Code 2026

## Project summary

The Elves are preparing a giant Christmas train for departure. The journey takes the crew from a storage shed through a series of stops—including a thunder-collecting farm, a misty forest, and a shipping port—as they gather what the train needs and solve problems along the way.

## Language and local setup

- **Primary language:** Clojure
- **Editor / IDE:** VS Code with Calva is the suggested setup; any Clojure-aware editor is suitable.
- **Local stack:** The repository's Next.js harness runs on Node.js 20 or newer.
- **Harness entry point:** `clojure -M:run` (see [`advent-2026.json`](advent-2026.json)). The harness passes `--day`, `--part`, and `--input` arguments.
- **Unit tests:** The workbench uses this year's `tests.command` and `tests.targetPattern` settings, so other years can choose their own runtime and test framework. Command templates support `{day}`, `{day2}` (zero-padded), and `{testFile}`. Day 5's target is `test/aoc/day_05_test.clj`; one file covers both puzzle parts. A test target is optional, and the workbench reports when one is absent.
- **Agent guidance:** Wizzleby's always-on identity and teaching behavior are defined in the repository-root [`AGENTS.md`](../AGENTS.md). The local MCP bridge exposes context and expression tools; see the [repository README](../README.md) for supported agent configuration.
- **Stars:** The checked-in [`stars.json`](stars.json) stores earned progress as one sequential count. Update it from the workbench or through Wizzleby's `record_advent_star` tool after Advent confirms a star.

## Dependencies

- **Java:** Install a JDK 17 or newer. Set `JAVA_HOME` to the JDK root and include its `bin` directory on `PATH` in the shell that starts the workbench; solution processes inherit that environment. For a Java installation managed by SDKMAN:

  ```sh
  export JAVA_HOME="$HOME/.sdkman/candidates/java/current"
  export PATH="$JAVA_HOME/bin:$PATH"
  ```

- **Clojure CLI:** Install the Clojure CLI tools. The configured entry point uses `clojure -M:run`.
- **Clojure dependencies:** On the first run, the CLI downloads the project’s Clojure dependencies from Maven Central into the local Maven cache (`~/.m2`). The machine needs network access for this download, and the current user must be able to write to that cache.
- **Workbench:** Install Node.js 20 or newer and the npm dependencies to run the Next.js harness.

Run a day from the repository root after installing the harness dependencies:

```sh
npm install
npm run dev
```

Paste puzzle datasets through the harness. Raw personal inputs are stored in `2026/data/` as files such as `d1-p1.txt`; `*/data/*.txt` is git-ignored, so these stay local. Puzzle notes and solution code remain versioned with the year project.
