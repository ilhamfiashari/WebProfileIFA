/**
 * The blockchain lab's engine: the real algorithms, small enough to read.
 *
 *  - SHA-256 (FIPS 180-4), written out so it runs synchronously in the browser
 *  - a Merkle tree with inclusion proofs
 *  - ECDSA on secp256k1, the curve Bitcoin and Ethereum use
 *  - signed account-model transactions, blocks, and proof of work
 *  - full validation of a block and of a whole chain
 *
 * Simplified on purpose: one SHA-256 where Bitcoin uses two, text headers where
 * Bitcoin uses binary ones, a deterministic (not RFC 6979) signing nonce, and
 * addresses cut from a SHA-256 of the public key. Nothing here protects real money.
 */

// ----------------------------------------------------------------------------
// bytes and SHA-256
// ----------------------------------------------------------------------------

const encoder = new TextEncoder();
export const utf8 = (text: string) => encoder.encode(text);
export const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
export function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
const W = new Uint32Array(64);

export function sha256(message: Uint8Array): Uint8Array {
  const length = message.length;
  const padded = new Uint8Array(Math.ceil((length + 9) / 64) * 64);
  padded.set(message);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((length * 8) / 0x100000000));
  view.setUint32(padded.length - 4, (length * 8) >>> 0);
  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) W[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + W[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) | 0;
    }
    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
    h5 = (h5 + f) | 0;
    h6 = (h6 + g) | 0;
    h7 = (h7 + h) | 0;
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((word, i) => outView.setUint32(i * 4, word >>> 0));
  return out;
}

export const sha256Hex = (text: string) => toHex(sha256(utf8(text)));
export const sha256OfHex = (hex: string) => toHex(sha256(fromHex(hex)));

/** How many of the 256 output bits differ between two hex hashes. */
export function bitDifference(a: string, b: string): number {
  let count = 0;
  const x = fromHex(a);
  const y = fromHex(b);
  for (let i = 0; i < x.length; i += 1) {
    let v = x[i] ^ y[i];
    while (v) {
      count += v & 1;
      v >>= 1;
    }
  }
  return count;
}

// ----------------------------------------------------------------------------
// Merkle tree
// ----------------------------------------------------------------------------

export type ProofStep = { hash: string; side: "left" | "right" };

/** Every level of the tree, from the leaves (as given) up to the root. An odd level repeats its last hash, as Bitcoin does. */
export function merkleLevels(leaves: string[]): string[][] {
  if (leaves.length === 0) return [[sha256Hex("")]];
  const levels: string[][] = [leaves];
  while (levels[levels.length - 1].length > 1) {
    const level = levels[levels.length - 1];
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const right = level[i + 1] ?? level[i];
      next.push(toHex(sha256(fromHex(level[i] + right))));
    }
    levels.push(next);
  }
  return levels;
}
export const merkleRoot = (leaves: string[]) => {
  const levels = merkleLevels(leaves);
  return levels[levels.length - 1][0];
};

export function merkleProof(leaves: string[], index: number): ProofStep[] {
  const levels = merkleLevels(leaves);
  const proof: ProofStep[] = [];
  let i = index;
  for (let l = 0; l < levels.length - 1; l += 1) {
    const level = levels[l];
    const sibling = i % 2 === 0 ? (level[i + 1] ?? level[i]) : level[i - 1];
    proof.push({ hash: sibling, side: i % 2 === 0 ? "right" : "left" });
    i = Math.floor(i / 2);
  }
  return proof;
}

export function verifyProof(leaf: string, proof: ProofStep[], root: string): boolean {
  let hash = leaf;
  for (const step of proof) hash = toHex(sha256(fromHex(step.side === "right" ? hash + step.hash : step.hash + hash)));
  return hash === root;
}

// ----------------------------------------------------------------------------
// ECDSA on secp256k1
// ----------------------------------------------------------------------------
// (BigInt constants are written as calls because the project targets ES2017, which has no BigInt literals)


const B0 = BigInt(0);
const B1 = BigInt(1);
const B2 = BigInt(2);
const B3 = BigInt(3);
const B4 = BigInt(4);
const B7 = BigInt(7);
const B8 = BigInt(8);
const P = BigInt("0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f");
const N = BigInt("0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141");
const GX = BigInt("0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798");
const GY = BigInt("0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8");

