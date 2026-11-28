import * as anchor from "@anchor-lang/core";
import { BN, Program } from "@anchor-lang/core";
import { Keypair, PublicKey } from "@solana/web3.js";
import { createHash } from "crypto";
import { expect } from "chai";
import { SoloTrade } from "../target/types/solo_trade";
import idl from "../target/idl/solo_trade.json";

const WSOL = new PublicKey("So11111111111111111111111111111111111111112");
const JUP = new PublicKey("JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN");

const sha256 = (s: string): number[] => Array.from(createHash("sha256").update(s).digest());

async function expectError(p: Promise<unknown>, code: string): Promise<void> {
  try {
    await p;
  } catch (e: unknown) {
    const err = e as { error?: { errorCode?: { code?: string } } };
    const actual = err.error?.errorCode?.code ?? String(e);
    expect(actual).to.contain(code);
    return;
  }
  expect.fail(`expected error ${code}, but the transaction succeeded`);
}

describe("solo_trade", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = new Program<SoloTrade>(idl as SoloTrade, provider);
  const owner = provider.wallet.publicKey;
  const attacker = Keypair.generate();

  const agentPda = (id: number): PublicKey =>
    PublicKey.findProgramAddressSync(
      [Buffer.from("agent"), owner.toBuffer(), new BN(id).toArrayLike(Buffer, "le", 8)],
      program.programId,
    )[0];

  const register = (id: number, name: string, trade = 200, daily = 500, open = 3, tokens = [WSOL]) =>
    program.methods
      .registerAgent(new BN(id), name, trade, daily, open, tokens)
      .accountsPartial({ agent: agentPda(id), owner })
      .rpc();

  const ID = 1;
  const agent = agentPda(ID);

  describe("register_agent", () => {
    it("registers an agent in Training status", async () => {
      await register(ID, "SOL Hunter");
      const acc = await program.account.agent.fetch(agent);
      expect(acc.owner.toBase58()).to.equal(owner.toBase58());
      expect(acc.agentId.toNumber()).to.equal(ID);
      expect(acc.name).to.equal("SOL Hunter");
      expect(acc.status).to.deep.equal({ training: {} });
      expect(acc.maxTradeBps).to.equal(200);
      expect(acc.maxDailyLossBps).to.equal(500);
      expect(acc.maxOpenPositions).to.equal(3);
      expect(acc.allowedTokens.map((t) => t.toBase58())).to.deep.equal([WSOL.toBase58()]);
      expect(acc.strategyVersion).to.equal(0);
      expect(acc.createdAt.toNumber()).to.be.greaterThan(0);
    });

    it("rejects a name longer than 32 bytes", async () => {
      await expectError(register(2, "x".repeat(33)), "NameTooLong");
    });

    it("rejects an empty name", async () => {
      await expectError(register(3, ""), "NameTooLong");
    });

    it("rejects max_trade_bps above 2500", async () => {
      await expectError(register(4, "Bad", 2501), "InvalidLimit");
    });

    it("rejects zero max_daily_loss_bps", async () => {
      await expectError(register(5, "Bad", 200, 0), "InvalidLimit");
    });

    it("rejects max_open_positions above 5", async () => {
      await expectError(register(6, "Bad", 200, 500, 6), "InvalidLimit");
    });

    it("rejects more than 5 allowed tokens", async () => {
      const tokens = Array.from({ length: 6 }, () => Keypair.generate().publicKey);
      await expectError(register(7, "Bad", 200, 500, 3, tokens), "TooManyTokens");
    });
  });

  describe("update_limits", () => {
    it("updates limits as owner", async () => {
      await program.methods.updateLimits(1000, 800, 2, [WSOL, JUP]).accountsPartial({ agent, owner }).rpc();
      const acc = await program.account.agent.fetch(agent);
      expect(acc.maxTradeBps).to.equal(1000);
      expect(acc.maxDailyLossBps).to.equal(800);
      expect(acc.maxOpenPositions).to.equal(2);
      expect(acc.allowedTokens).to.have.length(2);
    });

    it("rejects a non-owner", async () => {
      await expectError(
        program.methods
          .updateLimits(1000, 800, 2, [WSOL])
          .accountsPartial({ agent, owner: attacker.publicKey })
          .signers([attacker])
          .rpc(),
        "Unauthorized",
      );
    });

    it("rejects invalid bps", async () => {
      await expectError(
        program.methods.updateLimits(1000, 2001, 2, [WSOL]).accountsPartial({ agent, owner }).rpc(),
        "InvalidLimit",
      );
    });
  });

  describe("update_strategy + submit_evaluation", () => {
    it("rejects evaluation before any strategy exists", async () => {
      await expectError(
        program.methods.submitEvaluation(20, 500, 900, 150).accountsPartial({ agent, owner }).rpc(),
        "NoStrategy",
      );
    });

    it("stores strategy hash v1", async () => {
      const hash = sha256('{"version":1}');
      await program.methods.updateStrategy(hash, 1).accountsPartial({ agent, owner }).rpc();
      const acc = await program.account.agent.fetch(agent);
      expect(acc.strategyVersion).to.equal(1);
      expect(Array.from(acc.strategyHash)).to.deep.equal(hash);
    });

    it("rejects a stale (equal) version", async () => {
      await expectError(
        program.methods.updateStrategy(sha256("replay"), 1).accountsPartial({ agent, owner }).rpc(),
        "StaleStrategyVersion",
      );
    });

    it("rejects an all-zero hash", async () => {
      await expectError(
        program.methods.updateStrategy(new Array(32).fill(0), 5).accountsPartial({ agent, owner }).rpc(),
        "NoStrategy",
      );
    });

    it("rejects a non-owner strategy update", async () => {
      await expectError(
        program.methods
          .updateStrategy(sha256("evil"), 99)
          .accountsPartial({ agent, owner: attacker.publicKey })
          .signers([attacker])
          .rpc(),
        "Unauthorized",
      );
    });

    it("rejects evaluation below thresholds (too few trades)", async () => {
      await expectError(
        program.methods.submitEvaluation(9, 500, 900, 150).accountsPartial({ agent, owner }).rpc(),
        "EvaluationNotMet",
      );
    });

    it("rejects evaluation below thresholds (drawdown > 20%)", async () => {
      await expectError(
        program.methods.submitEvaluation(20, 500, 2001, 150).accountsPartial({ agent, owner }).rpc(),
        "EvaluationNotMet",
      );
    });

    it("rejects evaluation below thresholds (profit factor < 1.10)", async () => {
      await expectError(
        program.methods.submitEvaluation(20, 500, 900, 109).accountsPartial({ agent, owner }).rpc(),
        "EvaluationNotMet",
      );
    });

    it("marks the agent Eligible when thresholds pass", async () => {
      await program.methods.submitEvaluation(12, 750, 1200, 135).accountsPartial({ agent, owner }).rpc();
      const acc = await program.account.agent.fetch(agent);
      expect(acc.status).to.deep.equal({ eligible: {} });
      expect(acc.evalTrades).to.equal(12);
      expect(acc.evalReturnBps).to.equal(750);
      expect(acc.evalMaxDrawdownBps).to.equal(1200);
      expect(acc.evalProfitFactorX100).to.equal(135);
    });

    it("a new strategy version resets Eligible to Training", async () => {
      await program.methods
        .updateStrategy(sha256('{"version":2}'), 2)
        .accountsPartial({ agent, owner })
        .rpc();
      const acc = await program.account.agent.fetch(agent);
      expect(acc.status).to.deep.equal({ training: {} });
      expect(acc.strategyVersion).to.equal(2);
    });
  });

  describe("set_status", () => {
    it("pauses a Training agent", async () => {
      await program.methods.setStatus({ paused: {} }).accountsPartial({ agent, owner }).rpc();
      const acc = await program.account.agent.fetch(agent);
      expect(acc.status).to.deep.equal({ paused: {} });
    });

    it("rejects Paused -> Paused", async () => {
      await expectError(
        program.methods.setStatus({ paused: {} }).accountsPartial({ agent, owner }).rpc(),
        "InvalidStatusTransition",
      );
    });

    it("rejects evaluation while Paused", async () => {
      await expectError(
        program.methods.submitEvaluation(12, 750, 1200, 135).accountsPartial({ agent, owner }).rpc(),
        "InvalidStatusTransition",
      );
    });

    it("resumes Paused -> Training", async () => {
      await program.methods.setStatus({ training: {} }).accountsPartial({ agent, owner }).rpc();
      const acc = await program.account.agent.fetch(agent);
      expect(acc.status).to.deep.equal({ training: {} });
    });

    it("rejects setting Eligible directly", async () => {
      await expectError(
        program.methods.setStatus({ eligible: {} }).accountsPartial({ agent, owner }).rpc(),
        "InvalidStatusTransition",
      );
    });

    it("rejects setting Stopped via set_status", async () => {
      await expectError(
        program.methods.setStatus({ stopped: {} }).accountsPartial({ agent, owner }).rpc(),
        "InvalidStatusTransition",
      );
    });

    it("rejects a non-owner", async () => {
      await expectError(
        program.methods
          .setStatus({ paused: {} })
          .accountsPartial({ agent, owner: attacker.publicKey })
          .signers([attacker])
          .rpc(),
        "Unauthorized",
      );
    });
  });

  describe("emergency_stop", () => {
    it("rejects a non-owner", async () => {
      await expectError(
        program.methods
          .emergencyStop()
          .accountsPartial({ agent, owner: attacker.publicKey })
          .signers([attacker])
          .rpc(),
        "Unauthorized",
      );
    });

    it("stops the agent", async () => {
      await program.methods.emergencyStop().accountsPartial({ agent, owner }).rpc();
      const acc = await program.account.agent.fetch(agent);
      expect(acc.status).to.deep.equal({ stopped: {} });
    });

    it("rejects update_limits after stop", async () => {
      await expectError(
        program.methods.updateLimits(500, 500, 1, [WSOL]).accountsPartial({ agent, owner }).rpc(),
        "AgentStopped",
      );
    });

    it("rejects set_status after stop", async () => {
      await expectError(
        program.methods.setStatus({ training: {} }).accountsPartial({ agent, owner }).rpc(),
        "AgentStopped",
      );
    });

    it("rejects submit_evaluation after stop", async () => {
      await expectError(
        program.methods.submitEvaluation(12, 750, 1200, 135).accountsPartial({ agent, owner }).rpc(),
        "AgentStopped",
      );
    });

    it("update_strategy moves a Stopped agent back to Training (documented escape hatch)", async () => {
      await program.methods
        .updateStrategy(sha256('{"version":3}'), 3)
        .accountsPartial({ agent, owner })
        .rpc();
      const acc = await program.account.agent.fetch(agent);
      expect(acc.status).to.deep.equal({ training: {} });
      expect(acc.strategyVersion).to.equal(3);
    });
  });
});
