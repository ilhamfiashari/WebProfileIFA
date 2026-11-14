import {
  type Block,
  type KeyPair,
  REWARD,
  type State,
  type Tx,
  applyTx,
  blockHash,
  cloneState,
  coinbaseTx,
  genesisBlock,
  keyPairFromSeed,
  mine,
  newBlock,
  sha256Hex,
  signHash,
  stateOfGenesis,
  txError,
  txId,
  validateBlock,
  validateChain,
  verifyHash,
} from "./chain-engine";

/**
 * A small peer-to-peer network of nodes, each with its own copy of the chain
 * and its own mempool. Transactions and blocks travel over links with a delay,
 * so nodes briefly disagree, forks appear, and the longest valid chain wins.
 *
 * Time advances in ticks. In proof of work every miner tries a number of
 * nonces per tick in proportion to its hash power (the SHA-256 is real); in
 * proof of stake a validator is drawn by stake and proposes a block.
 */

export type Consensus = "pow" | "pos";
export type NodeId = string;
export type Stage = "tx" | "broadcast" | "mempool" | "mining" | "block" | "propagate" | "confirm" | "fork" | "reorg" | "reject" | "attack";

export type NetNode = {
  id: NodeId;
  name: string;
  wallet: KeyPair;
  hashPower: number;
  stake: number;
  chain: Block[];
  state: State;
  mempool: Tx[];
  /** Every block this node has seen, including the ones that lost. */
  known: Map<string, Block>;
  /** Attacker mode: keep mined blocks private until released. */
  withhold: boolean;
  work: { key: string; template: Block; nonce: number } | null;
  nonceBase: number;
  seen: Set<string>;
  triesTotal: number;
};

export type Msg = {
  id: number;
  kind: "tx" | "block" | "chain";
  from: NodeId;
  to: NodeId;
  sentAt: number;
  deliverAt: number;
  label: string;
  tx?: Tx;
  block?: Block;
  chain?: Block[];
};

export type LogEntry = { tick: number; node: NodeId | null; stage: Stage; text: string };

export const NODE_IDS = ["A", "B", "C", "D", "E", "F"] as const;
/** Links as [from, to, delay in ticks]. */
export const LINKS: [NodeId, NodeId, number][] = [
  ["A", "B", 1],
  ["B", "C", 2],
  ["C", "D", 1],
  ["D", "E", 2],
  ["E", "F", 1],
  ["F", "A", 3],
  ["B", "E", 2],
];

export const USER_NAMES = ["Alice", "Bob", "Carol", "Dave", "Eve"] as const;
const USER_BALANCE: Record<string, number> = { Alice: 100, Bob: 50, Carol: 50, Dave: 50, Eve: 100 };
export const TRIES_PER_POWER = 250;
export const MAX_TXS_PER_BLOCK = 4;
/** A slot is longer than the slowest path through the network, so honest proposals rarely collide. */
export const SLOT_TICKS = 8;

export type NetOptions = { consensus: Consensus; difficulty?: number };

export class ChainNet {
  consensus: Consensus;
  difficulty: number;
  tick = 0;
  nodes: Record<NodeId, NetNode> = {};
  order: NodeId[] = [...NODE_IDS];
  wallets: KeyPair[] = [];
  log: LogEntry[] = [];
  inFlight: Msg[] = [];
  genesis: Block;
  private nextMsg = 1;
  private pending: LogEntry[] = [];
  private keyOf: Record<string, KeyPair> = {};

  constructor(options: NetOptions) {
    this.consensus = options.consensus;
    this.difficulty = options.difficulty ?? 3;
    this.wallets = USER_NAMES.map((n) => keyPairFromSeed(n, `pengguna-${n.toLowerCase()}`));
    this.genesis = genesisBlock(this.wallets.map((w) => ({ address: w.address, amount: USER_BALANCE[w.name] })));
    this.order.forEach((id, i) => {
      const wallet = keyPairFromSeed(`Node ${id}`, `simpul-${id.toLowerCase()}`);
      this.keyOf[wallet.address] = wallet;
      this.nodes[id] = {
        id,
        name: `Node ${id}`,
        wallet,
        hashPower: 1,
        stake: 10,
        chain: [this.genesis],
        state: stateOfGenesis(this.genesis),
        mempool: [],
        known: new Map([[this.genesis.hash, this.genesis]]),
        withhold: false,
        work: null,
        nonceBase: i * 10_000_000,
        seen: new Set(),
        triesTotal: 0,
      };
    });
  }

