// Read only. One independent denominator per room, including oracle and keeper failures.
import { rate } from './room-audit.ts';
if (!process.argv[2]) throw Error('Usage: er-rate.ts ROOM [ROOM ...]');
for (const id of process.argv.slice(2)) {
  const report = await rate(Number(id), process.env.CRASHO_ER_URL);
  console.log(JSON.stringify(report));
  if (!report.rawPass || !report.adjustedPass) process.exitCode = 1;
}
