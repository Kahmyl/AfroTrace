# Blockchain Network Config

The blockchain SDK defines local and testnet chain config in `packages/blockchain-sdk`.

Local chain:

- chain ID: `31337`
- RPC URL environment variable: `BLOCKCHAIN_RPC_URL`
- deployment file: `blockchain/deployments/localhost.json`
- ABI file: `blockchain/abis/AfroTraceArtwork.json`

Testnet:

- chain ID: `11155111`
- RPC URL environment variable: `BLOCKCHAIN_RPC_URL`
- deployment file: `blockchain/deployments/testnet.json`
- ABI file: `blockchain/abis/AfroTraceArtwork.json`

Deployer wallet handling uses `BLOCKCHAIN_PRIVATE_KEY`. Contract address resolution uses deployment files first and `CONTRACT_ADDRESS` for environment overrides.

ABI generation should come from the compiled Hardhat artifact for `AfroTraceArtwork` and be copied into `blockchain/abis/AfroTraceArtwork.json` after contract changes.
