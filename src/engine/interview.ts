import type { Scenario } from '../deck/schema';
import { rng } from './exam';
import { type Progress, scenarioStatus } from './progress';

// A mock interview (1.2): a few scenarios in a row, those not yet passed first, then the rest,
// each part in a new random order.
export const MOCK_SIZE = 5;

export function pickMock(all: Scenario[], p: Progress, size = MOCK_SIZE, seed = crypto.getRandomValues(new Uint32Array(1))[0]): string[] {
  const next = rng(seed);
  const order = (xs: Scenario[]) =>
    xs
      .map((x) => ({ x, k: next() }))
      .sort((a, b) => a.k - b.k)
      .map((e) => e.x.id);
  const passed = (x: Scenario) => scenarioStatus(p.s?.[x.id]) === 'passed';
  return [...order(all.filter((x) => !passed(x))), ...order(all.filter(passed))].slice(0, size);
}
