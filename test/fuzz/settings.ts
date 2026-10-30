// FUZZ_SEED reproduces a failing run exactly; FUZZ_RUNS scales the effort
// (requests per route per identity in the API fuzzer).
export const FUZZ_SEED = process.env.FUZZ_SEED
  ? Number(process.env.FUZZ_SEED)
  : Math.floor(Math.random() * 0x7fffffff);
export const FUZZ_RUNS = Number(process.env.FUZZ_RUNS ?? 20);

// eslint-disable-next-line no-console
console.log(`[fuzz] seed=${FUZZ_SEED} runs=${FUZZ_RUNS}  (rerun: FUZZ_SEED=${FUZZ_SEED} npm run test:fuzz)`);
