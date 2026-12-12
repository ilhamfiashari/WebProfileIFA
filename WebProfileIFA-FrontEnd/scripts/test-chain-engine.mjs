#!/usr/bin/env node
// Checks the blockchain lab's engine against published test vectors (SHA-256,
// secp256k1) and against its own rules: Merkle proofs, signed transactions,
// proof of work, block and chain validation.
// Run: node scripts/test-chain-engine.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const mod = { exports: {} };
  cache.set(file, mod);
  const localRequire = (spec) => load(join(dirname(file), `${spec.replace(/^\.\//, "")}.ts`));
  new Function("exports", "require", "module", outputText)(mod.exports, localRequire, mod);
  return mod.exports;
}
const c = load(join(root, "src/lib/labs/chain-engine.ts"));

let passed = 0;
const test = (name, fn) => {
  try {
    fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (error) {
    console.error(`FAIL  ${name}\n${error.stack}`);
    process.exitCode = 1;
  }
};

// ---- SHA-256 -------------------------------------------------------------------------

test("SHA-256 matches the FIPS 180-4 vectors", () => {
  assert.equal(c.sha256Hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  assert.equal(c.sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(c.sha256Hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"), "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1");
  assert.equal(c.toHex(c.sha256(new Uint8Array(1_000_000).fill(97))), "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0");
});

test("SHA-256 agrees with Node's crypto on lengths around the block boundary", () => {
  const { createHash } = require("node:crypto");
  for (const n of [0, 1, 54, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000]) {
    const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 7 + 3) & 255);
    assert.equal(c.toHex(c.sha256(bytes)), createHash("sha256").update(bytes).digest("hex"), `length ${n}`);
  }
});

test("one flipped input bit changes about half of the 256 output bits (avalanche)", () => {
  let total = 0;
  const samples = 40;
  for (let i = 0; i < samples; i += 1) total += c.bitDifference(c.sha256Hex(`pesan ${i}`), c.sha256Hex(`pesan ${i + 1000}`));
  const average = total / samples;
  assert.ok(average > 118 && average < 138, `average ${average}`);
});

// ---- Merkle tree -------------------------------------------------------------------------

const leaves = (n) => Array.from({ length: n }, (_, i) => c.sha256Hex(`tx${i}`));

test("Merkle root: a single leaf is its own root, two leaves hash together, an odd level repeats the last hash", () => {
  const [a, b, d] = leaves(3);
  assert.equal(c.merkleRoot([a]), a);
  const ab = c.sha256OfHex(a + b);
  assert.equal(c.merkleRoot([a, b]), ab);
  assert.equal(c.merkleRoot([a, b, d]), c.sha256OfHex(ab + c.sha256OfHex(d + d)));
});

test("Merkle proofs verify for every leaf of trees of many sizes, and fail for a wrong leaf or root", () => {
  for (const n of [1, 2, 3, 4, 5, 7, 8, 9, 16, 17]) {
    const ls = leaves(n);
    const root = c.merkleRoot(ls);
    for (let i = 0; i < n; i += 1) {
      const proof = c.merkleProof(ls, i);
      assert.ok(c.verifyProof(ls[i], proof, root), `n=${n} i=${i}`);
      assert.equal(c.verifyProof(c.sha256Hex("lain"), proof, root), false);
    }
    assert.equal(c.verifyProof(ls[0], c.merkleProof(ls, 0), c.sha256Hex("akar lain")), false);
  }
  assert.equal(c.merkleProof(leaves(8), 3).length, 3, "a proof for 8 leaves has log2(8) steps");
});

test("changing any one transaction changes the Merkle root", () => {
  const ls = leaves(6);
  const root = c.merkleRoot(ls);
  for (let i = 0; i < ls.length; i += 1) {
    const copy = [...ls];
    copy[i] = c.sha256Hex("diubah");
    assert.notEqual(c.merkleRoot(copy), root);
  }
});

// ---- secp256k1 ---------------------------------------------------------------------------

test("secp256k1: the public keys of private keys 1, 2 and 3 match the published curve points", () => {
  const pub = (d) => c.keyPairFromPrivate("t", d.toString(16).padStart(64, "0")).publicKey;
  assert.equal(pub(1), "0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798");
  assert.equal(pub(2), "02c6047f9441ed7d6d3045406e95c07cd85c778e4b8cef3ca7abac09b95c709ee5");
  assert.equal(pub(3), "02f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9");
});

test("secp256k1: compressed public keys decompress back to points on the curve", () => {
  const kp = c.keyPairFromSeed("a", "benih-a");
  const p = c.decompressPoint(kp.publicKey);
  assert.ok(p);
  assert.equal((p.y * p.y) % BigInt("0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f"), (p.x * p.x * p.x + BigInt(7)) % BigInt("0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f"));
  assert.equal(c.compressPoint(p), kp.publicKey);
  assert.equal(c.decompressPoint("02" + "ff".repeat(32)), null, "an x with no point on the curve");
  assert.equal(c.decompressPoint("zz"), null);
});

test("ECDSA: a signature verifies with the right key and message, and fails for a different message, key, or altered signature", () => {
  const alice = c.keyPairFromSeed("alice", "alice");
  const bob = c.keyPairFromSeed("bob", "bob");
  const hash = c.sha256Hex("kirim 10 koin");
  const sig = c.signHash(alice.privateKey, hash);
  assert.ok(c.verifyHash(alice.publicKey, hash, sig));
  assert.equal(c.verifyHash(alice.publicKey, c.sha256Hex("kirim 11 koin"), sig), false);
  assert.equal(c.verifyHash(bob.publicKey, hash, sig), false);
  const flipped = { r: sig.r, s: (sig.s.slice(0, 63) + (sig.s.endsWith("0") ? "1" : "0")) };
  assert.equal(c.verifyHash(alice.publicKey, hash, flipped), false);
  assert.equal(c.verifyHash(alice.publicKey, hash, { r: "0".repeat(64), s: sig.s }), false);
  assert.deepEqual(c.signHash(alice.privateKey, hash), sig, "signing is deterministic here");
});

test("addresses are 20 bytes of the hash of the public key, and different seeds give different wallets", () => {
  const a = c.keyPairFromSeed("a", "satu");
  const b = c.keyPairFromSeed("b", "dua");
  assert.match(a.address, /^0x[0-9a-f]{40}$/);
  assert.notEqual(a.address, b.address);
  assert.equal(a.address, c.addressOf(a.publicKey));
});

// ---- transactions ---------------------------------------------------------------------------

const alice = c.keyPairFromSeed("Alice", "alice");
const bob = c.keyPairFromSeed("Bob", "bob");
const carol = c.keyPairFromSeed("Carol", "carol");
const genesis = c.genesisBlock([{ address: alice.address, amount: 100 }, { address: bob.address, amount: 20 }]);

test("genesis allocates balances, and its hash is stable", () => {
  const state = c.stateOfGenesis(genesis);
  assert.equal(state[alice.address].balance, 100);
  assert.equal(state[bob.address].balance, 20);
  assert.equal(genesis.hash, c.blockHash(genesis));
  assert.equal(genesis.prevHash, "0".repeat(64));
});

test("a signed transaction is accepted, and then moves balances, the fee and the nonce", () => {
  const state = c.stateOfGenesis(genesis);
  const tx = c.signTx(alice, bob.address, 30, 2, 0);
  assert.equal(c.txError(state, tx), null);
  c.applyTx(state, tx);
  assert.equal(state[alice.address].balance, 68);
  assert.equal(state[bob.address].balance, 50);
  assert.equal(state[carol.address], undefined, "the fee reaches the miner through the block's coinbase, not here");
  assert.equal(state[alice.address].nonce, 1);
});

test("transactions are refused for a forged signature, a changed amount, a stolen identity, a replay, a wrong nonce, no funds, and bad amounts", () => {
  const state = c.stateOfGenesis(genesis);
  const tx = c.signTx(alice, bob.address, 30, 1, 0);
  assert.equal(c.txError(state, { ...tx, amount: 90 }), "tanda tangan tidak valid");
  assert.equal(c.txError(state, { ...tx, to: carol.address }), "tanda tangan tidak valid");
  const forged = { ...c.signTx(carol, bob.address, 5, 0, 0), from: alice.address };
  assert.match(c.txError(state, forged), /tidak cocok dengan kunci publik/);
  const mallory = { ...tx, publicKey: carol.publicKey };
  assert.match(c.txError(state, mallory), /tidak cocok dengan kunci publik/);
  c.applyTx(state, tx);
  assert.match(c.txError(state, tx), /sudah dipakai \(replay\)/);
  assert.match(c.txError(state, c.signTx(alice, bob.address, 1, 0, 5)), /nonce harus 1/);
  assert.match(c.txError(state, c.signTx(alice, bob.address, 500, 0, 1)), /saldo kurang/);
  assert.match(c.txError(state, c.signTx(alice, bob.address, 0, 0, 1)), /jumlah harus/);
  assert.match(c.txError(state, c.signTx(alice, bob.address, 1.5, 0, 1)), /jumlah harus/);
  assert.match(c.txError(state, { ...c.signTx(alice, bob.address, 1, 0, 1), sig: null }), /tidak cocok dengan kunci publik/);
});

test("a transaction id changes with the signature, and the signature check is remembered", () => {
  const tx = c.signTx(alice, bob.address, 5, 0, 0);
  assert.notEqual(c.txId(tx), c.txId({ ...tx, sig: { r: tx.sig.r, s: "1".padStart(64, "0") } }));
  assert.equal(c.signatureValid(tx), true);
  assert.equal(c.signatureValid(tx), true);
});

// ---- blocks and proof of work -----------------------------------------------------------------

const DIFFICULTY = 2;
function mined(prev, txs, miner, difficulty = DIFFICULTY, timestamp = prev.timestamp + 10) {
  const block = c.newBlock(prev, [c.coinbaseTx(miner.address, c.REWARD + txs.reduce((n, t) => n + t.fee, 0), prev.index + 1), ...txs], miner.address, timestamp, difficulty);
  const found = c.mine(block, 0, 1_000_000);
  assert.ok(found, "a nonce exists");
  return { ...block, nonce: found.nonce, hash: found.hash };
}

test("mining finds a nonce whose hash starts with the required zeros, and the work grows about 16x per extra zero", () => {
  const block = c.newBlock(genesis, [c.coinbaseTx(carol.address, 50, 1)], carol.address, 10, 2);
  const found = c.mine(block, 0, 1_000_000);
  assert.ok(c.meetsTarget(found.hash, 2));
  assert.equal(found.hash, c.blockHash({ ...block, nonce: found.nonce }));
  assert.equal(c.mine(block, 0, 1), found.nonce === 0 ? c.mine(block, 0, 1) : null);
  let totalEasy = 0;
  let totalHard = 0;
  for (let i = 0; i < 12; i += 1) {
    const b = c.newBlock(genesis, [c.coinbaseTx(carol.address, 50, 1)], carol.address, 100 + i, 1);
    totalEasy += c.mine(b, 0, 100000).tries;
    totalHard += c.mine({ ...b, difficulty: 2 }, 0, 100000).tries;
  }
  assert.ok(totalHard > totalEasy * 4, `${totalHard} vs ${totalEasy}`);
});

test("the target is the difficulty in leading zeros, written as a 64-digit number", () => {
  assert.equal(c.targetHex(3), "000" + "f".repeat(61));
  assert.equal(c.targetHex(3).length, 64);
  assert.ok(c.meetsTarget("000abc" + "0".repeat(58), 3));
  assert.equal(c.meetsTarget("00abc" + "0".repeat(59), 3), false);
});

test("a valid chain of mined blocks passes validation and ends in the expected state", () => {
  const b1 = mined(genesis, [c.signTx(alice, bob.address, 30, 2, 0)], carol);
  const b2 = mined(b1, [c.signTx(bob, alice.address, 5, 1, 0), c.signTx(alice, carol.address, 10, 0, 1)], carol);
  const result = c.validateChain([genesis, b1, b2]);
  assert.equal(result.valid, true);
  assert.equal(result.state[alice.address].balance, 100 - 32 + 5 - 10);
  assert.equal(result.state[carol.address].balance, 50 + 2 + 50 + 1 + 10);
});

test("tampering with a transaction amount is caught: the Merkle root, the block hash and the next block's link all disagree", () => {
  const b1 = mined(genesis, [c.signTx(alice, bob.address, 30, 0, 0)], carol);
  const b2 = mined(b1, [], carol);
  const tampered = { ...b1, txs: [b1.txs[0], { ...b1.txs[1], amount: 99 }] };
  const broken = c.brokenLinks([genesis, tampered, b2]);
  assert.deepEqual(broken.map((x) => x.index), [1]);
  assert.ok(broken[0].reasons.some((r) => r.includes("Merkle root")));
  const check = c.validateChain([genesis, tampered, b2]);
  assert.equal(check.valid, false);
  assert.equal(check.brokenAt, 1);
  // fixing the Merkle root and the hash by hand still fails: the work is gone and block 2 no longer points to it
  const root = c.txRoot(tampered.txs);
  const reheaded = { ...tampered, merkleRoot: root };
  const rehashed = { ...reheaded, hash: c.blockHash(reheaded) };
  const links = c.brokenLinks([genesis, rehashed, b2]).map((x) => x.index);
  assert.ok(links.includes(2), "block 2's prevHash no longer matches");
});

test("validation rejects: a wrong prevHash, a missing proof of work, a missing or doubled coinbase, a wrong reward, and bad transactions", () => {
  const good = mined(genesis, [c.signTx(alice, bob.address, 3, 1, 0)], carol);
  const run = (block) => c.validateBlock(genesis, block, c.stateOfGenesis(genesis));
  assert.equal(run(good).ok, true);
  assert.match(run({ ...good, prevHash: "a".repeat(64), hash: c.blockHash({ ...good, prevHash: "a".repeat(64) }) }).reason, /prevHash/);
  assert.match(run({ ...good, difficulty: 6 }).reason, /hash blok tidak cocok|target/);
  const easy = c.newBlock(genesis, good.txs, carol.address, 10, 4);
  let unlucky = easy;
  for (let n = 0; ; n += 1) {
    const h = c.blockHash({ ...easy, nonce: n });
    if (!c.meetsTarget(h, 4)) {
      unlucky = { ...easy, nonce: n, hash: h };
      break;
    }
  }
  assert.match(run(unlucky).reason, /belum memenuhi target/);
  const withoutCoinbase = c.newBlock(genesis, [c.signTx(alice, bob.address, 1, 0, 0)], carol.address, 10, 0);
  assert.match(run(withoutCoinbase).reason, /coinbase/);
  const greedy = mined(genesis, [], carol);
  const doubled = { ...greedy, txs: [greedy.txs[0], greedy.txs[0]] };
  const reheaded = { ...doubled, merkleRoot: c.txRoot(doubled.txs) };
  assert.match(c.validateBlock(genesis, { ...reheaded, hash: c.blockHash(reheaded) }, c.stateOfGenesis(genesis), { pow: false }).reason, /satu transaksi coinbase/);
  const rich = c.newBlock(genesis, [c.coinbaseTx(carol.address, 1000, 1)], carol.address, 10, 0);
  assert.match(run(rich).reason, /coinbase harus 50/);
  const badTx = c.newBlock(genesis, [c.coinbaseTx(carol.address, 50, 1), c.signTx(alice, bob.address, 5000, 0, 0)], carol.address, 10, 0);
  assert.match(run(badTx).reason, /transaksi tidak sah: saldo kurang/);
});

test("a block cannot spend the same coins twice, and a failed validation leaves the state untouched", () => {
  const state = c.stateOfGenesis(genesis);
  const before = JSON.stringify(state);
  const spend = c.signTx(alice, bob.address, 80, 0, 0);
  const again = c.signTx(alice, carol.address, 80, 0, 1);
  const block = c.newBlock(genesis, [c.coinbaseTx(carol.address, 50, 1), spend, again], carol.address, 10, 0);
  const check = c.validateBlock(genesis, block, state);
  assert.equal(check.ok, false);
  assert.match(check.reason, /saldo kurang/);
  assert.equal(JSON.stringify(state), before);
});

console.log(`\n${passed} checks passed${process.exitCode ? ", some FAILED" : ""}`);