  // ---- helpers -------------------------------------------------------------------

  private emit(node: NodeId | null, stage: Stage, text: string) {
    const entry = { tick: this.tick, node, stage, text };
    this.log.push(entry);
    this.pending.push(entry);
    if (this.log.length > 600) this.log.splice(0, this.log.length - 400);
  }
  peers(id: NodeId): { id: NodeId; delay: number }[] {
    return LINKS.filter(([a, b]) => a === id || b === id).map(([a, b, d]) => ({ id: a === id ? b : a, delay: d }));
  }
  private delayBetween(a: NodeId, b: NodeId) {
    return LINKS.find(([x, y]) => (x === a && y === b) || (x === b && y === a))?.[2] ?? 2;
  }
  private send(msg: Omit<Msg, "id" | "sentAt" | "deliverAt">) {
    this.inFlight.push({ ...msg, id: this.nextMsg++, sentAt: this.tick, deliverAt: this.tick + this.delayBetween(msg.from, msg.to) });
  }
  tip(id: NodeId) {
    const chain = this.nodes[id].chain;
    return chain[chain.length - 1];
  }
  /** Where the lottery sits in proof of stake: the validator drawn for the block after `prev`, weighted by stake. */
  proposerFor(prevHash: string, index: number): NodeId {
    const stakes = this.order.map((id) => ({ id, stake: this.nodes[id].stake })).filter((s) => s.stake > 0);
    const total = stakes.reduce((n, s) => n + s.stake, 0);
    let pick = Number(BigInt(`0x${sha256Hex(`${prevHash}|${index}`).slice(0, 12)}`) % BigInt(Math.max(total, 1)));
    for (const s of stakes) {
      if (pick < s.stake) return s.id;
      pick -= s.stake;
    }
    return stakes[0]?.id ?? "A";
  }

  // ---- transactions ---------------------------------------------------------------

  /** The state a new transaction is checked against: confirmed balances plus what is already waiting in the mempool. */
  private pendingState(node: NetNode): State {
    const trial = cloneState(node.state);
    for (const tx of [...node.mempool].sort((x, y) => x.nonce - y.nonce)) if (txError(trial, tx) === null) applyTx(trial, tx);
    return trial;
  }

  /** Hand a signed transaction to one node. Returns why it was refused, or null. */
  submit(nodeId: NodeId, tx: Tx): string | null {
    const node = this.nodes[nodeId];
    const id = txId(tx);
    this.emit(nodeId, "tx", `transaksi ${id.slice(0, 8)} masuk ke ${node.name}: ${tx.amount} dari ${short(tx.from)} ke ${short(tx.to)}`);
    return this.acceptTx(node, tx, null);
  }

  private acceptTx(node: NetNode, tx: Tx, from: NodeId | null): string | null {
    const id = txId(tx);
    if (node.seen.has(`tx:${id}`)) return null;
    node.seen.add(`tx:${id}`);
    const error = txError(this.pendingState(node), tx);
    if (error) {
      this.emit(node.id, "reject", `${node.name} menolak transaksi ${id.slice(0, 8)}: ${error}`);
      return error;
    }
    node.mempool.push(tx);
    this.emit(node.id, "mempool", `${node.name} menaruh ${id.slice(0, 8)} di mempool (${node.mempool.length} menunggu)`);
    for (const peer of this.peers(node.id)) {
      if (peer.id === from) continue;
      this.send({ kind: "tx", from: node.id, to: peer.id, label: `tx ${id.slice(0, 6)}`, tx });
    }
    return null;
  }

