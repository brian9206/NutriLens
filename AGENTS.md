<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Code Quality

**Do:**

- Commit after every logical change, even small ones.
- Read files before modifying them — understand existing code before suggesting changes.

**Don't:**

- Don't push commits.
- Don't start or stop running services — just tell the user what commands to run.
- Don't over-engineer. Only make changes that are directly requested or clearly necessary.
- Don't create unnecessary files, comments, type annotations, or abstractions.
- Don't use destructive actions as shortcuts or bypass safety checks.

---

## Non-Negotiable Rules

1. **Commit after every logical change** — even small ones.
2. **Never push commits.**

# Git Commit Guidelines

All commit messages MUST strictly follow the **Conventional Commits** specification (`v1.0.0`).

## Format

```text
<type>[optional scope][!]: <description>

[optional body]

[optional footer(s)]
```

## Allowed Types

- `feat`: A new feature (correlates with `MINOR` in Semantic Versioning)
- `fix`: A bug fix (correlates with `PATCH` in Semantic Versioning)
- `chore`: Routine tasks, maintenance, or dependency updates that do not modify `src` or `test` files
- `docs`: Documentation-only changes
- `style`: Formatting, missing semicolons, whitespace, or lint fixes (no code logic change)
- `refactor`: Code changes that neither fix a bug nor add a feature
- `perf`: Code changes that improve performance
- `test`: Adding missing tests or correcting existing tests
- `ci`: Changes to CI configuration files and scripts
- `build`: Changes that affect the build system or external dependencies
- `revert`: Reverts a previous commit

## Rules for AI Agents

1. **Subject Line**:
   - Use the imperative, present tense (e.g., `add`, `fix`, `update` — NOT `added`, `fixes`, `updated`).
   - Keep the subject line concise, ideally **50 characters or fewer** (hard limit: 72 characters).
   - Do NOT capitalize the first letter of `<description>` unless it is a proper noun.
   - Do NOT end the subject line with a period (`.`).
2. **Scope**:
   - Include a short, lowercase noun in parentheses when the change is isolated to a specific module, package, or component (e.g., `feat(auth): add token refresh`).
   - Omit the scope if the change spans across multiple modules or is global.
3. **Breaking Changes**:
   - Append `!` right before the colon (e.g., `feat(api)!: change response payload`) AND include a `BREAKING CHANGE: <explanation>` footer when introducing backward-incompatible changes.
4. **Body (When Needed)**:
   - Separate the subject from the body with one blank line.
   - Explain **what** changed and **why**, rather than **how** (the diff already shows how).
   - Wrap body lines at 72 characters.
5. **Atomic Commits**:
   - Never bundle unrelated changes (e.g., a `feat` and an unrelated `fix` or `refactor`) into a single commit. Split them into separate logical commits.
6. **Before Committing**:
   - Always inspect staged changes (`git diff --cached`) before generating the commit message to ensure the `<type>` and `<scope>` accurately reflect all staged files.
