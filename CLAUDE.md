# Caseload Desk

Desktop app (Electron) for NDIS support coordinators. The user-facing guide is `README.md`, written in Chinese.

## If you were asked to install this project

On a Mac, follow the section **"给 AI 的安装指引（macOS）"** in `README.md` (it is written in English). In short:

```bash
bash scripts/install-mac.sh --check   # prints READY, or MISSING: what to install first
bash scripts/install-mac.sh           # builds for this Mac, installs to ~/Applications, opens it
```

No `sudo`, never disable Gatekeeper, and let the user do any sign-in or password prompt themselves.
On Windows, the installer is on the repository's Releases page.

## If you were asked to work on the code

- See section 13 of `README.md` for the layout and commands.
- Run the self-test before committing: set `CASELOAD_TEST_DIR` to an empty folder, then `npm run selftest`.