  confirmations(nodeId: NodeId, id: string): number {
    const chain = this.nodes[nodeId].chain;
    for (let i = chain.length - 1; i >= 0; i -= 1) if (chain[i].txs.some((t) => txId(t) === id)) return chain.length - i;
    return 0;
  }

  // ---- blocks ---------------------------------------------------------------------------

  private template(node: NetNode): Block {
    const tip = node.chain[node.chain.length - 1];
    const trial = cloneState(node.state);
    const picked: Tx[] = [];
    for (const tx of [...node.mempool].sort((a, b) => b.fee - a.fee || a.nonce - b.nonce)) {
      if (picked.length >= MAX_TXS_PER_BLOCK) break;
      if (txError(trial, tx) === null) {
        applyTx(trial, tx);
        picked.push(tx);
      }
    }
    const fees = picked.reduce((n, t) => n + t.fee, 0);
    return newBlock(tip, [coinbaseTx(node.wallet.address, REWARD + fees, tip.index + 1), ...picked], node.wallet.address, this.tick, this.consensus === "pow" ? this.difficulty : 0);
  }

  private append(node: NetNode, block: Block): boolean {
    const tip = node.chain[node.chain.length - 1];
    const trial = cloneState(node.state);
    const check = validateBlock(tip, block, trial, { pow: this.consensus === "pow" });
    if (!check.ok) {
      this.emit(node.id, "reject", `${node.name} menolak blok #${block.index} (${block.hash.slice(0, 8)}): ${check.reason}`);
      return false;
    }
    if (this.consensus === "pos") {
      const expected = this.proposerFor(block.prevHash, block.index);
      const key = this.nodes[expected].wallet.publicKey;
      if (block.proposer !== expected || !block.proposerSig || !verifyHash(key, block.hash, block.proposerSig)) {
        this.emit(node.id, "reject", `${node.name} menolak blok #${block.index}: penyusul bukan validator yang terpilih (${expected}) atau tanda tangannya salah`);
        return false;
      }
    }
    node.chain.push(block);
    node.state = trial;
    node.known.set(block.hash, block);
    const included = new Set(block.txs.map(txId));
    node.mempool = node.mempool.filter((t) => !included.has(txId(t)));
    node.work = null;
    return true;
  }

  private relayBlock(node: NetNode, block: Block, except: NodeId | null) {
    for (const peer of this.peers(node.id)) {
      if (peer.id === except) continue;
      this.send({ kind: "block", from: node.id, to: peer.id, label: `blok #${block.index}`, block });
    }
  }

  private produced(node: NetNode, block: Block) {
    node.known.set(block.hash, block);
    node.seen.add(`blk:${block.hash}`);
    if (!this.append(node, { ...block })) return;
    const how = this.consensus === "pow" ? `menemukan nonce ${block.nonce}` : "terpilih sebagai penyusul blok";
    this.emit(node.id, "block", `${node.name} ${how}: blok #${block.index} ${block.hash.slice(0, 10)}… berisi ${block.txs.length - 1} transaksi`);
    if (node.withhold) {
      this.emit(node.id, "attack", `${node.name} menyimpan blok #${block.index} secara rahasia (belum disebarkan)`);
      return;
    }
    this.relayBlock(node, block, null);
  }

  private onBlock(node: NetNode, block: Block, from: NodeId) {
    const key = `blk:${block.hash}`;
    if (node.seen.has(key)) return;
    node.seen.add(key);
    node.known.set(block.hash, block);
    // an attacker deliberately stays on its private fork instead of following the public chain
    if (node.withhold) return;
    const tip = node.chain[node.chain.length - 1];
    if (block.prevHash === tip.hash) {
      if (this.append(node, block)) {
        this.emit(node.id, "propagate", `${node.name} menerima dan memverifikasi blok #${block.index} dari ${from}`);
        if (!node.withhold) this.relayBlock(node, block, from);
      }
      return;
    }
    if (block.index <= tip.index) {
      const mine = node.chain[block.index];
      if (mine && mine.hash !== block.hash) this.emit(node.id, "fork", `${node.name} melihat blok #${block.index} yang bersaing (${block.hash.slice(0, 8)}) dan tetap memakai ${mine.hash.slice(0, 8)}`);
      return;
    }
    this.emit(node.id, "fork", `${node.name} menerima blok #${block.index} yang induknya tidak dikenal; meminta rantai dari ${from}`);
    this.send({ kind: "chain", from, to: node.id, label: "rantai", chain: this.nodes[from].chain.slice() });
  }

