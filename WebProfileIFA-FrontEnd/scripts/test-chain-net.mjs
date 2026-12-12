#!/usr/bin/env node
// Checks the blockchain lab's peer-to-peer simulation: gossip, mempools,
// forks and the longest-chain rule, conflicting payments, a 51% rewrite of
// history, and proof of stake.  Run: node scripts/test-chain-net.mjs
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
const n = load(join(root, "src/lib/labs/chain-net.ts"));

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

const wallet = (net, name) => net.wallets.find((w) => w.name === name);
const run = (net, ticks) => {
  for (let i = 0; i < ticks; i += 1) net.step();
};
const until = (net, cond, max = 600) => {
  for (let i = 0; i < max; i += 1) {
    if (cond()) return true;
    net.step();
  }
  return cond();
};
/** Let the network quiet down: two competing tips of equal length only resolve when the next block arrives, so one miner keeps going. */
const settle = (net) => {
  for (const id of net.order) net.nodes[id].hashPower = id === "A" ? (net.difficulty <= 2 ? 0.15 : 0.5) : 0;
  until(net, () => agree(net) && net.inFlight.length === 0, 1500);
};
const agree = (net) => net.order.every((id) => net.nodes[id].chain.length === net.nodes.A.chain.length && net.tip(id).hash === net.tip("A").hash);

test("the network starts with six nodes on one genesis block, seven links and balances for five users", () => {
  const net = new n.ChainNet({ consensus: "pow" });
  assert.equal(net.order.length, 6);
  assert.equal(n.LINKS.length, 7);
  assert.ok(net.order.every((id) => net.nodes[id].chain.length === 1 && net.tip(id).hash === net.genesis.hash));
  assert.equal(net.nodes.A.state[wallet(net, "Alice").address].balance, 100);
});

test("a transaction spreads over the links to every mempool before any block takes it", () => {
  const net = new n.ChainNet({ consensus: "pow" });
  for (const id of net.order) net.nodes[id].hashPower = 0;
  const tx = c.signTx(wallet(net, "Alice"), wallet(net, "Bob").address, 10, 1, 0);
  assert.equal(net.submit("A", tx), null);
  assert.equal(net.nodes.A.mempool.length, 1);
  assert.equal(net.nodes.D.mempool.length, 0, "not there yet: gossip takes time");
  run(net, 12);
  assert.ok(net.order.every((id) => net.nodes[id].mempool.length === 1), "every node has it");
  assert.ok(net.log.some((e) => e.stage === "mempool"));
});

test("a transaction is mined, confirmed on every node, and balances agree everywhere", () => {
  const net = new n.ChainNet({ consensus: "pow" });
  const alice = wallet(net, "Alice");
  const bob = wallet(net, "Bob");
  const tx = c.signTx(alice, bob.address, 30, 2, 0);
  assert.equal(net.submit("C", tx), null);
  assert.ok(until(net, () => net.confirmations("A", c.txId(tx)) >= 3), "three confirmations");
  settle(net);
  assert.ok(agree(net), "all nodes on one chain");
  for (const id of net.order) {
    assert.equal(net.nodes[id].state[alice.address].balance, 68, id);
    assert.equal(net.nodes[id].state[bob.address].balance, 80, id);
    assert.equal(c.validateChain(net.nodes[id].chain).valid, true);
  }
  assert.equal(net.confirmations("A", c.txId(tx)) >= 3, true);
  assert.equal(net.nodes.A.mempool.length, 0);
});

test("a transaction that breaks the rules is refused at the door, with the reason", () => {
  const net = new n.ChainNet({ consensus: "pow" });
  const alice = wallet(net, "Alice");
  const bob = wallet(net, "Bob");
  assert.match(net.submit("A", c.signTx(alice, bob.address, 500, 0, 0)), /saldo kurang/);
  assert.match(net.submit("A", c.signTx(alice, bob.address, 5, 0, 7)), /nonce harus 0/);
  const forged = { ...c.signTx(alice, bob.address, 5, 0, 0), amount: 50 };
  assert.match(net.submit("B", forged), /tanda tangan tidak valid/);
  assert.equal(net.nodes.A.mempool.length + net.nodes.B.mempool.length, 0);
  assert.ok(net.log.some((e) => e.stage === "reject"));
});

