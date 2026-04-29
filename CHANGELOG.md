# Changelog

## 0.0.2 - 2026-04-29

- Update the Marketplace/Open VSX extension icon.

## 0.0.1 - 2026-04-26

Initial public-ready local package candidate.

- Count active editor or current selection tokens locally with pinned `tiktoken`.
- Show live counts in the status bar and expose Command Palette actions.
- Support fixed OpenAI-compatible encodings and model presets resolved through local `tiktoken` mappings.
- Skip oversized and binary-like content automatically to keep the editor responsive.
- Keep file contents local to the extension host; no telemetry, remote logging, or API token counting.
- Add package, source-policy, dependency-audit, and test gates for release checks.