const mod = (a: bigint, m: bigint = P) => ((a % m) + m) % m;
function modInv(a: bigint, m: bigint): bigint {
  let [r0, r1] = [mod(a, m), m];
  let [s0, s1] = [B1, B0];
  while (r1 !== B0) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
  }
  return mod(s0, m);
}
function modPow(base: bigint, exp: bigint, m: bigint): bigint {
  let result = B1;
  let b = mod(base, m);
  let e = exp;
  while (e > B0) {
    if (e & B1) result = (result * b) % m;
    b = (b * b) % m;
    e >>= B1;
  }
  return result;
}

type Jac = { x: bigint; y: bigint; z: bigint } | null; // Jacobian coordinates, null is the point at infinity
export type Point = { x: bigint; y: bigint };
const G: Point = { x: GX, y: GY };

function jacDouble(p: Jac): Jac {
  if (!p || p.y === B0) return null;
  const ysq = (p.y * p.y) % P;
  const s = (B4 * p.x * ysq) % P;
  const m = (B3 * p.x * p.x) % P;
  const x = mod(m * m - B2 * s);
  const y = mod(m * (s - x) - B8 * ysq * ysq);
  const z = (B2 * p.y * p.z) % P;
  return { x, y, z };
}
function jacAdd(p: Jac, q: Jac): Jac {
  if (!p) return q;
  if (!q) return p;
  const z1sq = (p.z * p.z) % P;
  const z2sq = (q.z * q.z) % P;
  const u1 = (p.x * z2sq) % P;
  const u2 = (q.x * z1sq) % P;
  const s1 = (p.y * q.z * z2sq) % P;
  const s2 = (q.y * p.z * z1sq) % P;
  if (u1 === u2) return s1 === s2 ? jacDouble(p) : null;
  const h = mod(u2 - u1);
  const r = mod(s2 - s1);
  const h2 = (h * h) % P;
  const h3 = (h * h2) % P;
  const v = (u1 * h2) % P;
  const x = mod(r * r - h3 - B2 * v);
  const y = mod(r * (v - x) - s1 * h3);
  const z = (h * p.z * q.z) % P;
  return { x, y, z };
}
function toAffine(p: Jac): Point | null {
  if (!p) return null;
  const zi = modInv(p.z, P);
  const zi2 = (zi * zi) % P;
  return { x: (p.x * zi2) % P, y: (p.y * zi2 * zi) % P };
}
function multiply(point: Point, k: bigint): Point | null {
  let result: Jac = null;
  let addend: Jac = { x: point.x, y: point.y, z: B1 };
  let n = mod(k, N);
  while (n > B0) {
    if (n & B1) result = jacAdd(result, addend);
    addend = jacDouble(addend);
    n >>= B1;
  }
  return toAffine(result);
}
const pad64 = (n: bigint) => n.toString(16).padStart(64, "0");

export const compressPoint = (p: Point) => (p.y % B2 === B0 ? "02" : "03") + pad64(p.x);
export function decompressPoint(hex: string): Point | null {
  if (!/^0[23][0-9a-f]{64}$/.test(hex)) return null;
  const x = BigInt(`0x${hex.slice(2)}`);
  if (x >= P) return null;
  const y2 = mod(x * x * x + B7);
  let y = modPow(y2, (P + B1) / B4, P);
  if ((y * y) % P !== y2) return null;
  if ((y % B2 === B0) !== (hex.startsWith("02"))) y = P - y;
  return { x, y };
}

export type KeyPair = { name: string; privateKey: string; publicKey: string; address: string };
export const addressOf = (publicKey: string) => `0x${sha256Hex(publicKey).slice(0, 40)}`;

/** A key pair derived from a seed phrase, so the simulator always starts from the same wallets. */
export function keyPairFromSeed(name: string, seed: string): KeyPair {
  const d = (BigInt(`0x${sha256Hex(seed)}`) % (N - B1)) + B1;
  return keyPairFromPrivate(name, pad64(d));
}

