/** One thing that is right or wrong about what an agent built. */
export type Check = {
  /** The case it is about, if it is about one. */
  case?: string;
  name: string;
  passed: boolean;
  /** Seen by the judge, and not measured. */
  judged?: true;
  why?: string;
};

/** What a build is worth, from 0 to 1. */
export type Value = {
  /** The share of the checks that pass. */
  score: number;
  /** 1 if it passes every check but the last, the judge's opinion of all. */
  faultless: number;
  /** 1 if the judge would publish it as it is. */
  publishable: number;
};

/** The builds of each brief, once per time it was built. */
export type Builds = Record<string, Value[]>;

/**
 * A mean and how far off it may be, 19 times out of 20. NaN with too few builds
 * to tell.
 */
export type Estimate = { mean: number; margin: number };

/** The same as means: the share of the builds that are faultless, and so on. */
export type Score = Record<keyof Value, Estimate>;

/** Only what the judge says of a build as a whole isn't about a case. */
const isOpinion = (check: Check) => check.judged && !check.case;

export function valueOf(checks: Check[]): Value {
  const passing = checks.filter(({ passed }) => passed);
  const failing = checks.filter(({ passed }) => !passed);
  return {
    score: passing.length / checks.length,
    faultless: failing.every(isOpinion) ? 1 : 0,
    publishable: passing.some(isOpinion) ? 1 : 0,
  };
}

const each = (estimateOf: (name: keyof Value) => Estimate): Score => ({
  score: estimateOf("score"),
  faultless: estimateOf("faultless"),
  publishable: estimateOf("publishable"),
});

/** Every brief counts the same, however many checks it has. */
export function scoreOf(builds: Builds): Score {
  return each((name) => estimate(columnOf(builds, name)));
}

/** How much better `after` does than `before`, on the briefs both have. */
export function difference(before: Builds, after: Builds): Score {
  const ids = Object.keys(before).filter((id) => id in after);
  return each((name) => {
    const [a, b] = [before, after].map((builds) =>
      estimate(columnOf(pick(builds, ids), name)),
    ) as [Estimate, Estimate];
    return { mean: b.mean - a.mean, margin: Math.hypot(a.margin, b.margin) };
  });
}

const pick = (builds: Builds, ids: string[]): Builds =>
  Object.fromEntries(ids.map((id) => [id, builds[id]!]));

const columnOf = (builds: Builds, name: keyof Value) =>
  Object.values(builds).map((times) => times.map((value) => value[name]));

const mean = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * The mean over the briefs. These are fixed, so what differs from run to run
 * is only what an agent makes of the same brief: the spread within the briefs,
 * which is taken to be the same for each, as there are few builds of one.
 */
function estimate(briefs: number[][]): Estimate {
  const squares = briefs.flatMap((values) =>
    values.map((value) => (value - mean(values)) ** 2),
  );
  const freedom = squares.length - briefs.length;
  const variance = squares.reduce((sum, square) => sum + square, 0) / freedom;
  const spread = briefs.reduce((sum, { length }) => sum + variance / length, 0);
  return {
    mean: mean(briefs.map(mean)),
    margin:
      freedom >= 10
        ? (timesOff(freedom) * Math.sqrt(spread)) / briefs.length
        : NaN,
  };
}

/**
 * How many standard errors a mean is off at most, 19 times out of 20: a fit of
 * the t distribution that is right to 0.01 from 10 degrees of freedom up.
 */
export const timesOff = (freedom: number) =>
  1.96 + 2.37 / freedom + 2.8 / freedom ** 2;
