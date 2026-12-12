import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(backendDir, '..');
const jestBin = path.join(backendDir, 'node_modules', 'jest', 'bin', 'jest.js');
const tempJsonPath = path.join(backendDir, '.jest-report-tmp.json');
const coverageSummaryPath = path.join(backendDir, 'coverage', 'coverage-summary.json');
const reportPath = path.join(repoRoot, 'docs', 'TEST_REPORT.md');

function toPosixRelative(baseDir, targetPath) {
  return path.relative(baseDir, targetPath).replace(/\\/g, '/');
}

function formatMetric(metric) {
  return `${metric.pct.toFixed(2)}% (${metric.covered}/${metric.total})`;
}

let jestExitCode = 1;

try {
  const result = spawnSync(
    process.execPath,
    [
      jestBin,
      '--runInBand',
      '--coverage',
      '--json',
      `--outputFile=${tempJsonPath}`,
      '--coverageReporters=json-summary',
      '--coverageReporters=text',
      '--coverageReporters=lcov',
    ],
    {
      cwd: backendDir,
      stdio: 'inherit',
    },
  );

  jestExitCode = result.status ?? 1;

  if (!fs.existsSync(tempJsonPath) || !fs.existsSync(coverageSummaryPath)) {
    console.error('Missing Jest JSON output or coverage summary; report not generated.');
    process.exitCode = jestExitCode || 1;
  } else {
    const jestReport = JSON.parse(fs.readFileSync(tempJsonPath, 'utf8'));
    const coverageSummary = JSON.parse(fs.readFileSync(coverageSummaryPath, 'utf8'));

    const generatedAt = new Date().toISOString();
    const overallStatus = jestReport.success && jestExitCode === 0 ? 'PASS' : 'FAIL';

    const suiteRows = [...jestReport.testResults]
      .sort((a, b) => toPosixRelative(backendDir, a.name).localeCompare(toPosixRelative(backendDir, b.name)))
      .map((suite) => {
        const name = toPosixRelative(backendDir, suite.name);
        const passed = suite.assertionResults.filter((t) => t.status === 'passed').length;
        const failed = suite.assertionResults.filter((t) => t.status === 'failed').length;
        const total = suite.assertionResults.length;
        const durationSec = ((suite.endTime - suite.startTime) / 1000).toFixed(2);
        const status = suite.status === 'passed' ? 'PASS' : 'FAIL';
        return `| \`${name}\` | ${status} | ${passed}/${total} | ${failed} | ${durationSec}s |`;
      });

    const totalCov = coverageSummary.total;
    const fileCovRows = Object.entries(coverageSummary)
      .filter(([key]) => key !== 'total')
      .map(([filePath, metrics]) => ({
        file: toPosixRelative(backendDir, filePath),
        metrics,
      }))
      .sort((a, b) => a.file.localeCompare(b.file))
      .map(
        ({ file, metrics }) =>
          `| \`${file}\` | ${metrics.statements.pct.toFixed(2)}% | ${metrics.branches.pct.toFixed(2)}% | ${metrics.functions.pct.toFixed(2)}% | ${metrics.lines.pct.toFixed(2)}% |`,
      );

    const markdown = [
      '# Backend Test & Coverage Report',
      '',
      `Generated: ${generatedAt}`,
      '',
      '## Summary',
      '',
      `- **Overall Status**: ${overallStatus}`,
      `- **Test Suites**: ${jestReport.numPassedTestSuites} passed, ${jestReport.numFailedTestSuites} failed, ${jestReport.numTotalTestSuites} total`,
      `- **Tests**: ${jestReport.numPassedTests} passed, ${jestReport.numFailedTests} failed, ${jestReport.numTotalTests} total`,
      '- **Coverage Gate**: Statements >= 90%, Branches >= 85%, Functions >= 90%, Lines >= 90%',
      '',
      '## Overall Coverage',
      '',
      '| Metric | Coverage | Threshold |',
      '| --- | --- | --- |',
      `| Statements | ${formatMetric(totalCov.statements)} | 90% |`,
      `| Branches | ${formatMetric(totalCov.branches)} | 85% |`,
      `| Functions | ${formatMetric(totalCov.functions)} | 90% |`,
      `| Lines | ${formatMetric(totalCov.lines)} | 90% |`,
      '',
      '## Test Suites',
      '',
      '| Suite | Status | Passed / Total | Failed | Duration |',
      '| --- | --- | --- | --- | --- |',
      ...suiteRows,
      '',
      '## Per-File Coverage',
      '',
      '| File | Statements | Branches | Functions | Lines |',
      '| --- | --- | --- | --- | --- |',
      ...fileCovRows,
      '',
    ].join('\n');

    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(reportPath, markdown, 'utf8');
    console.log(`Generated ${toPosixRelative(repoRoot, reportPath)} (${overallStatus}).`);
    process.exitCode = jestExitCode;
  }
} finally {
  fs.rmSync(tempJsonPath, { force: true });
}
