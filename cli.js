#!/usr/bin/env node

const { collectComments, groupByScope, dispatchBatchFix, formatSummary } = require('./index');

const args = process.argv.slice(2);
const flags = {};
args.forEach((arg, i) => {
  if (arg.startsWith('--')) {
    const key = arg.slice(2);
    flags[key] = args[i + 1] || true;
  }
});

const owner = flags.owner || process.env.GITHUB_REPOSITORY_OWNER;
const repo = flags.repo || process.env.GITHUB_REPOSITORY?.split('/')[1];
const pr = flags.pr;
const model = flags.model || 'gpt-5.5';
const dryRun = 'dry-run' in flags;
const minGroup = parseInt(flags['min-group'] || '2', 10);

if (!owner || !repo || !pr) {
  console.error('Usage: review-batch-fix --owner <owner> --repo <repo> --pr <number> [--model <model>] [--min-group <n>] [--dry-run]');
  process.exit(1);
}

async function main() {
  console.log(`\n[review-batch-fix] Collecting comments from ${owner}/${repo}#${pr}...\n`);

  const comments = await collectComments({ owner, repo, pr: parseInt(pr) });
  console.log(`  Found ${comments.length} review comment(s)\n`);

  if (comments.length === 0) {
    console.log('  No actionable review comments found. Nothing to fix.');
    process.exit(0);
  }

  const groups = groupByScope(comments, { minGroup });
  console.log(`  Grouped into ${groups.length} batch(es):\n`);

  groups.forEach((g, i) => {
    console.log(`  Batch ${i + 1}: ${g.scope} (${g.comments.length} comments)`);
    g.comments.forEach(c => console.log(`    - L${c.line}: ${c.body.slice(0, 80)}${c.body.length > 80 ? '...' : ''}`));
    console.log();
  });

  if (dryRun) {
    console.log('[dry-run] Would dispatch the following batch fix request:\n');
    console.log(formatSummary(groups, { model }));
    return;
  }

  console.log(`Dispatching batch fix with model: ${model}...\n`);
  const result = await dispatchBatchFix({ owner, repo, pr: parseInt(pr), groups, model });
  console.log(`  Fix session started: ${result.sessionUrl}`);
  console.log(`  Status: ${result.status}`);
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
