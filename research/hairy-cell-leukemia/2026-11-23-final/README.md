# HCL clinical-trial snapshot · 2026-11-23

- Query executed: 2026-11-23, keywords 毛细胞白血病 / hairy cell leukemia.
- Query date is not an upstream data cutoff. No unified source update cutoff was returned. Per-source freshness and coverage are preserved in search-response.json.
- `get_source_status` reported all four integrations ready; readiness does not count as trial-search coverage and did not prevent the failures below.
- Candidate-pool honesty: attempted 4 channels; sources actually searched with a terminal SUCCESS or NO_RESULTS: 0; records retrieved: 0. The other terminal states are DENIED/FAILED and do not count as searched. Empty JSONL/SQLite is not evidence that no HCL studies exist.
- Source terminals are in manifest.jsonl and source_statuses in trials.sqlite. Inspect each source JSON and source-status.json before reuse.
- Limitations: ChinaDrugTrials did not return a result table; ChiCTR online upstream MCP connection closed; CTV and ICTRP upstream tools returned errors. No trial was shown as eligible or matched.
