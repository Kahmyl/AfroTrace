import hre from "hardhat";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const deploymentFiles: Record<string, string> = {
  localhost: "blockchain/deployments/localhost.json",
  hardhat: "blockchain/deployments/localhost.json",
  sepolia: "blockchain/deployments/testnet.json",
};

async function main() {
  const [deployer] = await hre.viem.getWalletClients();
  const contract = await hre.viem.deployContract("AfroTraceArtwork", [deployer.account.address]);
  const publicClient = await hre.viem.getPublicClient();
  const chainId = Number(await publicClient.getChainId());
  const deploymentFile = deploymentFiles[hre.network.name];

  console.log(`AfroTraceArtwork deployed to ${contract.address}`);

  if (deploymentFile) {
    const outputPath = resolve(process.cwd(), "..", deploymentFile);
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(
      outputPath,
      `${JSON.stringify(
        {
          contractName: "AfroTraceArtwork",
          address: contract.address,
          chainId,
          network: hre.network.name,
          deployedBy: deployer.account.address,
          deployedAt: new Date().toISOString(),
        },
        null,
        2,
      )}\n`,
    );
    console.log(`Deployment written to ${deploymentFile}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
