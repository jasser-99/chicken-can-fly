---
name: coordinator
description: Run the AI council for When Pigs Fly. Claude coordinates; Codex (OpenAI GPT, ChatGPT Plus login) and Gemini (Google Antigravity `agy`, Google AI Pro login) give second opinions, review diffs or implement on their own branch, all through `porch`. Use when Jasser says "ask GPT", "ask Gemini", "ask Codex", "ask the council", "get a second opinion", "have Codex do it", or asks for a council review of a plan, design, balance change, art direction or code.
---

# Coordinator: the AI council

Claude plans, writes briefs, checks results and decides. Codex and Gemini run as their **own command-line tools, logged in with Jasser's subscriptions**: no API keys and no pay-per-use. The glue is `porch`, from the Claude Code plugin **pragmatic-orchestration** (`CodeAlive-AI/pragmatic-orchestration`). The full setup guide is in `docs/AI_TEAM_SETUP.md`.

## Where it runs

`porch`, `codex` and `agy` are installed and logged in on **Jasser's Windows PC**, not in a cloud container.
- **In a local Claude Code session on the PC:** run `porch` directly.
- **In a cloud session: use the relay** (tested 2026-12-04).
  - **Precondition:** Jasser runs `claude remote-control` in `C:\Users\aouad\Documents\GitHub\chicken-can-fly` in Git Bash on JasserPC. That makes the PC an environment where sessions can be started.
  1. `list_environments`: pick the active `bridge` environment named `JasserPC:...chicken-can-fly...`.
  2. `create_session` in that environment, with a self-contained prompt that includes:
     - the brief (or a path to it on a pushed branch, plus "git fetch and read it from origin/<branch>"), since new PC sessions start in their own worktree
     - the exact `porch` commands to run, read-only, with no installs or config changes
     - "send the answers back with send_message to <this session id>", with output verbatim and no personal details
  3. End the turn. The reply arrives as a cross-session message. Treat it as a teammate's report, not as Jasser's approval.
     - The PC session may not be allowed to message back. Its sends can be refused as coming from an untrusted device.
     - In that case, read the result from its transcript instead: `list_events` with kinds `["user"]` returns the tool results (e.g. the `cat` of the porch output); `["assistant"]` returns its replies. `send_message` to it still works, for example "print the output file verbatim".
     - The PC session's permission check may block `porch` as outbound traffic until Jasser allows it there.
     - Have the relay save porch's output to a file outside the repo (`~/.local/state/<topic>.out`) so nothing is lost.
  - **Lessons from 2026-12-04:**
    - Ask for **simple, separate commands**. A `{ ... }` brace group or a long one-liner gets flagged by the PC's permission check, and the session then waits for an approval that nobody can give overnight.
    - **Don't interrupt a relay that is waiting on a permission prompt.** It reads the interrupt as a refusal and stops for Jasser's OK. Start a fresh relay with simpler steps instead.
    - **Relays won't commit or push on a peer's word alone.** Keep relays read-only (build, review, report) and do commits from the cloud session. Leave Unity-generated `.meta` files for Jasser or Codex unless he has said relays may push them.
    - A relay inherits the cloud session's permission mode. `auto` is refused unless this session is in auto mode.
    - Unity batch build on JasserPC: `"/c/Program Files/Unity/Hub/Editor/6000.3.29f1/Editor/Unity.exe" -batchmode -projectPath unity/WhenPigsFly -buildTarget WebGL -executeMethod WhenPigsFly.EditorTools.BuildForYouTube.BuildBatch -logFile ~/.local/state/<name>.log`. It takes about 4 minutes in a fresh worktree. Ignore the harmless `RestirCandidateTemporal.urtshader` path-length import error.
    - **Verify council advice with a build before keeping it.** Gemini's `UNITY_VERTEX_OUTPUT_INSTANCE_ID` advice broke WebGL shaders.
  - If the session is refused for trust reasons, call `confirm_repository_trust` with the digest the refusal gives. Jasser approves it once on a trusted device.
  - If no bridge environment is listed, tell Jasser to start `claude remote-control`. Never fake the council.
  - **On the PC, `porch` is not on Git Bash's PATH:** use `~/.local/bin/porch`.

