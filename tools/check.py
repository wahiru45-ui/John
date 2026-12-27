#!/usr/bin/env python3
"""가게 앱 건강 검사.

올리기 전에(그리고 올릴 때마다 깃허브가 자동으로) 돌려요:  python3 tools/check.py
하나라도 걸리면 '문제' 로 끝나요. 화면 동작은 전혀 건드리지 않고 읽기만 해요.

보는 것
 1. 모든 화면(.html)·프로그램(.js) 안의 글이 문법에 맞는지
 2. 화면이 부르는 파일(다른 화면, .js, 그림)이 정말 있는지
 3. 같이 쓰는 .js 를 부를 때 붙이는 번호(?v=)가 화면마다 같은지
 4. 파이어베이스 버전이 한 가지인지
 5. 열쇠 같은 비밀 값이 실수로 들어가지 않았는지
"""
import glob
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
problems = []


def bad(msg):
    problems.append(msg)
    print("  문제:", msg)


pages = sorted(glob.glob("*.html"))
scripts = sorted(glob.glob("*.js"))

# 1. 문법
print("1. 문법 검사")
count = 0
with tempfile.TemporaryDirectory() as tmp:
    def node_check(body, name, module):
        global count
        count += 1
        path = os.path.join(tmp, re.sub(r"[^A-Za-z0-9_.]", "_", name) + (".mjs" if module else ".cjs"))
        with open(path, "w", encoding="utf8") as f:
            f.write(body)
        r = subprocess.run(["node", "--check", path], capture_output=True, text=True)
        if r.returncode:
            first = next((ln for ln in r.stderr.splitlines() if "Error" in ln), r.stderr.strip()[:200])
            bad(f"{name}: {first}")

    for f in pages:
        s = open(f, encoding="utf8").read()
        for i, (attrs, body) in enumerate(re.findall(r"<script([^>]*)>(.*?)</script>", s, flags=re.S)):
            if "src=" in attrs or not body.strip():
                continue
            if re.search(r'type="(application/(ld\+)?json|text/template|text/x-)', attrs):
                continue
            node_check(body, f"{f} 안의 {i + 1}번째 프로그램", "module" in attrs)
    for f in scripts:
        s = open(f, encoding="utf8").read()
        node_check(s, f, bool(re.search(r"^\s*(export|import)\s", s, flags=re.M)))
print(f"   {count}개 확인")

# 2. 부르는 파일이 있는지
print("2. 끊어진 연결 검사")
REF = re.compile(r'''(?:src|href)\s*=\s*["']([^"'#?]+)(?:[?#][^"']*)?["']|(?:import\(|from\s+)["']([^"'#?]+)(?:\?[^"']*)?["']''')
links = 0
for f in pages + scripts + sorted(glob.glob("*.webmanifest")):
    s = open(f, encoding="utf8", errors="ignore").read()
    for a, b in REF.findall(s):
        t = a or b
        if re.match(r"^(https?:|//|data:|mailto:|tel:|sms:|intent:|javascript:|blob:|\$\{|/)", t) or "${" in t or "{{" in t:
            continue
        if not re.search(r"\.(html|js|png|jpg|jpeg|svg|json|webmanifest|b64|css|mp3|apk|xml)$", t):
            continue
        links += 1
        p = os.path.normpath(t[2:] if t.startswith("./") else t)
        if not os.path.exists(p):
            bad(f"{f} 가 부르는 '{t}' 파일이 없어요")
print(f"   {links}개 확인")

# 3. 같이 쓰는 .js 번호
print("3. 같이 쓰는 파일 번호 검사")
seen = {}
for f in pages:   # 화면에서 부르는 것만 봐요 (.js 안의 설명 글은 빼요)
    s = open(f, encoding="utf8").read()
    for name, v in re.findall(r"""["'](?:\./)?([A-Za-z0-9_-]+\.js)(?:\?v=(\d+))?["']""", s):
        if os.path.exists(name):
            seen.setdefault(name, {}).setdefault(v or "(번호 없음)", []).append(f)
for name, vs in sorted(seen.items()):
    if len(vs) > 1:
        bad(f"{name} 번호가 화면마다 달라요: " + ", ".join(f"{v} ← {'·'.join(sorted(set(fs)))}" for v, fs in sorted(vs.items())))
print(f"   {len(seen)}개 확인")

# 4. 파이어베이스 버전
print("4. 파이어베이스 버전 검사")
vers = {}
for f in pages + scripts:
    for v in re.findall(r"firebasejs/([0-9.]+)", open(f, encoding="utf8").read()):
        vers.setdefault(v, set()).add(f)
if len(vers) > 1:
    bad("파이어베이스 버전이 섞였어요: " + ", ".join(f"{v}({len(fs)}곳)" for v, fs in sorted(vers.items())))
print("   버전", ", ".join(sorted(vers)) or "없음")

# 5. 비밀 값
print("5. 비밀 값 검사")
SECRET = [
    (r"(live|test)_(sk|gsk)_[A-Za-z0-9]{10,}", "토스 비밀 열쇠"),
    (r"-----BEGIN [A-Z ]*PRIVATE KEY-----", "개인 열쇠"),
    (r'"private_key"\s*:', "서비스 계정 열쇠"),
    (r"gh[pousr]_[A-Za-z0-9]{30,}", "깃허브 열쇠"),
]
for f in pages + scripts + sorted(glob.glob("*.json")) + sorted(glob.glob(".github/workflows/*.yml")):
    s = open(f, encoding="utf8", errors="ignore").read()
    for pat, what in SECRET:
        if re.search(pat, s):
            bad(f"{f} 에 {what} 같은 값이 들어 있어요. 올리면 안 돼요")
print("   끝")

print()
if problems:
    print(f"문제 {len(problems)}개")
    sys.exit(1)
print("문제 없음")