export function keyPairFromPrivate(name: string, privateKey: string): KeyPair {
  const pub = multiply(G, BigInt(`0x${privateKey}`))!;
  const publicKey = compressPoint(pub);
  return { name, privateKey, publicKey, address: addressOf(publicKey) };
}

export type Signature = { r: string; s: string };

export function signHash(privateKey: string, hashHex: string): Signature {
  const d = BigInt(`0x${privateKey}`);
  const z = BigInt(`0x${hashHex}`);
  for (let counter = 0; ; counter += 1) {
    const k = BigInt(`0x${sha256Hex(`${privateKey}|${hashHex}|${counter}`)}`) % N;
    if (k === B0) continue;
    const point = multiply(G, k)!;
    const r = mod(point.x, N);
    if (r === B0) continue;
    let s = mod(modInv(k, N) * (z + r * d), N);
    if (s === B0) continue;
    if (s > N / B2) s = N - s; // low-s, as Bitcoin requires
    return { r: pad64(r), s: pad64(s) };
  }
}

export function verifyHash(publicKey: string, hashHex: string, sig: Signature): boolean {
  const pub = decompressPoint(publicKey);
  if (!pub || !/^[0-9a-f]{64}$/.test(sig.r) || !/^[0-9a-f]{64}$/.test(sig.s)) return false;
  const r = BigInt(`0x${sig.r}`);
  const s = BigInt(`0x${sig.s}`);
  if (r <= B0 || r >= N || s <= B0 || s >= N) return false;
  const z = BigInt(`0x${hashHex}`);
  const w = modInv(s, N);
  const u1 = mod(z * w, N);
  const u2 = mod(r * w, N);
  const a = multiply(G, u1);
  const b = multiply(pub, u2);
  const sum = toAffine(jacAdd(a ? { ...a, z: B1 } : null, b ? { ...b, z: B1 } : null));
  return sum !== null && mod(sum.x, N) === r;
}

// ----------------------------------------------------------------------------
// transactions and state
// ----------------------------------------------------------------------------

export const COINBASE = "COINBASE";
export const REWARD = 50;

export type Tx = {
  from: string;
  to: string;
  amount: number;
  fee: number;
  /** How many transactions `from` has sent before; stops the same signed payment from being replayed. */
  nonce: number;
  publicKey: string;
  sig: Signature | null;
};

export const txPayload = (tx: Pick<Tx, "from" | "to" | "amount" | "fee" | "nonce">) => `${tx.from}|${tx.to}|${tx.amount}|${tx.fee}|${tx.nonce}`;
/** What gets signed. */
export const txSigningHash = (tx: Pick<Tx, "from" | "to" | "amount" | "fee" | "nonce">) => sha256Hex(txPayload(tx));
/** The transaction's identity: the payload and the signature, so two different signatures mean two different transactions. */
export const txId = (tx: Tx) => sha256Hex(`${txPayload(tx)}|${tx.publicKey}|${tx.sig ? tx.sig.r + tx.sig.s : ""}`);

export function signTx(from: KeyPair, to: string, amount: number, fee: number, nonce: number): Tx {
  const body = { from: from.address, to, amount, fee, nonce };
  return { ...body, publicKey: from.publicKey, sig: signHash(from.privateKey, txSigningHash(body)) };
}
export const coinbaseTx = (to: string, amount: number, height: number): Tx => ({ from: COINBASE, to, amount, fee: 0, nonce: height, publicKey: "", sig: null });

const signatureMemo = new Map<string, boolean>();
/** Signature check, remembered by transaction id: every node verifies the same transaction, but the maths only has to run once. */
export function signatureValid(tx: Tx): boolean {
  if (tx.from === COINBASE) return true;
  if (!tx.sig) return false;
  const key = txId(tx);
  const known = signatureMemo.get(key);
  if (known !== undefined) return known;
  const ok = addressOf(tx.publicKey) === tx.from && verifyHash(tx.publicKey, txSigningHash(tx), tx.sig);
  signatureMemo.set(key, ok);
  return ok;
}

