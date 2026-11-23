# Schema freeze contract

- `0001_initial.sql` is the canonical v1 schema and is immutable after publication.
- SHA-256: `fb8dc56e64fd8ae6ab9341728c14ce604b59f6d8ba1536390961847c1edf3949`.
- New tables and columns use a new numbered migration. MinerU tables are in `0002_mineru.sql` (SHA-256 `060f373ce882654c6d51107782787f2fbd75ce44df7825b69b67a00d4dd93855`).
- Verify with `shasum -a 256 schema/0001_initial.sql schema/0002_mineru.sql` and `node scripts/check-schema-words.mjs .`.
- Do not rewrite an applied migration to make a check pass; add a forward migration and update this contract.
