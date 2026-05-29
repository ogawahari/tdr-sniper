# CLAUDE.md

Guidance for AI assistants (Claude Code and similar) working in this repository.

## ⚠️ Current state: greenfield / pre-code

As of the last update to this file, the repository contains **no application
code** — only a placeholder `README.md`. There is no build system, no
dependency manifest, no tests, and no source directories yet.

This means much of the guidance below is **forward-looking**: it describes the
intended project and the conventions to apply *as code is added*. When you make
the first substantive contributions, **update this file** to replace the
forward-looking sections with the real structure, commands, and workflows.

## What this project is

`tdr-sniper` ("TDR Sniper") appears to be a tool for **Tokyo Disney Resort
(TDR)** — most plausibly an automation/monitoring tool that watches for and
quickly secures scarce, high-demand availability (e.g. restaurant reservations,
attraction passes, hotel rooms, or tickets) the moment it opens up. "Sniper"
refers to the pattern of polling a target and acting the instant a slot becomes
available.

This purpose is **inferred** from the repository name and has not been
confirmed by any code or design document. If you learn the real intent (from
the maintainer, an issue, or the first code), correct this section.

The project owner works in Japanese — the README is written in Japanese, and
the target service (TDR) is Japanese-language. Expect Japanese-language data,
labels, and possibly UI. Code identifiers and this file are in English by
convention; user-facing strings may be in Japanese.

## Repository layout

```
.
├── README.md     # Placeholder. Currently: "初期コミット。Codex 用の空 README。"
└── CLAUDE.md     # This file.
```

There is no other structure yet. When you introduce one, keep this tree current.

## Important conventions and constraints

### Responsible automation
A "sniper" against a live booking system has real-world and legal implications.
When implementing scraping, polling, or automated booking against any TDR or
third-party endpoint:

- **Respect the target's Terms of Service and `robots.txt`.** Do not implement
  behavior that violates them without the maintainer's explicit, informed
  go-ahead.
- **Rate-limit politely.** Avoid aggressive polling that could be construed as
  abuse or a denial-of-service. Make poll intervals and backoff configurable,
  with conservative defaults.
- **Never hard-code credentials, cookies, session tokens, or personal data.**
  Load secrets from environment variables or an untracked local config file.
  Ensure any such file is `.gitignore`d before committing.
- **No automated payment/checkout without an explicit, reviewed decision.**
  Surface this to the maintainer rather than assuming it's wanted.

If a request would cross these lines, flag the concern and confirm intent
before proceeding.

### Language & docs
- Keep user-visible Japanese strings accurate; don't "fix" them to English.
- Code, identifiers, and internal docs in English.

## Development workflow

### Branching
- Develop on a dedicated feature branch — **never commit directly to `main`**.
- Branch naming in use by automation: `claude/<short-topic>-<suffix>`.
- Push with `git push -u origin <branch-name>`.
- **Do not open a pull request unless explicitly asked.**

### Commits
- Small, focused commits with clear, descriptive messages.
- Imperative mood (e.g. "Add reservation poller", not "Added").

### Build / test / lint — TBD
No toolchain exists yet. When you set one up, **document the exact commands
here** so future sessions can run them, e.g.:

```
# (placeholder — replace with real commands once the stack is chosen)
# install:   <e.g. npm ci  /  uv sync  /  poetry install>
# run:       <entry point>
# test:      <test runner>
# lint/format: <linter / formatter>
```

Pick a stack deliberately and record the choice (and why) here on first use.

## Notes for future updates to this file

When the codebase grows, replace the greenfield notice and fill in:
1. The chosen language/runtime and dependency manifest location.
2. Real directory structure and the responsibility of each top-level dir.
3. Exact install / run / test / lint commands (verified to work).
4. The architecture: how polling, detection, notification, and any
   booking/action steps fit together.
5. Configuration: required env vars and config files (without secrets).
6. Any external services/APIs the tool talks to.
