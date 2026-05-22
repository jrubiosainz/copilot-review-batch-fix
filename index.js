/**
 * copilot-review-batch-fix
 * Collect PR review comments, group by file/scope, dispatch batch fixes via Copilot cloud agent.
 */

const { execSync } = require('child_process');

function ghApi(endpoint) {
  const result = execSync(`gh api ${endpoint}`, { encoding: 'utf8', timeout: 30000 });
  return JSON.parse(result);
}

/**
 * Collect all review comments from a PR
 */
async function collectComments({ owner, repo, pr }) {
  const raw = ghApi(`/repos/${owner}/${repo}/pulls/${pr}/comments?per_page=100`);
  return raw
    .filter(c => !c.resolved && c.body && c.body.trim().length > 0)
    .map(c => ({
      id: c.id,
      path: c.path,
      line: c.original_line || c.line || c.position,
      side: c.side || 'RIGHT',
      body: c.body.trim(),
      author: c.user?.login,
      createdAt: c.created_at,
      diffHunk: c.diff_hunk,
      inReplyTo: c.in_reply_to_id
    }));
}

/**
 * Group comments by file path (scope).
 * Comments in the same file become one batch for Copilot to fix together.
 */
function groupByScope(comments, { minGroup = 2 } = {}) {
  const byFile = {};
  comments.forEach(c => {
    const key = c.path;
    if (!byFile[key]) byFile[key] = [];
    byFile[key].push(c);
  });

  const groups = [];
  const singles = [];

  Object.entries(byFile).forEach(([path, fileComments]) => {
    if (fileComments.length >= minGroup) {
      groups.push({
        scope: path,
        comments: fileComments.sort((a, b) => (a.line || 0) - (b.line || 0))
      });
    } else {
      singles.push(...fileComments);
    }
  });

  // Group remaining singles into one "misc" batch if enough
  if (singles.length >= minGroup) {
    groups.push({
      scope: 'misc (cross-file)',
      comments: singles
    });
  } else {
    // Add singles individually
    singles.forEach(c => {
      groups.push({ scope: c.path, comments: [c] });
    });
  }

  return groups;
}

/**
 * Format the batch fix summary for dry-run output
 */
function formatSummary(groups, { model }) {
  const lines = [`Model: ${model}`, `Batches: ${groups.length}`, ''];
  groups.forEach((g, i) => {
    lines.push(`--- Batch ${i + 1}: ${g.scope} ---`);
    lines.push(`Instructions for Copilot:`);
    lines.push(`  Fix the following ${g.comments.length} review comment(s) in ${g.scope}:`);
    g.comments.forEach((c, j) => {
      lines.push(`  ${j + 1}. [Line ${c.line}] ${c.body}`);
    });
    lines.push('');
  });
  return lines.join('\n');
}

/**
 * Dispatch batch fix via Copilot cloud agent (gh copilot fix)
 * Uses the GitHub CLI copilot extension for programmatic dispatch.
 */
async function dispatchBatchFix({ owner, repo, pr, groups, model }) {
  const instructions = groups.map(g => {
    const fixes = g.comments.map((c, i) => `${i + 1}. [${g.scope}:${c.line}] ${c.body}`).join('\n');
    return `File: ${g.scope}\n${fixes}`;
  }).join('\n\n');

  const payload = JSON.stringify({
    pull_request: `${owner}/${repo}#${pr}`,
    model,
    instructions,
    batch: true
  });

  try {
    const result = execSync(
      `gh api /repos/${owner}/${repo}/pulls/${pr}/copilot/batch-fix --method POST --input - << 'PAYLOAD'\n${payload}\nPAYLOAD`,
      { encoding: 'utf8', timeout: 60000 }
    );
    const parsed = JSON.parse(result);
    return {
      sessionUrl: parsed.html_url || `https://github.com/${owner}/${repo}/pull/${pr}`,
      status: parsed.status || 'dispatched'
    };
  } catch (err) {
    // Fallback: use individual comment-based dispatch
    return dispatchIndividual({ owner, repo, pr, groups, model });
  }
}

/**
 * Fallback: dispatch fixes one batch at a time via comment reactions
 */
async function dispatchIndividual({ owner, repo, pr, groups, model }) {
  let dispatched = 0;
  for (const g of groups) {
    const commentIds = g.comments.map(c => c.id);
    try {
      execSync(
        `gh api /repos/${owner}/${repo}/pulls/${pr}/copilot/fix --method POST -f comment_ids='${JSON.stringify(commentIds)}' -f model='${model}'`,
        { encoding: 'utf8', timeout: 30000 }
      );
      dispatched += commentIds.length;
    } catch {
      // skip failed batches
    }
  }
  return {
    sessionUrl: `https://github.com/${owner}/${repo}/pull/${pr}`,
    status: `dispatched ${dispatched} comment(s) for fix`
  };
}

module.exports = { collectComments, groupByScope, dispatchBatchFix, formatSummary };
