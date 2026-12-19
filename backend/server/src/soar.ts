import { createHmac } from 'node:crypto';
import { BN } from '@coral-xyz/anchor';
import { Keypair, PublicKey, Transaction } from '@solana/web3.js';
import { SoarProgram } from '@magicblock-labs/soar-sdk';
import { SOAR } from '../../sdk/src/enrollment.ts';
import { type CrashoClient, weekOf, P } from '../../sdk/src/index.ts';

// Domain-separated, recoverable on the single devnet host. No additional
// private files or secrets in proof storage. Preserve this host across upgrades.
export function productKey(host: Keypair, purpose: string) {
  return Keypair.fromSeed(
    createHmac('sha256', host.secretKey)
      .update('CRASHO/devnet/v1/' + purpose)
      .digest(),
  );
}
export const titles = ['Banked steal', 'Rode a Crash', 'Defended a raid', 'Owned copy', 'Core claim'];
export const currentWeek = () => weekOf(Math.floor(Date.now() / 1000));
export const boardName = (n: number) => 'CRASHO Week ' + n;
export class Rankings {
  readonly game: PublicKey;
  readonly boards = new Map<number, PublicKey>();
  readonly badges: PublicKey[];
  // The SDK has a mutable instruction builder. Never share it across requests.
  get sdk() {
    return SoarProgram.getFromConnection(this.c.base, this.host.publicKey);
  }
  constructor(
    readonly c: CrashoClient,
    readonly host: Keypair,
  ) {
    this.game = productKey(host, 'soar').publicKey;
    const { utils } = this.sdk;
    this.badges = titles.map((_, i) => utils.deriveAchievementAddress(new BN(i + 1), this.game)[0]);
  }
  async load(setup = false) {
    if (!(await this.c.base.getAccountInfo(SOAR))?.executable) throw Error('SOAR program unavailable');
    const owner = this.host.publicKey,
      sdk = this.sdk;
    if (setup && !(await this.c.base.getAccountInfo(this.game))) {
      // The SDK declares const enums, which isolated TS runners cannot inline. Action = Web = 2.
      const { transaction } = await sdk.initializeNewGame(
        this.game,
        'CRASHO',
        'Play the Market',
        2,
        2,
        P.collection,
        [owner],
      );
      console.log(
        'SOAR game',
        String(this.game),
        await this.c.sendBase(transaction, [this.host, productKey(this.host, 'soar')]),
      );
    }
    const g = await sdk.fetchGameAccount(this.game);
    if (g.meta.title !== 'CRASHO' || !g.auth.some((k) => k.equals(owner)))
      throw Error('Wrong SOAR game authority');
    for (const [i, key] of this.badges.entries()) {
      if (setup && !(await this.c.base.getAccountInfo(key))) {
        const { transaction } = await sdk.addNewGameAchievement(
          this.game,
          owner,
          titles[i],
          'CRASHO · ' + titles[i],
          P.collection,
        );
        console.log(titles[i], String(key), await this.c.sendBase(transaction, [this.host]));
      }
      const a = await sdk.fetchAchievementAccount(key);
      if (!a.game.equals(this.game) || a.title !== titles[i]) throw Error('Wrong SOAR achievement');
    }
    for (let i = 1; i <= g.leaderboardCount.toNumber(); i++) {
      const key = sdk.utils.deriveLeaderBoardAddress(new BN(i), this.game)[0];
      const board = await sdk.fetchLeaderBoardAccount(key);
      const n = Number(board.description.match(/^CRASHO Week (\d+)$/)?.[1]);
      if (
        !board.game.equals(this.game) ||
        !Number.isSafeInteger(n) ||
        !board.topEntries ||
        board.allowMultipleScores ||
        (await sdk.fetchLeaderBoardTopEntriesAccount(board.topEntries)).isAscending
      )
        throw Error('Unexpected SOAR board');
      this.boards.set(n, key);
    }
    if (!setup && !this.boards.has(currentWeek())) throw Error('Run setup-products.ts for the current Week');
    await this.ensureWeeks();
  }
  async ensureWeeks() {
    const n = currentWeek();
    for (const week of [n, n + 1])
      if (!this.boards.has(week)) {
        const { transaction, newLeaderBoard } = await this.sdk.addNewGameLeaderBoard(
          this.game,
          this.host.publicKey,
          boardName(week),
          P.collection,
          20,
          false,
          0,
          new BN(0),
          new BN('18446744073709551615'),
          false,
        );
        console.log(boardName(week), String(newLeaderBoard), await this.c.sendBase(transaction, [this.host]));
        this.boards.set(week, newLeaderBoard);
      }
  }
  board(n: number) {
    const key = this.boards.get(n);
    if (!key) throw Error('No SOAR leaderboard for Week ' + n);
    return key;
  }
  async ready(user: PublicKey, now = Math.floor(Date.now() / 1000)) {
    // Sessions cover four hours plus one hour for the actual match.
    // At queue time only require boards that this room could settle into.
    const sdk = this.sdk;
    const keys = [...new Set([weekOf(now), weekOf(now + 3600)])].map(
      (n) => sdk.utils.derivePlayerScoresListAddress(user, this.board(n))[0],
    );
    return (await this.c.base.getMultipleAccountsInfo(keys)).every((a) => a?.owner.equals(SOAR));
  }
  async enroll(tx: Transaction, user: PublicKey, now = Math.floor(Date.now() / 1000)) {
    const sdk = this.sdk;
    const weeks = [...new Set([weekOf(now), weekOf(now + 5 * 3600)])];
    const player = sdk.utils.derivePlayerAddress(user)[0];
    if (!(await this.c.base.getAccountInfo(player)))
      tx.add((await sdk.initializePlayerAccount(user, 'CRASHO', PublicKey.default)).transaction);
    for (const n of weeks) {
      const board = this.board(n);
      if (!(await this.c.base.getAccountInfo(sdk.utils.derivePlayerScoresListAddress(user, board)[0])))
        tx.add((await sdk.registerPlayerEntryForLeaderBoard(user, board)).transaction);
    }
  }
  async top(n: number) {
    const board = this.board(n),
      sdk = this.sdk;
    const top = await sdk.fetchLeaderBoardTopEntriesAccount(sdk.utils.deriveLeaderTopEntriesAddress(board)[0]);
    const rows = await Promise.all(
      top.topScores
        .filter((s) => !s.player.equals(PublicKey.default))
        .map(async (s) => {
          const { user } = await sdk.fetchPlayerAccount(s.player);
          return {
            owner: String(user),
            points: s.entry.score.toNumber(),
            entry: String(sdk.utils.derivePlayerScoresListAddress(user, board)[0]),
          };
        }),
    );
    return { board: String(board), rows };
  }
  async unlock(user: PublicKey, week: number, i: number) {
    const sdk = this.sdk,
      badge = this.badges[i];
    const key = sdk.utils.derivePlayerAchievementAddress(user, badge)[0];
    if (await this.c.base.getAccountInfo(key)) return;
    const { transaction } = await sdk.unlockPlayerAchievement(
      user,
      this.host.publicKey,
      badge,
      this.board(week),
      this.game,
    );
    return this.c.sendBase(transaction, [this.host]);
  }
}