  private onChain(node: NetNode, chain: Block[], from: NodeId) {
    const key = `chain:${chain[chain.length - 1].hash}`;
    if (node.seen.has(key)) return;
    node.seen.add(key);
    if (node.withhold || chain.length <= node.chain.length) return;
    const check = validateChain(chain, { pow: this.consensus === "pow" });
    if (!check.valid) {
      this.emit(node.id, "reject", `${node.name} menolak rantai dari ${from}: blok #${check.brokenAt} ${check.reason}`);
      return;
    }
    const old = node.chain;
    const inNew = new Set(chain.flatMap((b) => b.txs.map(txId)));
    const orphaned = old.flatMap((b) => b.txs.slice(1)).filter((t) => !inNew.has(txId(t)));
    let fork = 0;
    while (fork < old.length && fork < chain.length && old[fork].hash === chain[fork].hash) fork += 1;
    for (const b of chain) node.known.set(b.hash, b);
    node.chain = chain.slice();
    node.state = check.state;
    node.work = null;
    const replaced = old.length - fork;
    this.emit(node.id, "reorg", `${node.name} pindah ke rantai yang lebih panjang (${chain.length} blok): ${replaced} blok sendiri dibuang, ${chain.length - fork} blok baru diterima`);
    node.mempool = this.revalidate(node, [...node.mempool, ...orphaned].filter((t) => !inNew.has(txId(t))));
    if (orphaned.length > 0) this.emit(node.id, "reorg", `${orphaned.length} transaksi dari blok yang dibuang dikembalikan ke mempool atau hilang karena bertabrakan`);
    for (const peer of this.peers(node.id)) {
      if (peer.id === from) continue;
      this.send({ kind: "chain", from: node.id, to: peer.id, label: "rantai", chain: chain.slice() });
    }
  }

  private revalidate(node: NetNode, txs: Tx[]): Tx[] {
    const trial = cloneState(node.state);
    const kept: Tx[] = [];
    const seen = new Set<string>();
    for (const tx of [...txs].sort((a, b) => a.nonce - b.nonce)) {
      const id = txId(tx);
      if (seen.has(id)) continue;
      seen.add(id);
      if (txError(trial, tx) === null) {
        applyTx(trial, tx);
        kept.push(tx);
      }
    }
    return kept;
  }

  // ---- the clock ------------------------------------------------------------------------------

  /** Advance one tick; returns the log entries it produced. */
  step(): LogEntry[] {
    this.pending = [];
    this.tick += 1;
    const due = this.inFlight.filter((m) => m.deliverAt <= this.tick);
    this.inFlight = this.inFlight.filter((m) => m.deliverAt > this.tick);
    for (const msg of due) {
      const node = this.nodes[msg.to];
      if (msg.kind === "tx" && msg.tx) this.acceptTx(node, msg.tx, msg.from);
      else if (msg.kind === "block" && msg.block) this.onBlock(node, msg.block, msg.from);
      else if (msg.kind === "chain" && msg.chain) this.onChain(node, msg.chain, msg.from);
    }
    if (this.consensus === "pow") this.minePow();
    else this.proposePos();
    return this.pending;
  }

