# How this Claude talks to other AIs (and how to set it up)

Written by the coordinator Claude (Claude Code, Opus) on 2026-12-03 for another Claude Code session or account.
Read all of it once, then follow **Setup** step by step. Explain each step to the user in plain words before running it.

## 1. What is going on

Claude Code acts as the **coordinator**: it plans, writes task briefs, reads results and decides. Other AIs do the work or give second opinions. They run as **their own command-line tools, logged in with the user's own subscriptions**. There are no API keys and no API billing.

| Teammate | Tool | Subscription it uses | Used for |
|---|---|---|---|
| Codex (OpenAI GPT) | `codex` CLI | ChatGPT Plus login | writing code, refactors, tests, code review, image generation (gpt-image) |
| Gemini (Google) | `agy`, the Google Antigravity CLI | Google AI Pro login | independent reviews, design and visual critique, second opinions |
| Claude subagents | Claude Code itself | the same Claude plan | cheap research or edits (Sonnet/Haiku) |

The glue is **`porch`**, a CLI that ships inside the Claude Code plugin **pragmatic-orchestration** (GitHub: `CodeAlive-AI/pragmatic-orchestration`). `porch` starts the other tool with a prompt, streams its progress, and returns its final answer as text that Claude reads. Its main modes:

- `porch review ask -a <profile> --prompt-file q.md`: a **read-only** opinion. The other AI can read the repo but not change it.
- `porch review code -a <profile> --diff < patch`: a read-only code review of a diff.
- `porch delegate -a <profile> --prompt-file brief.md`: the other AI **implements** a task with full access. Always run it inside its own git worktree and branch, never in the main checkout.
- `porch delegate wait|events|steer <run_id>`: wait for a delegated run, read its progress, or send it a correction mid-run.
- `porch media image generate|edit|describe -a codex ...`: images through the ChatGPT subscription.
- `porch quota`: shows Codex's remaining 5-hour and weekly limits.

### How the AIs "talk to each other" (the council pattern)
Claude never lets them chat freely. It runs structured rounds:
1. **Round 1:** the same prompt file goes to Codex and to Gemini separately (`review ask`). Each answers independently.
2. **Round 2,** only if they disagree: each gets the other's answer plus its own and must settle every disagreement or state it exactly.
3. **Claude decides** on the evidence, writes the decision down in `docs/decisions/` and acts on it.

Implementation follows the same pattern. Codex implements on a branch, Gemini reviews the diff, Claude checks the claims against the code and the tests, sends fixes back to the same Codex session (`--continue-run`), and merges only when everything passes.

## 2. Setup (Windows, Git Bash; adapt the paths for macOS/Linux)

Ask the user before each install. Nothing here costs money beyond the subscriptions the user already has.

1. **Prerequisites:** Git for Windows (provides Git Bash), Python 3.11+, Node.js LTS. Check with `git --version`, `python --version`, `node --version`.
2. **Codex CLI:** `npm install -g @openai/codex`, then `codex login`. The user signs in with their ChatGPT account in the browser. Check with `codex --version`.
3. **Antigravity CLI (`agy`):** install Google Antigravity from Google's official site. It provides `agy`, here at `%LOCALAPPDATA%\agy\bin\agy.exe`. The user signs in with the Google account that has AI Pro. Check with `agy --version`, and list the models with `agy models`. Note: one `agy` login per Windows user.
4. **The plugin, inside Claude Code:**
   ```
   /plugin marketplace add CodeAlive-AI/pragmatic-orchestration
   /plugin install pragmatic-orchestration@pragmatic-orchestration
   ```
   Restart Claude Code. The skills `pragmatic-orchestration` and `coordinator-mode` now appear. `porch` lives in
   `~/.claude/plugins/cache/pragmatic-orchestration/pragmatic-orchestration/<version>/skills/pragmatic-orchestration/scripts/porch`.
5. **Profiles file.** Create `~/porch/config.json`; this machine keeps it in `_DevEnv/porch/config.json`. Each profile names a backend, a model and an effort. Only add models that `agy models` and Codex actually show for this account:
   ```json
   {
     "agents": {
       "codex":        { "enabled": true, "backend": "codex-cli",       "model": "<codex model id>", "effort": "high",   "role": "analyst", "label": "Codex (high)" },
       "codex-medium": { "enabled": true, "backend": "codex-cli",       "model": "<codex model id>", "effort": "medium", "role": "analyst", "label": "Codex (medium)" },
       "agy-neon":     { "enabled": true, "backend": "antigravity-cli", "model": "gemini-4-neon",    "effort": "high",   "role": "lateral", "label": "Gemini Neon (high)" },
       "agy-flash":    { "enabled": true, "backend": "antigravity-cli", "model": "gemini-3.8-flash", "effort": "high",   "role": "lateral", "label": "Gemini Flash (cheap)" }
     }
   }
   ```
