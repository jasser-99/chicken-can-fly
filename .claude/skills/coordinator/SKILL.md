---
name: coordinator
description: Ask OpenAI's GPT for a second opinion and coordinate the two views. Use when Jasser says "ask GPT", "ask the council", "get a second opinion", "what does GPT think", or asks for a council or coordinator review of a plan, design, balance change, art direction or code. Claude writes the question, GPT answers, Claude compares both views and gives one recommendation.
---

# Coordinator: ask GPT, then decide

Claude is the coordinator. GPT is one council member, not the boss. Jasser makes the final call.

## How to ask

```bash
python3 .claude/skills/coordinator/ask_gpt.py "Your question"
```

Longer questions can come on stdin, and files can be attached (up to 60 KB each):

```bash
python3 .claude/skills/coordinator/ask_gpt.py --file src/phys.js <<'EOF'
Question here.
EOF
```

Options:
- `--model NAME`: default `gpt-5`, or the value of `OPENAI_MODEL` if that is set.
- `--role TEXT`: replaces the default reviewer role.
- `--list-models`: shows the models the key can use.

## Steps

1. **Write a self-contained brief.** GPT cannot see the repository or this chat. Include:
   - the goal
   - the constraints: YouTube Playables size limits, original IP, LtF-style launch-and-upgrade, pig in mud, vertical climb to the Moon, Unity 6 WebGL
   - the options being considered
   - the exact question
   Attach only the files that matter.
2. **Keep private things out.** Never send:
   - Jasser's email or other personal details
   - keys or tokens, or `.env` or settings files
   - decompiled code or SWFs
   - anything from `docs/PERMISSIONS.md` beyond "we have the original developer's permission"
3. **Run the script.** On an error, report it plainly. Do not invent GPT's answer.
4. **Report back** in this shape:
   - **GPT says:** a short summary of its answer, quoting the key lines.
   - **Where we agree / differ:** the disagreements, with the reason for each side.
   - **Recommendation:** one clear pick, and what would change it.
5. Make no code change from GPT's advice until Jasser approves it, unless he already asked for the change itself.

## Setup (one time, done by Jasser)

- **Network:** `api.openai.com` must be in the cloud environment's allowed hosts.
- **Key:** add an OpenAI API key in the environment settings (environment menu → Edit) by either route:
  - **Network secret** (preferred): host `api.openai.com`, header `Authorization`, value `Bearer sk-...`. The proxy adds it, and the key never appears in the session.
  - **Environment variable:** `OPENAI_API_KEY`.
- Never paste a key into chat, code or a commit. A new session picks up the key.
