#!/usr/bin/env python3
"""한 달 넘은 홍보 영상 빼기.

shorts/ 폴더에서 파일 이름에 적힌 날짜(예: 2026-11-28_오늘의메뉴.mp4)가 31일 넘게 지난 영상(.mp4)만 지워요.
 - 이름에 날짜가 없는 영상은 건드리지 않아요.
 - blog-queue/ (블로그 대기 사진·영상)와 다른 폴더는 건드리지 않아요.
 - 지워도 저장소의 지난 기록에는 남아 있어서 필요하면 되살릴 수 있어요.

  python3 tools/clean_shorts.py          # 무엇을 지울지 보기만
  python3 tools/clean_shorts.py --go     # 실제로 지우기
"""
import datetime
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
KEEP_DAYS = 31
go = "--go" in sys.argv
today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date()   # 한국 날짜

gone, size = [], 0
for f in sorted(glob.glob("shorts/**/*.mp4", recursive=True)):
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})_", os.path.basename(f))
    if not m:
        continue
    try:
        day = datetime.date(int(m[1]), int(m[2]), int(m[3]))
    except ValueError:
        continue
    if (today - day).days > KEEP_DAYS:
        gone.append(f)
        size += os.path.getsize(f)
        if go:
            os.remove(f)

for f in gone:
    print(("지움  " if go else "지울 것  ") + f)
print(f"{'지운' if go else '지울'} 영상 {len(gone)}개 · {size / 1048576:.1f}메가 (오늘 {today}, {KEEP_DAYS}일 넘은 것만)")
