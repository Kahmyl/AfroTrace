import { expect } from "chai";
import hre from "hardhat";

describe("AfroTraceArtwork", () => {
  const metadataHash = "0x1111111111111111111111111111111111111111111111111111111111111111";

  async function expectRejected(promise: Promise<unknown>, message: string) {
    try {
      await promise;
      expect.fail("Expected transaction to reject");
    } catch (error) {
      expect(String(error)).to.include(message);
    }
  }

  it("allows the platform minter to mint an artwork with provenance and royalty data", async () => {
    const [admin, artist, buyer] = await hre.viem.getWalletClients();
    const publicClient = await hre.viem.getPublicClient();
    const contract = await hre.viem.deployContract("AfroTraceArtwork", [admin.account.address]);

    const hash = await contract.write.mintArtwork([buyer.account.address, artist.account.address, "ipfs://metadata", metadataHash, 500], {
      account: admin.account,
    });
    const receipt = await publicClient.waitForTransactionReceipt({ hash });

    const provenance = (await contract.read.getProvenance([0n])) as readonly [string, `0x${string}`, bigint, bigint];
    expect(provenance[0].toLowerCase()).to.equal(artist.account.address.toLowerCase());
    expect(provenance[1]).to.equal(metadataHash);
    expect(provenance[2]).to.equal(500n);
    expect(provenance[3] > 0n).to.equal(true);
    expect(await contract.read.tokenURI([0n])).to.equal("ipfs://metadata");
    expect((await contract.read.ownerOf([0n])).toLowerCase()).to.equal(buyer.account.address.toLowerCase());

    const royalty = (await contract.read.royaltyInfo([0n, 10_000n])) as readonly [string, bigint];
    expect(royalty[0].toLowerCase()).to.equal(artist.account.address.toLowerCase());
    expect(royalty[1]).to.equal(500n);
    expect(receipt.logs.length).to.be.greaterThan(0);
  });

  it("rejects non-minter minting", async () => {
    const [admin, artist, buyer] = await hre.viem.getWalletClients();
    const contract = await hre.viem.deployContract("AfroTraceArtwork", [admin.account.address]);

    await expectRejected(
      contract.write.mintArtwork([buyer.account.address, artist.account.address, "ipfs://metadata", metadataHash, 500], {
        account: artist.account,
      }),
      "AccessControl",
    );
  });

  it("validates required mint inputs", async () => {
    const [admin, artist, buyer] = await hre.viem.getWalletClients();
    const contract = await hre.viem.deployContract("AfroTraceArtwork", [admin.account.address]);

    await expectRejected(contract.write.mintArtwork(["0x0000000000000000000000000000000000000000", artist.account.address, "ipfs://metadata", metadataHash, 500], { account: admin.account }), "invalid owner");
    await expectRejected(contract.write.mintArtwork([buyer.account.address, "0x0000000000000000000000000000000000000000", "ipfs://metadata", metadataHash, 500], { account: admin.account }), "invalid creator");
    await expectRejected(contract.write.mintArtwork([buyer.account.address, artist.account.address, "", metadataHash, 500], { account: admin.account }), "missing metadata URI");
    await expectRejected(contract.write.mintArtwork([buyer.account.address, artist.account.address, "ipfs://metadata", "0x0000000000000000000000000000000000000000000000000000000000000000", 500], { account: admin.account }), "missing metadata hash");
    await expectRejected(contract.write.mintArtwork([buyer.account.address, artist.account.address, "ipfs://metadata", metadataHash, 1_001], { account: admin.account }), "royalty too high");
  });

  it("allows minters to register creators before minting", async () => {
    const [admin, artist] = await hre.viem.getWalletClients();
    const contract = await hre.viem.deployContract("AfroTraceArtwork", [admin.account.address]);

    await contract.write.registerCreator([artist.account.address], { account: admin.account });

    expect(await contract.read.registeredCreators([artist.account.address])).to.equal(true);
  });
});
