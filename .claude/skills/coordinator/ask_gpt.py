#!/usr/bin/env python3
"""Ask OpenAI's GPT a question (Chat Completions API). Standard library only.

Auth: OPENAI_API_KEY if set; otherwise no header is sent, and a network secret on the
cloud environment (host api.openai.com, header Authorization) supplies it through the proxy.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.request

API = "https://api.openai.com/v1"
MAX_FILE = 60_000
BLOCKED = (".env", "credentials", "secret", "settings.local.json", ".swf", "id_rsa")
ROLE = (
    "You are a senior game designer and engineer on a small council reviewing work on "
    "'When Pigs Fly', an original HTML5/Unity WebGL launch-and-upgrade game for YouTube Playables "
    "(a pig belly-slides through mud, launches, and climbs vertically toward the Moon). "
    "Give a direct, practical opinion. Say what you would do and why, flag real risks "
    "(fun, performance on phones, YouTube Playables limits, originality/IP), and keep it concise."
)


def request(path, body=None):
    headers = {"Content-Type": "application/json"}
    key = os.environ.get("OPENAI_API_KEY")
    if key:
        headers["Authorization"] = "Bearer " + key
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, headers=headers, method="POST" if data else "GET")
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")[:600]
        hint = {
            401: "No valid OpenAI key reached the API. Add one as a network secret or OPENAI_API_KEY (see SKILL.md).",
            403: "Blocked. If this came from the proxy, api.openai.com is not in the environment's allowed hosts.",
            404: "Unknown model or endpoint. Try --list-models.",
            429: "Rate limit or no credit on the OpenAI account.",
        }.get(e.code, "")
        sys.exit(f"OpenAI error {e.code}. {hint}\n{detail}")
    except urllib.error.URLError as e:
        sys.exit(f"Could not reach api.openai.com: {e.reason}. Is the host allowed in the environment's network settings?")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("question", nargs="*", help="question text (or pipe it on stdin)")
    p.add_argument("--file", action="append", default=[], help="attach a file (repeatable)")
    p.add_argument("--model", default=os.environ.get("OPENAI_MODEL", "gpt-5"))
    p.add_argument("--role", default=ROLE)
    p.add_argument("--list-models", action="store_true")
    a = p.parse_args()

    if a.list_models:
        ids = sorted(m["id"] for m in request("/models").get("data", []))
        print("\n".join(i for i in ids if i.startswith(("gpt", "o"))))
        return

    q = " ".join(a.question).strip()
    if not sys.stdin.isatty():
        q = (q + "\n\n" + sys.stdin.read()).strip()
    if not q:
        sys.exit("No question given.")

    for f in a.file:
        if any(b in f.lower() for b in BLOCKED):
            sys.exit(f"Refusing to send {f}: it looks private.")
        with open(f, encoding="utf-8", errors="replace") as fh:
            text = fh.read()
        if len(text) > MAX_FILE:
            text = text[:MAX_FILE] + "\n[... cut at 60 KB ...]"
        q += f"\n\n--- {f} ---\n{text}"

    r = request("/chat/completions", {
        "model": a.model,
        "messages": [{"role": "system", "content": a.role}, {"role": "user", "content": q}],
    })
    print(r["choices"][0]["message"]["content"].strip())
    u = r.get("usage") or {}
    print(f"\n[{r.get('model', a.model)} · {u.get('prompt_tokens', '?')} in / {u.get('completion_tokens', '?')} out tokens]", file=sys.stderr)


if __name__ == "__main__":
    main()
