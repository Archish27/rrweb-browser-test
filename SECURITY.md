# Security policy

## Supported versions

Security fixes are released for the latest minor version only. Upgrade to the
latest release before you report an issue.

## Reporting a vulnerability

Please **don't open a public issue.** Report it privately through
[GitHub security advisories](https://github.com/Archish27/rrweb-browser-test/security/advisories/new).

Include the version, a minimal recording or input that triggers the problem,
and its impact. You should hear back within 7 days.

## Scope

This library turns recorded events into source code, so the main risk is
**code injection**: a recording containing values that break out of a string
literal or selector and run in the generated test. All recorded values are
escaped before they are written. Any way around that escaping is in scope.

Recordings often contain personal data. Never attach a real recording to a
public issue or PR.
