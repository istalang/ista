# Security policy

## Report a vulnerability

Please don't open a public issue. [Report it privately on GitHub](https://github.com/istalang/ista/security/advisories/new), or write to <info@istalang.com>.

Say which version you use, what an attacker can do, and how to reproduce it, with a small program if you can.

We will work on a fix with you in private, and publish an advisory once it is released. We credit you unless you prefer otherwise.

## What counts

For example:

- a program reaching something its host didn't supply
- a program getting past the limits its host set on its work or its size
- adding, vendoring or checking a package running code or writing files it shouldn't
- text from a program or a saved instance running as JavaScript in the host

A wrong result or a crash without such an effect is a bug: open an issue.

## Supported versions

Fixes go into the latest release on npm.