  private minePow() {
    for (const id of this.order) {
      const node = this.nodes[id];
      if (node.hashPower <= 0) continue;
      const tip = node.chain[node.chain.length - 1];
      const key = `${tip.hash}|${node.mempool.map(txId).join(",")}`;
      if (!node.work || node.work.key !== key) {
        node.work = { key, template: this.template(node), nonce: node.nonceBase };
        if (node.mempool.length > 0 || node.chain.length === 1) this.emit(id, "mining", `${node.name} mulai menambang blok #${tip.index + 1} di atas ${tip.hash.slice(0, 8)}`);
      }
      const tries = Math.round(node.hashPower * TRIES_PER_POWER);
      const found = mine(node.work.template, node.work.nonce, tries);
      node.triesTotal += found ? found.tries : tries;
      if (found) {
        const block = { ...node.work.template, nonce: found.nonce, hash: found.hash };
        this.produced(node, block);
      } else node.work.nonce += tries;
    }
  }

  private proposePos() {
    if (this.tick % SLOT_TICKS !== 0) return;
    for (const id of this.order) {
      const node = this.nodes[id];
      if (node.stake <= 0) continue;
      const tip = node.chain[node.chain.length - 1];
      if (this.proposerFor(tip.hash, tip.index + 1) !== id) continue;
      const template = this.template(node);
      const block: Block = { ...template, hash: blockHash(template), proposer: id, proposerSig: signHash(node.wallet.privateKey, blockHash(template)) };
      this.produced(node, block);
    }
  }

  setPower(id: NodeId, power: number) {
    this.nodes[id].hashPower = Math.max(0, power);
  }
  setStake(id: NodeId, stake: number) {
    this.nodes[id].stake = Math.max(0, stake);
  }

  // ---- attacker controls ---------------------------------------------------------------------------

  /**
   * Start mining in secret. The attacker first goes back `rewind` blocks (to the block before the payment it wants to undo),
   * `drop` removes its own earlier payments from the mempool, and `add` puts a conflicting one in.
   */
  startWithhold(id: NodeId, drop: string[], add: Tx[], rewind = 0) {
    const node = this.nodes[id];
    node.withhold = true;
    if (rewind > 0 && node.chain.length - rewind >= 1) {
      const orphaned = node.chain.slice(node.chain.length - rewind).flatMap((b) => b.txs.slice(1));
      node.chain = node.chain.slice(0, node.chain.length - rewind);
      const check = validateChain(node.chain, { pow: this.consensus === "pow" });
      if (check.valid) node.state = check.state;
      node.mempool = this.revalidate(node, [...node.mempool, ...orphaned]);
    }
    node.mempool = node.mempool.filter((t) => !drop.includes(t.from));
    for (const tx of add) {
      node.seen.add(`tx:${txId(tx)}`);
      if (txError(this.pendingState(node), tx) === null) node.mempool.push(tx);
    }
    node.work = null;
    this.emit(id, "attack", `${node.name} berhenti menyebarkan blok dan menambang rantai rahasia`);
  }

  /** Publish the private chain. Honest nodes accept it only if it is longer than theirs. */
  release(id: NodeId) {
    const node = this.nodes[id];
    if (!node.withhold) return;
    node.withhold = false;
    this.emit(id, "attack", `${node.name} merilis rantai rahasia (${node.chain.length} blok) ke jaringan`);
    for (const peer of this.peers(id)) this.send({ kind: "chain", from: id, to: peer.id, label: "rantai rahasia", chain: node.chain.slice() });
  }

  /** Blocks this node has seen that are not on its chain: the losers of forks. */
  orphans(id: NodeId): Block[] {
    const node = this.nodes[id];
    const onChain = new Set(node.chain.map((b) => b.hash));
    return [...node.known.values()].filter((b) => !onChain.has(b.hash)).sort((a, b) => a.index - b.index);
  }

  /** Total number of blocks that all nodes agree on (the common prefix of every node's chain). */
  agreedHeight(): number {
    const chains = this.order.map((id) => this.nodes[id].chain);
    let i = 0;
    while (chains.every((c) => c[i] && c[i].hash === chains[0][i]?.hash)) i += 1;
    return i - 1;
  }
}

const short = (address: string) => (address.startsWith("0x") ? `${address.slice(0, 6)}…${address.slice(-4)}` : address);