export type Account = { balance: number; nonce: number };
export type State = Record<string, Account>;
export const cloneState = (state: State): State => Object.fromEntries(Object.entries(state).map(([k, v]) => [k, { ...v }]));
const account = (state: State, address: string): Account => (state[address] ??= { balance: 0, nonce: 0 });

/** Why a transaction cannot be applied to this state, or null if it can. */
export function txError(state: State, tx: Tx): string | null {
  if (tx.from === COINBASE) return null;
  if (!Number.isInteger(tx.amount) || tx.amount <= 0) return "jumlah harus bilangan bulat positif";
  if (!Number.isInteger(tx.fee) || tx.fee < 0) return "biaya (fee) tidak valid";
  if (!tx.sig || addressOf(tx.publicKey) !== tx.from) return "alamat pengirim tidak cocok dengan kunci publik";
  if (!signatureValid(tx)) return "tanda tangan tidak valid";
  const acc = state[tx.from] ?? { balance: 0, nonce: 0 };
  if (tx.nonce !== acc.nonce) return tx.nonce < acc.nonce ? `nonce ${tx.nonce} sudah dipakai (replay), nonce berikutnya ${acc.nonce}` : `nonce harus ${acc.nonce}`;
  if (acc.balance < tx.amount + tx.fee) return `saldo kurang (${acc.balance} < ${tx.amount + tx.fee})`;
  return null;
}

/** Apply a transaction that has already passed `txError`. The fee leaves the sender here and reaches the miner through the block's coinbase. */
export function applyTx(state: State, tx: Tx) {
  if (tx.from === COINBASE) {
    account(state, tx.to).balance += tx.amount;
    return;
  }
  const from = account(state, tx.from);
  from.balance -= tx.amount + tx.fee;
  from.nonce += 1;
  account(state, tx.to).balance += tx.amount;
}

// ----------------------------------------------------------------------------
// blocks
// ----------------------------------------------------------------------------

export type Block = {
  index: number;
  prevHash: string;
  merkleRoot: string;
  timestamp: number;
  /** Number of leading zero hex digits the hash must have. */
  difficulty: number;
  nonce: number;
  miner: string;
  txs: Tx[];
  hash: string;
  /** Proof of stake only: who proposed the block and their signature over its hash. */
  proposer?: string;
  proposerSig?: Signature;
};

export const ZERO_HASH = "0".repeat(64);
export const headerString = (b: Pick<Block, "index" | "prevHash" | "merkleRoot" | "timestamp" | "difficulty">, nonce: number) => `${b.index}|${b.prevHash}|${b.merkleRoot}|${b.timestamp}|${b.difficulty}|${nonce}`;
export const blockHash = (b: Pick<Block, "index" | "prevHash" | "merkleRoot" | "timestamp" | "difficulty" | "nonce">) => sha256Hex(headerString(b, b.nonce));
export const meetsTarget = (hash: string, difficulty: number) => hash.startsWith("0".repeat(difficulty));
/** The target as a 64-digit number: any hash at or below it is valid. */
export const targetHex = (difficulty: number) => "0".repeat(difficulty) + "f".repeat(64 - difficulty);
export const txRoot = (txs: Tx[]) => merkleRoot(txs.map(txId));

export function newBlock(prev: Block, txs: Tx[], miner: string, timestamp: number, difficulty: number): Block {
  const body = { index: prev.index + 1, prevHash: prev.hash, merkleRoot: txRoot(txs), timestamp, difficulty, nonce: 0 };
  return { ...body, miner, txs, hash: blockHash(body) };
}

/** Try nonces from `start`; returns the winning nonce, or null after `maxTries`. */
export function mine(block: Block, start: number, maxTries: number): { nonce: number; hash: string; tries: number } | null {
  const base = `${block.index}|${block.prevHash}|${block.merkleRoot}|${block.timestamp}|${block.difficulty}|`;
  const zeros = "0".repeat(block.difficulty);
  for (let i = 0; i < maxTries; i += 1) {
    const nonce = start + i;
    const hash = sha256Hex(base + nonce);
    if (hash.startsWith(zeros)) return { nonce, hash, tries: i + 1 };
  }
  return null;
}

