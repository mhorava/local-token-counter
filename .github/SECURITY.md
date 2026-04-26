# Security Policy

## Reporting A Vulnerability

Please report suspected vulnerabilities through GitHub private vulnerability reporting / Security Advisories for this repository.

Do not disclose suspected vulnerabilities publicly until they have been reviewed.

For non-security bugs and support requests, use GitHub Issues.

## Privacy Expectations

Local Token Counter is designed to count tokens locally in the extension host.

The extension must not:

- Transmit file contents, selections, filenames, workspace paths, telemetry, or usage data.
- Add analytics, crash reporting, remote logging, or API-backed token counting without an explicit privacy review.
- Log file contents to the developer console, output channels, or files.
- Fetch tokenizer data at runtime.

## Dependency Review

Dependency additions or upgrades are treated as security-relevant changes. They should be exact-pinned, audited, and reviewed for package metadata, license, maintainers, dependency tree, package contents, and runtime behavior before release.

Current runtime dependency:

- `tiktoken@1.0.22`

Current development dependencies:

- `@types/node@22.15.3`
- `@types/vscode@1.80.0`
- `@vscode/vsce@2.25.0`
- `typescript@5.8.3`

Before publishing, run `npm run release:check`, `npm audit`, and `npm ls --all`, then review package contents with the pinned local `vsce` tool.
