#!/usr/bin/env python3
"""Ask other AIs (GPT, Gemini, Grok, DeepSeek, Mistral) for a council opinion. Standard library only.

Every provider is called through its OpenAI-style Chat Completions endpoint.
Auth per provider: its key variable (e.g. GEMINI_API_KEY) if set; otherwise no header is sent and a
network secret on the cloud environment (that provider's host, header Authorization, value "Bearer <key>")
supplies it through the proxy.
"""
import argparse
import concurrent.futures as cf
import json
import os
import sys
import urllib.error
import urllib.request

# name: (base url, key env var, default model, model env var)
PROVIDERS = {
    "gpt":      ("https://api.openai.com/v1", "OPENAI_API_KEY", "gpt-5", "OPENAI_MODEL"),
    "gemini":   ("https://generativelanguage.googleapis.com/v1beta/openai", "GEMINI_API_KEY", "gemini-2.5-pro", "GEMINI_MODEL"),
    "grok":     ("https://api.x.ai/v1", "XAI_API_KEY", "grok-4", "XAI_MODEL"),
    "deepseek": ("https://api.deepseek.com/v1", "DEEPSEEK_API_KEY", "deepseek-chat", "DEEPSEEK_MODEL"),
    "mistral":  ("https://api.mistral.ai/v1", "MISTRAL_API_KEY", "mistral-large-latest", "MISTRAL_MODEL"),
}
MAX_FILE = 60_000
BLOCKED = (".env", "credentials", "secret", "settings.local.json", ".swf", "id_rsa")
ROLE = (
    "You are a senior game designer and engineer on a small council reviewing work on "
    "'When Pigs Fly', an original HTML5/Unity WebGL launch-and-upgrade game for YouTube Playables "
    "(a pig belly-slides through mud, launches, and climbs vertically toward the Moon). "
    "Give a direct, practical opinion. Say what you would do and why, flag real risks "
    "(fun, performance on phones, YouTube Playables limits, originality/IP), and keep it concise."
)
HINTS = {
    401: "No valid key reached the API. Add one as a network secret or {var} (see SKILL.md).",
    403: "Blocked. If this came from the proxy, {host} is not in the environment's allowed hosts.",
    404: "Unknown model or endpoint. Try --list-models.",
    429: "Rate limit, or no credit on the account.",
}


class AskError(Exception):
    pass


def call(name, path, body=None):
    base, var, _, _ = PROVIDERS[name]
    host = base.split("/")[2]
    headers = {"Content-Type": "application/json"}
    if os.environ.get(var):
        headers["Authorization"] = "Bearer " + os.environ[var]
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(base + path, data=data, headers=headers, method="POST" if data else "GET")
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")[:400]
        code = 401 if e.code in (400, 403) and "uthoriz" in detail else e.code  # Gemini says 400 for a missing key
        raise AskError(f"error {code}. {HINTS.get(code, '').format(var=var, host=host)}\n{detail}")
    except urllib.error.URLError as e:
        raise AskError(f"could not reach {host}: {e.reason}. Is the host allowed in the environment's network settings?")


def ask(name, model, role, question):
    r = call(name, "/chat/completions", {
        "model": model,
        "messages": [{"role": "system", "content": role}, {"role": "user", "content": question}],
    })
    u = r.get("usage") or {}
    text = r["choices"][0]["message"]["content"].strip()
    return text, f"{r.get('model', model)} · {u.get('prompt_tokens', '?')} in / {u.get('completion_tokens', '?')} out tokens"


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("question", nargs="*", help="question text (or pipe it on stdin)")
    p.add_argument("--ai", action="append", choices=list(PROVIDERS),
                   help="who to ask (repeatable). Default: gpt and gemini")
    p.add_argument("--all", action="store_true", help="ask every provider; ones not set up are listed and skipped")
    p.add_argument("--file", action="append", default=[], help="attach a file (repeatable)")
    p.add_argument("--model", help="model name (only with a single --ai)")
    p.add_argument("--role", default=ROLE)
    p.add_argument("--list-models", action="store_true")
    a = p.parse_args()

    names = list(PROVIDERS) if a.all else (a.ai or ["gpt", "gemini"])
    if a.model and len(names) != 1:
        sys.exit("--model needs exactly one --ai.")

    if a.list_models:
        for n in names:
            try:
                ids = sorted(m["id"].split("/")[-1] for m in call(n, "/models").get("data", []))
                print(f"## {n}\n" + "\n".join(ids) + "\n")
            except AskError as e:
                print(f"## {n}\n({str(e).splitlines()[0]})\n")
        return

    q = " ".join(a.question).strip()
    if not q or a.question == ["-"]:  # question on stdin (heredoc or pipe)
        q = "" if sys.stdin.isatty() else sys.stdin.read().strip()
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

    def one(n):
        model = a.model or os.environ.get(PROVIDERS[n][3]) or PROVIDERS[n][2]
        try:
            return n, True, *ask(n, model, a.role, q)
        except AskError as e:
            return n, False, str(e), ""

    with cf.ThreadPoolExecutor(len(names)) as ex:
        results = list(ex.map(one, names))

    answered = 0
    for n, ok, text, meta in results:
        if ok:
            answered += 1
            print(f"===== {n.upper()} ({meta}) =====\n{text}\n")
        elif a.all and ("401" in text or "allowed hosts" in text or "could not reach" in text):
            print(f"----- {n}: not set up, skipped -----\n")
        else:
            print(f"----- {n}: FAILED, {text} -----\n")
    if not answered:
        sys.exit(1)


if __name__ == "__main__":
    main()