test("two payments with the same nonce sent to different nodes: only one is ever confirmed, and the money moves once", () => {
  const net = new n.ChainNet({ consensus: "pow" });
  const alice = wallet(net, "Alice");
  const toBob = c.signTx(alice, wallet(net, "Bob").address, 60, 1, 0);
  const toCarol = c.signTx(alice, wallet(net, "Carol").address, 60, 1, 0);
  assert.equal(net.submit("A", toBob), null);
  assert.equal(net.submit("D", toCarol), null);
  assert.ok(until(net, () => net.confirmations("A", c.txId(toBob)) + net.confirmations("A", c.txId(toCarol)) >= 3));
  settle(net);
  assert.ok(agree(net));
  const inChain = [toBob, toCarol].filter((t) => net.confirmations("A", c.txId(t)) > 0);
  assert.equal(inChain.length, 1, "exactly one of the two");
  const state = net.nodes.A.state;
  assert.equal(state[alice.address].balance, 100 - 61);
  assert.equal(state[wallet(net, "Bob").address].balance + state[wallet(net, "Carol").address].balance, 50 + 50 + 60);
});

test("when two miners find a block at nearly the same moment the network forks, and then converges on the longest chain", () => {
  let forked = false;
  for (let seed = 0; seed < 3 && !forked; seed += 1) {
    const net = new n.ChainNet({ consensus: "pow", difficulty: 2 });
    for (const id of net.order) net.nodes[id].hashPower = 3;
    run(net, 150);
    forked = net.log.some((e) => e.stage === "fork");
    if (forked) {
      settle(net);
      assert.ok(agree(net), "converged");
      assert.equal(c.validateChain(net.nodes.A.chain).valid, true);
      assert.ok(net.order.some((id) => net.orphans(id).length > 0), "someone holds a block that lost");
    }
  }
  assert.ok(forked, "a fork appears with fast blocks and slow links");
});

test("a node never accepts a block with a bad hash, a bad link, or invalid transactions", () => {
  const net = new n.ChainNet({ consensus: "pow" });
  const node = net.nodes.A;
  const good = (() => {
    const t = net.template(node);
    return { ...t, ...c.mine(t, 0, 1_000_000) && { nonce: c.mine(t, 0, 1_000_000).nonce, hash: c.mine(t, 0, 1_000_000).hash } };
  })();
  assert.equal(net.append(node, { ...good, hash: "0".repeat(64) }), false);
  assert.equal(net.append(node, { ...good, prevHash: "1".repeat(64) }), false);
  const theft = { ...good, txs: [good.txs[0], c.signTx(wallet(net, "Alice"), wallet(net, "Bob").address, 5000, 0, 0)] };
  assert.equal(net.append(node, theft), false);
  assert.equal(node.chain.length, 1);
  assert.equal(net.append(node, good), true);
  assert.equal(node.chain.length, 2);
});

test("a 51% attacker mining in secret can undo a confirmed payment by releasing a longer chain", () => {
  const net = new n.ChainNet({ consensus: "pow" });
  const eve = wallet(net, "Eve");
  const bob = wallet(net, "Bob");
  const carol = wallet(net, "Carol");
  net.nodes.F.hashPower = 9; // more than the other five together
  const payment = c.signTx(eve, bob.address, 40, 1, 0);
  assert.equal(net.submit("A", payment), null);
  assert.ok(until(net, () => net.confirmations("B", c.txId(payment)) >= 2), "Bob sees two confirmations");
  assert.equal(net.nodes.B.state[bob.address].balance, 90, "Bob has been paid");
  const conflicting = c.signTx(eve, carol.address, 40, 1, 0);
  net.startWithhold("F", [eve.address], [conflicting], net.confirmations("F", c.txId(payment)));
  assert.equal(net.nodes.F.chain.length < net.nodes.B.chain.length, true, "the attacker rewound its own chain");
  assert.ok(until(net, () => net.nodes.F.chain.length > net.nodes.B.chain.length + 1, 800), "the secret chain overtakes");
  assert.ok(net.confirmations("B", c.txId(payment)) > 0, "the public chain still has the payment");
  net.release("F");
  assert.ok(until(net, () => net.confirmations("B", c.txId(payment)) === 0, 200), "the payment disappears from the public chain");
  settle(net);
  assert.ok(agree(net));
  assert.equal(net.nodes.B.state[bob.address].balance, 50, "Bob is back to his old balance");
  assert.equal(net.nodes.B.state[carol.address].balance, 90, "the conflicting payment is the one that stuck");
  assert.ok(net.log.some((e) => e.stage === "reorg"));
  assert.equal(c.validateChain(net.nodes.B.chain).valid, true);
});