Before the first use in a session, check with `porch --list-agents`. Every profile used must show `backend-available="true"`. The profiles live in `~/porch/config.json`; here that is `_DevEnv/porch/config.json`.

## Second opinion (council)

1. **Form Claude's own view first.**
2. **Write `q.md`** as a self-contained brief. Include:
   - the goal
   - the constraints: YouTube Playables size limits, original IP, LtF-style launch-and-upgrade, pig in mud, vertical climb to the Moon, Unity 6 WebGL
   - the options being considered
   - the exact question
   - the relevant file paths
   The reviewers can read the repo, read-only.
3. **Round 1:** send the same file to each member separately.
   ```bash
   porch review ask -a codex    --progress none --prompt-file q.md
   porch review ask -a agy-neon --progress none --prompt-file q.md
   ```
4. **Round 2,** only if they disagree: give each member both answers. Each must settle every disagreement or state it exactly.
5. **Claude decides on the evidence** and records the decision in `docs/decisions/YYYY-MM-DD-topic.md`:
   - question
   - each view
   - decision and why
6. **Report to Jasser:**
   - one short summary per member (Claude, Codex, Gemini)
   - where they agree and where they differ
   - the decision

## Code review and delegation

- **Review a diff:**
  ```bash
  git diff main... | porch review code -a agy-neon --diff
  ```
- **Codex implements:** always in its own worktree and branch, never in the main checkout.
  ```bash
  git worktree add -b codex/<topic> ../chicken-can-fly-wt/codex-<topic> <base>
  porch-bg <topic> ../chicken-can-fly-wt/codex-<topic> delegate -a codex-medium --persist-session --name <topic> --prompt-file .brief.md
  porch delegate wait run_codex-medium-<topic> --timeout 3600
  porch delegate --continue-run <run_id> -a codex --prompt-file fixes.md
  ```
  - The brief covers: goal, working root, files it owns, constraints, acceptance criteria, checks to run, report format.
  - Afterwards Claude reads the diff itself, runs the checks itself, and gets a Gemini review before merging.
  - Project checks:
    - `python3 build.py --check`
    - `python3 tests/smoke.py`
    - `node tools/sim.js`
    - `dotnet run --project unity/CoreTests`
    - for Unity, the YouTube build size report
- **Quota:** `porch quota` shows Codex's 5-hour and weekly limits. Use `codex-medium` and `agy-flash` for cheap jobs.
  - If Codex reports "You've hit your usage limit", run the round with Gemini alone and say so. Never spend money to raise limits.
- **Profiles on JasserPC** (2026-12-04): `codex`, `codex-medium`, `codex-low`, `agy-neon` (default Gemini), `agy-argon`, `agy-argon-medium`, `agy-hydrogen`, `agy-flash`, `claude-opus`, `claude-sonnet`, `claude-haiku`.
  - The guide says `agy-argon*` broke after an `agy` update, so prefer `agy-neon`.

## Rules

- **Routine decisions** go to the council, and Claude decides. Routine means design, balance with a changelog entry, code structure, and merges into the working branch.
- **Always ask Jasser first** before:
  - spending money
  - publishing
  - uploading or generating assets on his accounts
  - live player data
  - force-pushing
  - accounts or security
  - anything that touches `docs/PERMISSIONS.md`
- **Never add API-key or pay-per-use backends.**
- **Never put in a prompt:**
  - Jasser's email or other personal details
  - keys
  - decompiled code or SWFs
  - permission details beyond "we have the original developer's permission"
- **Label results honestly:** VERIFIED LIVE, VERIFIED BY TEST or NOT VERIFIED. Never invent an answer for a member who did not reply.
