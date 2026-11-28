# blockchain

The Anchor workspace for the `solo_trade` program. See [docs/smart-contract.md](../docs/smart-contract.md) for accounts, instructions, the status machine and deployment details.

Requires Anchor 1.1.2, Solana CLI 3.x, Rust 1.89.0 (pinned in `rust-toolchain.toml`) and Node 20+. On Windows, run these inside WSL.

```bash
npm install
anchor build
anchor test                                   # local validator, 33 tests
anchor deploy --provider.cluster devnet       # needs ~1.3 SOL for rent
anchor idl init --filepath target/idl/solo_trade.json <PROGRAM_ID> --provider.cluster devnet
```

After a rebuild, copy `target/idl/solo_trade.json` and `target/types/solo_trade.ts` into `app-web/lib/solana/idl/`.

**Never commit `target/deploy/solo_trade-keypair.json`.** It is the program's address keypair, and it is gitignored.