test("an attacker with little hash power cannot catch up with the honest chain", () => {
  const net = new n.ChainNet({ consensus: "pow" });
  net.nodes.F.hashPower = 1;
  net.startWithhold("F", [], []);
  run(net, 250);
  const publicLength = Math.max(...net.order.filter((id) => id !== "F").map((id) => net.nodes[id].chain.length));
  assert.ok(net.nodes.F.chain.length < publicLength, `${net.nodes.F.chain.length} vs ${publicLength}`);
  net.release("F");
  settle(net);
  assert.ok(agree(net));
  assert.ok(net.nodes.A.chain.every((b) => b.miner !== net.nodes.F.wallet.address || b.index === 0), "none of the secret blocks survived");
});

test("proof of stake: the proposer is drawn by stake, signs the block, and the others check both", () => {
  const net = new n.ChainNet({ consensus: "pos" });
  net.nodes.A.stake = 50;
  const tx = c.signTx(wallet(net, "Alice"), wallet(net, "Bob").address, 10, 1, 0);
  assert.equal(net.submit("B", tx), null);
  assert.ok(until(net, () => net.nodes.A.chain.length >= 60, 2000), "sixty blocks");
  settle(net);
  assert.ok(agree(net));
  const chain = net.nodes.A.chain;
  assert.ok(net.confirmations("A", c.txId(tx)) > 0);
  const proposals = chain.slice(1).filter((b) => b.proposer === "A").length;
  assert.ok(proposals / (chain.length - 1) > 0.3, `A proposed ${proposals} of ${chain.length - 1}`);
  for (const b of chain.slice(1)) {
    assert.equal(b.proposer, net.proposerFor(b.prevHash, b.index));
    assert.ok(c.verifyHash(net.nodes[b.proposer].wallet.publicKey, b.hash, b.proposerSig));
    assert.equal(b.difficulty, 0);
  }
  assert.equal(c.validateChain(chain, { pow: false }).valid, true);
});

test("proof of stake refuses a block from a validator who was not drawn", () => {
  const net = new n.ChainNet({ consensus: "pos" });
  const node = net.nodes.A;
  const tip = net.tip("A");
  const drawn = net.proposerFor(tip.hash, tip.index + 1);
  const other = net.order.find((id) => id !== drawn);
  const template = net.template(net.nodes[other]);
  const block = { ...template, hash: c.blockHash(template), proposer: other, proposerSig: c.signHash(net.nodes[other].wallet.privateKey, c.blockHash(template)) };
  assert.equal(net.append(node, block), false);
  assert.ok(net.log.some((e) => e.stage === "reject" && e.text.includes("tidak terpilih") === false && e.text.includes("validator yang terpilih")));
  const right = net.nodes[drawn];
  const tpl = net.template(right);
  const ok = { ...tpl, hash: c.blockHash(tpl), proposer: drawn, proposerSig: c.signHash(right.wallet.privateKey, c.blockHash(tpl)) };
  assert.equal(net.append(node, ok), true);
  const forgedSig = { ...ok, proposerSig: c.signHash(net.nodes[other].wallet.privateKey, ok.hash) };
  const node2 = net.nodes.B;
  assert.equal(net.append(node2, forgedSig), false);
});

test("confirmations count blocks on top, and zero for something not in the chain", () => {
  const net = new n.ChainNet({ consensus: "pow" });
  const tx = c.signTx(wallet(net, "Dave"), wallet(net, "Bob").address, 3, 0, 0);
  assert.equal(net.confirmations("A", c.txId(tx)), 0);
  net.submit("A", tx);
  assert.ok(until(net, () => net.confirmations("A", c.txId(tx)) >= 1));
  const first = net.confirmations("A", c.txId(tx));
  assert.ok(until(net, () => net.confirmations("A", c.txId(tx)) > first));
});

console.log(`\n${passed} checks passed${process.exitCode ? ", some FAILED" : ""}`);
