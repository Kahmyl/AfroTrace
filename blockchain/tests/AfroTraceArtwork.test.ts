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

  it("emits creator registration, mint, and metadata anchor logs", async () => {
    const [admin, artist, buyer] = await hre.viem.getWalletClients();
    const publicClient = await hre.viem.getPublicClient();
    const contract = await hre.viem.deployContract("AfroTraceArtwork", [admin.account.address]);

    const hash = await contract.write.mintArtwork([buyer.account.address, artist.account.address, "ipfs://metadata", metadataHash, 500], {
      account: admin.account,
    });
    const receipt = await publicClient.waitForTransactionReceipt({ hash });

    expect(receipt.logs.length).to.equal(5);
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

  it("rejects non-minter creator registration", async () => {
    const [admin, artist, buyer] = await hre.viem.getWalletClients();
    const contract = await hre.viem.deployContract("AfroTraceArtwork", [admin.account.address]);

    await expectRejected(contract.write.registerCreator([artist.account.address], { account: buyer.account }), "AccessControl");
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

  it("allows zero and maximum supported royalty bps", async () => {
    const [admin, artist, buyer] = await hre.viem.getWalletClients();
    const contract = await hre.viem.deployContract("AfroTraceArtwork", [admin.account.address]);

    await contract.write.mintArtwork([buyer.account.address, artist.account.address, "ipfs://metadata-zero", metadataHash, 0], { account: admin.account });
    await contract.write.mintArtwork([buyer.account.address, artist.account.address, "ipfs://metadata-max", "0x2222222222222222222222222222222222222222222222222222222222222222", 1_000], { account: admin.account });

    const zeroRoyalty = (await contract.read.royaltyInfo([0n, 10_000n])) as readonly [string, bigint];
    const maxRoyalty = (await contract.read.royaltyInfo([1n, 10_000n])) as readonly [string, bigint];
    expect(zeroRoyalty[1]).to.equal(0n);
    expect(maxRoyalty[1]).to.equal(1_000n);
  });

  it("allows minters to register creators before minting", async () => {
    const [admin, artist] = await hre.viem.getWalletClients();
    const contract = await hre.viem.deployContract("AfroTraceArtwork", [admin.account.address]);

    await contract.write.registerCreator([artist.account.address], { account: admin.account });

    expect(await contract.read.registeredCreators([artist.account.address])).to.equal(true);
  });

  it("rejects invalid admin and creator registration inputs", async () => {
    const [admin] = await hre.viem.getWalletClients();

    await expectRejected(hre.viem.deployContract("AfroTraceArtwork", ["0x0000000000000000000000000000000000000000"]), "invalid admin");
    const contract = await hre.viem.deployContract("AfroTraceArtwork", [admin.account.address]);
    await expectRejected(contract.write.registerCreator(["0x0000000000000000000000000000000000000000"], { account: admin.account }), "invalid creator");
  });

  it("supports ERC165, ERC721, ERC2981, and AccessControl interfaces", async () => {
    const [admin] = await hre.viem.getWalletClients();
    const contract = await hre.viem.deployContract("AfroTraceArtwork", [admin.account.address]);

    expect(await contract.read.supportsInterface(["0x01ffc9a7"])).to.equal(true);
    expect(await contract.read.supportsInterface(["0x80ac58cd"])).to.equal(true);
    expect(await contract.read.supportsInterface(["0x2a55205a"])).to.equal(true);
    expect(await contract.read.supportsInterface(["0x7965db0b"])).to.equal(true);
    expect(await contract.read.supportsInterface(["0xffffffff"])).to.equal(false);
  });

  it("rejects provenance and token URI reads for missing tokens", async () => {
    const [admin] = await hre.viem.getWalletClients();
    const contract = await hre.viem.deployContract("AfroTraceArtwork", [admin.account.address]);

    await expectRejected(contract.read.getProvenance([99n]), "ERC721NonexistentToken");
    await expectRejected(contract.read.tokenURI([99n]), "ERC721NonexistentToken");
  });
});
