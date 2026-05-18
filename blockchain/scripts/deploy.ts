import hre from "hardhat";

async function main() {
  const [deployer] = await hre.viem.getWalletClients();
  const contract = await hre.viem.deployContract("AfroTraceArtwork", [deployer.account.address]);

  console.log(`AfroTraceArtwork deployed to ${contract.address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
