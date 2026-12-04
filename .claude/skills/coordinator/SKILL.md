---
name: coordinator
description: Ask other AIs (GPT, Gemini, and optionally Grok, DeepSeek, Mistral) for second opinions and coordinate the views. Use when Jasser says "ask GPT", "ask Gemini", "ask the council", "get a second opinion", "what do the other AIs think", or asks for a council or coordinator review of a plan, design, balance change, art direction or code. Claude writes the question, the council answers, Claude compares all views and gives one recommendation.
---

# Coordinator: ask the council, then decide

Claude is the coordinator and also has a voice on the council. The other AIs are council members, not bosses. Jasser makes the final call.

## How to ask

```bash
python3 .claude/skills/coordinator/ask.py "Your question"
```

By default this asks **GPT and Gemini** at the same time. Longer questions can come on stdin (give no question text on the command line), and files can be attached (up to 60 KB each):

```bash
python3 .claude/skills/coordinator/ask.py --file src/phys.js <<'EOF'
Question here.
EOF
```

Options:
- `--ai gpt|gemini|grok|deepseek|mistral`: who to ask. Repeat it to ask several.
- `--all`: asks everyone who is set up and skips the rest.
- `--model NAME`: only with a single `--ai`. Defaults can also be set with `OPENAI_MODEL`, `GEMINI_MODEL`, `XAI_MODEL`, `DEEPSEEK_MODEL` or `MISTRAL_MODEL`.
- `--role TEXT`: replaces the default reviewer role.
- `--list-models`: shows the models each key can use.

## Steps

1. **Write a self-contained brief.** The other AIs cannot see the repository or this chat. Include:
   - the goal
   - the constraints: YouTube Playables size limits, original IP, LtF-style launch-and-upgrade, pig in mud, vertical climb to the Moon, Unity 6 WebGL
   - the options being considered
   - the exact question
   Attach only the files that matter.
2. **Form Claude's own view first,** so the others confirm or challenge it rather than replace it.
3. **Keep private things out.** Never send:
   - Jasser's email or other personal details
   - keys or tokens, or `.env` or settings files
   - decompiled code or SWFs
   - anything from `docs/PERMISSIONS.md` beyond "we have the original developer's permission"
4. **Run the script.** If a member fails, say so plainly. Never invent an answer for a member who did not reply.
5. **Report back** in this shape:
   - **Council:** one short summary per member (Claude, GPT, Gemini, ...), quoting key lines.
   - **Agree / differ:** where they agree, and the disagreements with each side's reason.
   - **Recommendation:** one clear pick, and what would change it.
6. Make no code change from council advice until Jasser approves it, unless he already asked for the change itself.

## Setup (one time per AI, done by Jasser)

Each AI needs two things in the cloud environment's settings (environment menu → Edit):
- its **host** under allowed domains
- its **key**, either:
  - as a **network secret** (preferred): that host, header `Authorization`, value `Bearer <key>`. The proxy adds it, and the key never appears in the session.
  - or as the **environment variable** below.

| AI | Host | Variable | Get a key |
|---|---|---|---|
| GPT | `api.openai.com` | `OPENAI_API_KEY` | platform.openai.com |
| Gemini | `generativelanguage.googleapis.com` | `GEMINI_API_KEY` | aistudio.google.com |
| Grok | `api.x.ai` | `XAI_API_KEY` | console.x.ai |
| DeepSeek | `api.deepseek.com` | `DEEPSEEK_API_KEY` | platform.deepseek.com |
| Mistral | `api.mistral.ai` | `MISTRAL_API_KEY` | console.mistral.ai |

Never paste a key into chat, code or a commit. A new session picks up new keys.