export function genesisBlock(allocations: { address: string; amount: number }[]): Block {
  const txs = allocations.map((a, i) => coinbaseTx(a.address, a.amount, i));
  const body = { index: 0, prevHash: ZERO_HASH, merkleRoot: txRoot(txs), timestamp: 0, difficulty: 0, nonce: 0 };
  return { ...body, miner: COINBASE, txs, hash: blockHash(body) };
}

export function stateOfGenesis(genesis: Block): State {
  const state: State = {};
  for (const tx of genesis.txs) applyTx(state, tx);
  return state;
}

export type BlockCheck = { ok: true } | { ok: false; reason: string };
const fail = (reason: string): BlockCheck => ({ ok: false, reason });

/** Check one block against its parent and the state after the parent. On success, `state` is advanced; on failure it is left as it was. */
export function validateBlock(prev: Block, block: Block, state: State, options: { pow?: boolean } = {}): BlockCheck {
  const pow = options.pow ?? true;
  if (block.index !== prev.index + 1) return fail(`nomor blok ${block.index}, seharusnya ${prev.index + 1}`);
  if (block.prevHash !== prev.hash) return fail("prevHash tidak cocok dengan hash blok sebelumnya");
  if (blockHash(block) !== block.hash) return fail("hash blok tidak cocok dengan isi header (data berubah setelah ditambang)");
  if (pow && !meetsTarget(block.hash, block.difficulty)) return fail(`hash belum memenuhi target (butuh ${block.difficulty} nol di depan)`);
  if (txRoot(block.txs) !== block.merkleRoot) return fail("Merkle root tidak cocok dengan daftar transaksi");
  if (block.timestamp < prev.timestamp) return fail("waktu blok lebih awal dari blok sebelumnya");
  const first = block.txs[0];
  if (!first || first.from !== COINBASE) return fail("transaksi pertama harus coinbase (hadiah penambang)");
  if (block.txs.slice(1).some((t) => t.from === COINBASE)) return fail("hanya boleh ada satu transaksi coinbase");
  const trial = cloneState(state);
  let fees = 0;
  for (const tx of block.txs.slice(1)) {
    const error = txError(trial, tx);
    if (error) return fail(`transaksi tidak sah: ${error}`);
    applyTx(trial, tx);
    fees += tx.fee;
  }
  if (first.amount !== REWARD + fees || first.to !== block.miner) return fail(`coinbase harus ${REWARD + fees} untuk penambang`);
  applyTx(trial, first);
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, trial);
  return { ok: true };
}

export type ChainCheck = { valid: true; state: State } | { valid: false; brokenAt: number; reason: string };

export function validateChain(chain: Block[], options: { pow?: boolean } = {}): ChainCheck {
  if (chain.length === 0) return { valid: false, brokenAt: 0, reason: "rantai kosong" };
  if (blockHash(chain[0]) !== chain[0].hash) return { valid: false, brokenAt: 0, reason: "hash blok genesis tidak cocok" };
  const state = stateOfGenesis(chain[0]);
  for (let i = 1; i < chain.length; i += 1) {
    const check = validateBlock(chain[i - 1], chain[i], state, options);
    if (!check.ok) return { valid: false, brokenAt: i, reason: check.reason };
  }
  return { valid: true, state };
}

/** Which blocks fail by themselves (hash, link, target, Merkle root), ignoring transaction rules; used to colour a chain. */
export function brokenLinks(chain: Block[], options: { pow?: boolean } = {}): { index: number; reasons: string[] }[] {
  const pow = options.pow ?? true;
  const result: { index: number; reasons: string[] }[] = [];
  chain.forEach((b, i) => {
    const reasons: string[] = [];
    if (blockHash(b) !== b.hash) reasons.push("hash tidak cocok dengan header");
    if (i > 0 && b.prevHash !== chain[i - 1].hash) reasons.push("prevHash tidak cocok dengan blok sebelumnya");
    if (i > 0 && pow && !meetsTarget(b.hash, b.difficulty)) reasons.push("hash belum memenuhi target");
    if (txRoot(b.txs) !== b.merkleRoot) reasons.push("Merkle root tidak cocok dengan transaksi");
    if (reasons.length > 0) result.push({ index: i, reasons });
  });
  return result;
}
