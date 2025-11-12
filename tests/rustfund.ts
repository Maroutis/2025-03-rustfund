import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Rustfund } from "../target/types/rustfund";
import { PublicKey } from '@solana/web3.js';
import { expect } from 'chai';
import * as assert from "assert";

describe("rustfund", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Rustfund as Program<Rustfund>;
  const creator = provider.wallet;
  const otherUser = anchor.web3.Keypair.generate();


  const fundName = "firstflight Fund";
  const description = "this program is for firstflight";
  const goal = new anchor.BN(1000000000); // 1 SOL
  const contribution = new anchor.BN(500000000); //0.5 SOL
  const deadline = new anchor.BN(Math.floor(Date.now() / 1000) + 10); //  10 sec from now (testing)

  let fundPDA: PublicKey;
  let fundBump: number;
  let contributionPDA: PublicKey;
  let contributionBump: number;

  before(async () => {
    // Generate PDA for fund
    [fundPDA, fundBump] = await PublicKey.findProgramAddress(
      [Buffer.from(fundName), creator.publicKey.toBuffer()],
      program.programId
    );
  });

  it("Creates a fund", async () => {
    await program.methods
      .fundCreate(fundName, description, goal)
      .accounts({
        fund: fundPDA,
        creator: creator.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const fund = await program.account.fund.fetch(fundPDA);
    console.log("fundName", fund.name);
    console.log("fundDescription", fund.description);
    console.log("fundGoal", fund.goal);
    console.log("fundCreator", fund.creator);
    console.log("fundAmountRaised", fund.amountRaised);
  });


  it("Sets a deadline", async () => {
    await program.methods
      .setDeadline(deadline)
      .accounts({
        fund: fundPDA,
        creator: creator.publicKey,
      })
      .rpc();

    const fund = await program.account.fund.fetch(fundPDA);
    console.log("fundDeadline", fund.deadline);

  });

  it("Contributes to fund", async () => {
    // Generate PDA for contribution
    [contributionPDA, contributionBump] = await PublicKey.findProgramAddress(
      [fundPDA.toBuffer(), provider.wallet.publicKey.toBuffer()],
      program.programId
    );

    await program.methods
      .contribute(contribution)
      .accounts({
        fund: fundPDA,
        contributor: provider.wallet.publicKey,
        contribution: contributionPDA,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const fund = await program.account.fund.fetch(fundPDA);
    const contributionAccount = await program.account.contribution.fetch(contributionPDA);
    console.log("fundBalanceAfter", await provider.connection.getBalance(fundPDA));
    console.log("ContributionBalanceAfter", await provider.connection.getBalance(contributionPDA));
  });

  // it("Contributes to fund but does not update contribution state and cannot refund", async () => {
  //   // Generate PDA for contribution
  //   [contributionPDA, contributionBump] = await PublicKey.findProgramAddress(
  //     [fundPDA.toBuffer(), provider.wallet.publicKey.toBuffer()],
  //     program.programId
  //   );

  //   const contributionAccount = await program.account.contribution.fetch(contributionPDA);
  //   const contributionAccAmountBefore = contributionAccount.amount;
  //   console.log("ContributionBalanceBefore", contributionAccount.amount.toNumber());
  //   const contributionBefore = await provider.connection.getBalance(contributionPDA);
  //   await program.methods
  //     .contribute(contribution)
  //     .accounts({
  //       fund: fundPDA,
  //       contributor: provider.wallet.publicKey,
  //       contribution: contributionPDA,
  //       systemProgram: anchor.web3.SystemProgram.programId,
  //     })
  //     .rpc();

  //   const fund = await program.account.fund.fetch(fundPDA);
  //   const contributionAccountAfter = await program.account.contribution.fetch(contributionPDA);
  //   console.log("fundBalanceAfter", await provider.connection.getBalance(fundPDA));
  //   console.log("ContributionBalanceAfter", contributionAccountAfter.amount.toNumber());
  //   assert.ok(contributionAccountAfter.amount.toNumber() - contributionAccAmountBefore.toNumber() == 0);

  //   // Cannot refund
  //   const userBalanceBeforeRefund = await provider.connection.getBalance(provider.wallet.publicKey);
  //   await new Promise(resolve => setTimeout(resolve, 15000));
  //   await program.methods
  //     .refund()
  //     .accounts({
  //       fund: fundPDA,
  //       contribution: contributionPDA,
  //       contributor: creator.publicKey,
  //       systemProgram: anchor.web3.SystemProgram.programId,
  //     })
  //     .rpc();
  //   const userBalanceAfterRefund = await provider.connection.getBalance(provider.wallet.publicKey);
  //   assert.ok(userBalanceAfterRefund - userBalanceBeforeRefund < contribution.toNumber());

  // });

  // it("Fund owner can sets deadline again to prevent refund", async () => {

  //   await program.methods
  //     .setDeadline(new anchor.BN(0))
  //     .accounts({
  //       fund: fundPDA,
  //       creator: creator.publicKey,
  //     })
  //     .rpc();

  //   [contributionPDA, contributionBump] = await PublicKey.findProgramAddress(
  //     [fundPDA.toBuffer(), provider.wallet.publicKey.toBuffer()],
  //     program.programId
  //   );
  //   await program.methods
  //     .contribute(contribution)
  //     .accounts({
  //       fund: fundPDA,
  //       contributor: provider.wallet.publicKey,
  //       contribution: contributionPDA,
  //       systemProgram: anchor.web3.SystemProgram.programId,
  //     })
  //     .rpc();

  //   await program.methods
  //     .setDeadline(deadline)
  //     .accounts({
  //       fund: fundPDA,
  //       creator: creator.publicKey,
  //     })
  //     .rpc();

  //   await new Promise(resolve => setTimeout(resolve, 15000)); // refund should work now

  //   await program.methods
  //     .setDeadline(new anchor.BN(Math.floor(Date.now() / 1000) + 1))//@note Date.now() is a millisecond timestamp but Solana's Clock::get().unix_timestamp is a second timestamp.
  //     .accounts({
  //       fund: fundPDA,
  //       creator: creator.publicKey,
  //     })
  //     .rpc();


  //   await assert.rejects(
  //     () =>
  //       program.methods
  //         .refund()
  //         .accounts({
  //           fund: fundPDA,
  //           contribution: contributionPDA,
  //           contributor: creator.publicKey,
  //           systemProgram: anchor.web3.SystemProgram.programId,
  //         })
  //         .rpc(),
  //     // match the AnchorError message
  //     /Deadline not reached/,
  //     "Expected refund() to throw DeadlineNotReached"
  //   );

  // });


  // it("Refunds contribution", async () => {
  //   console.log("fundBalanceBefore", await provider.connection.getBalance(fundPDA));
  //   await new Promise(resolve => setTimeout(resolve, 15000));

  //   await program.methods
  //     .refund()
  //     .accounts({
  //       fund: fundPDA,
  //       contribution: contributionPDA,
  //       contributor: creator.publicKey,
  //       systemProgram: anchor.web3.SystemProgram.programId,
  //     })
  //     .rpc();

  //   const contributorBalanceAfter = await provider.connection.getBalance(provider.wallet.publicKey);
  //   const contributionAccount = await program.account.contribution.fetch(contributionPDA);
  //   console.log("contributorBalanceAfter", contributorBalanceAfter);
  //   console.log("contributionAccount", contributionAccount);

  // });

  it("Withdraws funds", async () => {
    const creatorBalanceBefore = await provider.connection.getBalance(creator.publicKey);


    await program.methods
      .withdraw()
      .accounts({
        fund: fundPDA,
        creator: creator.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const creatorBalanceAfter = await provider.connection.getBalance(creator.publicKey);
    const fund = await program.account.fund.fetch(fundPDA);

    console.log("creatorBalanceAfter", creatorBalanceAfter);
    console.log("fundBalanceAfter", await provider.connection.getBalance(fundPDA));

  });

  it("Cannot withdraw after withdrawing for the first time", async () => {
    await program.methods
      .setDeadline(new anchor.BN(0))
      .accounts({
        fund: fundPDA,
        creator: creator.publicKey,
      })
      .rpc();
    [contributionPDA, contributionBump] = await PublicKey.findProgramAddress(
      [fundPDA.toBuffer(), provider.wallet.publicKey.toBuffer()],
      program.programId
    );
    await program.methods
      .contribute(contribution)
      .accounts({
        fund: fundPDA,
        contributor: provider.wallet.publicKey,
        contribution: contributionPDA,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();
    const creatorBalanceBefore = await provider.connection.getBalance(creator.publicKey);


    await assert.rejects(
      () =>
        program.methods
          .withdraw()
          .accounts({
            fund: fundPDA,
            creator: creator.publicKey,
            systemProgram: anchor.web3.SystemProgram.programId,
          })
          .rpc(),
      /InsufficientFunds/,
      "Expected withdraw() to throw InsufficientFunds"
    );

    [contributionPDA, contributionBump] = await PublicKey.findProgramAddress(
      [fundPDA.toBuffer(), provider.wallet.publicKey.toBuffer()],
      program.programId
    );

    const fundPDABalance = await provider.connection.getBalance(fundPDA);
    const fund = await program.account.fund.fetch(fundPDA);

    assert.ok(fund.amountRaised.toNumber() > fundPDABalance)

  });

    it("Check can withdraw after refund", async () => {
    await program.methods
      .setDeadline(new anchor.BN(0))
      .accounts({
        fund: fundPDA,
        creator: creator.publicKey,
      })
      .rpc();
    [contributionPDA, contributionBump] = await PublicKey.findProgramAddress(
      [fundPDA.toBuffer(), provider.wallet.publicKey.toBuffer()],
      program.programId
    );
    await program.methods
      .contribute(contribution)
      .accounts({
        fund: fundPDA,
        contributor: provider.wallet.publicKey,
        contribution: contributionPDA,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();
    const creatorBalanceBefore = await provider.connection.getBalance(creator.publicKey);


    await assert.rejects(
      () =>
        program.methods
          .withdraw()
          .accounts({
            fund: fundPDA,
            creator: creator.publicKey,
            systemProgram: anchor.web3.SystemProgram.programId,
          })
          .rpc(),
      /InsufficientFunds/,
      "Expected withdraw() to throw InsufficientFunds"
    );

    [contributionPDA, contributionBump] = await PublicKey.findProgramAddress(
      [fundPDA.toBuffer(), provider.wallet.publicKey.toBuffer()],
      program.programId
    );

    const fundPDABalance = await provider.connection.getBalance(fundPDA);
    const fund = await program.account.fund.fetch(fundPDA);

    assert.ok(fund.amountRaised.toNumber() > fundPDABalance)

  });


});