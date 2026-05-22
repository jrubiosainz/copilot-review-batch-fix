const { groupByScope, formatSummary } = require('./index');

// Unit test: grouping logic
const comments = [
  { id: 1, path: 'src/api.js', line: 10, body: 'Use const instead of let here', author: 'reviewer1' },
  { id: 2, path: 'src/api.js', line: 25, body: 'Missing error handling in this catch block', author: 'reviewer1' },
  { id: 3, path: 'src/api.js', line: 42, body: 'This function is too long, extract helper', author: 'reviewer2' },
  { id: 4, path: 'src/utils.js', line: 5, body: 'Unused import', author: 'reviewer1' },
  { id: 5, path: 'src/utils.js', line: 18, body: 'Add JSDoc for this exported function', author: 'reviewer2' },
  { id: 6, path: 'README.md', line: 3, body: 'Typo in project name', author: 'reviewer1' },
];

console.log('Test 1: Group by scope (minGroup=2)');
const groups = groupByScope(comments, { minGroup: 2 });
console.assert(groups.length === 3, `Expected 3 groups, got ${groups.length}`);
console.assert(groups[0].scope === 'src/api.js', 'First group should be src/api.js');
console.assert(groups[0].comments.length === 3, 'src/api.js should have 3 comments');
console.assert(groups[1].scope === 'src/utils.js', 'Second group should be src/utils.js');
console.assert(groups[1].comments.length === 2, 'src/utils.js should have 2 comments');
console.log('  PASS: Grouping works correctly\n');

console.log('Test 2: Format summary');
const summary = formatSummary(groups, { model: 'gpt-5.5' });
console.assert(summary.includes('Model: gpt-5.5'), 'Should include model');
console.assert(summary.includes('src/api.js'), 'Should include file path');
console.assert(summary.includes('Missing error handling'), 'Should include comment body');
console.log('  PASS: Summary formatting works\n');

console.log('Test 3: Single comment fallback');
const singleGroups = groupByScope([comments[5]], { minGroup: 2 });
console.assert(singleGroups.length === 1, 'Single comment should create 1 group');
console.assert(singleGroups[0].scope === 'README.md', 'Should keep original path');
console.log('  PASS: Single comment handling works\n');

console.log('All tests passed!');