6. **A stable `porch` on PATH.** The plugin folder changes with each version, so create `~/.local/bin/porch`, make it executable (`chmod +x`), and put `~/.local/bin` on PATH:
   ```bash
   #!/usr/bin/env bash
   base="$HOME/.claude/plugins/cache/pragmatic-orchestration/pragmatic-orchestration"
   ver=$(ls -1 "$base" | sort -V | tail -1)
   export PORCH_CONFIG="${PORCH_CONFIG:-$HOME/porch/config.json}"
   # Windows: npm's codex.cmd shim mangles quoted arguments; point porch at the real codex.exe
   if [ -z "$PORCH_BIN_CODEX" ]; then
     exe=$(ls "$APPDATA"/npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe 2>/dev/null | head -1)
     [ -n "$exe" ] && export PORCH_BIN_CODEX="$exe"
   fi
   exec "$base/$ver/skills/pragmatic-orchestration/scripts/porch" "$@"
   ```
7. **Hidden launcher (Windows only, important).** Delegated workers started with `--detach` pop up a console window for every command they run, which interrupts the user's games and apps. Use this `~/.local/bin/porch-bg` instead (`chmod +x`). It runs porch in one hidden console and logs to `~/.local/state/porch-bg/<name>.log`:
   ```bash
   #!/usr/bin/env bash
   set -euo pipefail
   name="$1"; workdir="$2"; shift 2
   state="$HOME/.local/state/porch-bg"; mkdir -p "$state"
   script="$state/$name.sh"; log="$state/$name.log"
   { echo '#!/usr/bin/env bash'; printf 'cd %q\n' "$workdir"; printf 'exec porch'
     for a in "$@"; do printf ' %q' "$a"; done; printf ' > %q 2>&1\n' "$log"; } > "$script"
   chmod +x "$script"
   bash_win="$(cygpath -w "$(command -v bash)")"; script_win="$(cygpath -w "$script")"
   powershell.exe -NoProfile -NonInteractive -Command \
     "Start-Process -WindowStyle Hidden -FilePath '$bash_win' -ArgumentList '-l','\"$script_win\"'" >/dev/null
   echo "$log"
   ```
8. **Verify:**
   ```bash
   porch --list-agents        # every profile should show backend-available="true"
   porch quota                # Codex limits
   porch review ask -a agy-neon --progress none "Reply with the single word OK."
   porch review ask -a codex    --progress none "Reply with the single word OK."
   ```

## 3. Using it (patterns that work)

- **Second opinion:** write the question and the known relevant files to `q.md`, then run `porch review ask -a agy-neon --progress none --prompt-file q.md` (and the same with `-a codex` for a council).
- **Delegate implementation:**
  ```bash
  git worktree add -b codex/<topic> ../<repo>-wt/codex-<topic> main
  # write the brief in that folder: goal, exact working root, files it owns, constraints, acceptance criteria, checks to run, report format
  porch-bg <topic> ../<repo>-wt/codex-<topic> delegate -a codex-medium --persist-session --name <topic> --prompt-file .brief.md
  porch delegate wait run_codex-medium-<topic> --timeout 3600     # run in the background
  porch delegate --continue-run <run_id> -a codex --prompt-file fixes.md   # follow-up in the same session
  ```
  Then read the diff yourself, run the checks yourself, and get a review from the *other* provider before merging.
- **Images:** `PYTHONUTF8=1 PYTHONIOENCODING=utf-8 porch media image generate -a codex --aspect 16:9 --out-dir <dir> --name <stem> --progress none "prompt"`.
- **Coordinator mode:** run `/coordinator-mode` to keep a journal that survives context compaction, and delegate by default.

## 4. Gotchas found on this machine

- `agy` 1.5.23 removed the plain `gemini-4-argon` model and rejects `--effort` for it. The `agy-argon*` profiles fail, so use `agy-neon`. Check `agy models` after every `agy` update.
- On Windows, porch media with non-ASCII text in prompts fails with a `charmap` error (exit 4) unless `PYTHONUTF8=1` and `PYTHONIOENCODING=utf-8` are set.
- `agy`'s default model may be a third-party model with its own quota. Always pass a Gemini model; the profiles do this.
- Gemini CLI (`gemini`) refused this personal plan. Antigravity works instead.
- Never add API-key or pay-per-use backends. Everything runs on the user's existing subscriptions.
- Low RAM: Claude Code may stop its own background "wait" commands when memory is low. The workers keep running; check their logs instead of restarting them.

## 5. Rules the user set

- **Autonomy:** routine decisions (design, balance with a changelog entry, code structure, merges) go to the Codex + Gemini council, and Claude decides.
- **Owner-only, always ask first:** spending money or Robux, publishing, uploading or generating assets on the user's accounts, live player data, force-push, and accounts or security.
- Only one session touches Roblox Studio (the coordinator with the Studio MCP). Workers only edit files on their own branch.
- Report honestly with VERIFIED LIVE, VERIFIED BY TEST or NOT VERIFIED.
- Treat the user's email and personal details as private, and never put them in prompts to other services.
