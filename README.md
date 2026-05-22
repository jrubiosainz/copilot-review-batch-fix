# copilot-review-batch-fix

CLI to batch-collect PR review comments and dispatch grouped fixes via the Copilot cloud agent.

Takes advantage of the new "Fix batch with Copilot" feature (May 2026) that lets you group multiple review comments and hand them off to Copilot for resolution in a single session.

## Why

Code reviews often leave 5-15 comments across a PR. Fixing them one by one is tedious. The new batch fix feature in Copilot lets you group related comments and dispatch them together, but doing it manually through the UI is still click-heavy.

This CLI automates the entire flow: collect unresolved comments, group them by file, and dispatch batch fixes programmatically.

## Install

```bash
git clone https://github.com/jrubiosainz/copilot-review-batch-fix.git
cd copilot-review-batch-fix
npm link
```

Requires: [GitHub CLI](https://cli.github.com/) authenticated with Copilot access.

## Usage

```bash
# Dry run - see what would be dispatched
review-batch-fix --owner myorg --repo myapp --pr 142 --dry-run

# Dispatch fixes with default model (gpt-5.5)
review-batch-fix --owner myorg --repo myapp --pr 142

# Use a specific model
review-batch-fix --owner myorg --repo myapp --pr 142 --model claude-opus-4.7

# Only batch files with 3+ comments
review-batch-fix --owner myorg --repo myapp --pr 142 --min-group 3
```

## How it works

1. Fetches all unresolved review comments from the PR via GitHub API
2. Groups comments by file path (comments in the same file go together)
3. Dispatches each group as a batch fix request to Copilot cloud agent
4. Falls back to individual dispatch if batch API is unavailable

## Grouping logic

- Comments on the same file are batched together (context-aware fixes)
- Files with fewer than `--min-group` comments go into a "misc" batch
- Comments are sorted by line number within each batch for ordered application

## Example output

```
[review-batch-fix] Collecting comments from acme/api#142...

  Found 8 review comment(s)

  Grouped into 3 batch(es):

  Batch 1: src/api.js (4 comments)
    - L10: Use const instead of let here
    - L25: Missing error handling in catch block
    - L42: Extract helper function
    - L58: Add input validation

  Batch 2: src/utils.js (2 comments)
    - L5: Unused import
    - L18: Add JSDoc

  Batch 3: misc (cross-file) (2 comments)
    - L3: Typo in README
    - L12: Update changelog

Dispatching batch fix with model: gpt-5.5...

  Fix session started: https://github.com/acme/api/pull/142
  Status: dispatched
```

## License

MIT
