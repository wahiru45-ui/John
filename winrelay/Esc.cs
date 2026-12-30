// 주문지(영수증 프린터 명령) 다루기: 크롬 주방 주문지 공유(relay.html)와 똑같이 동작
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;

namespace Matbap
{
    static class Esc
    {
        public static readonly Encoding KR = Encoding.GetEncoding(949);
        public static byte[] Enc(string s) { return KR.GetBytes(s); }

        // 용지 자르기 명령 끝 위치 (없으면 -1)
        // 그림·QR 같은 '데이터가 딸린 명령'의 전체 길이 (그 안의 숫자를 명령으로 잘못 읽지 않게 건너뛰기용)
        // 0 = 데이터 딸린 명령 아님, -1 = 아직 덜 들어옴
        public static long PayloadLen(IList<byte> a, int i)
        {
            int n = a.Count;
            Func<int, int> B = k => i + k < n ? a[i + k] : -1;
            if (a[i] == 0x1D)
            {
                int c = B(1);
                if (c == 0x76 && B(2) == 0x30) { if (i + 8 > n) return -1; return 8L + (long)(B(4) + B(5) * 256) * (B(6) + B(7) * 256); }   // GS v 0 그림
                if (c == 0x28 && (B(2) == 0x4C || B(2) == 0x6B)) { if (i + 5 > n) return -1; return 5L + B(3) + B(4) * 256; }             // GS ( L 그림, GS ( k QR
                if (c == 0x38 && B(2) == 0x4C) { if (i + 7 > n) return -1; return 7L + B(3) + ((long)B(4) << 8) + ((long)B(5) << 16) + ((long)B(6) << 24); } // GS 8 L
                if (c == 0x2A) { if (i + 4 > n) return -1; return 4L + (long)B(2) * B(3) * 8; }                                         // GS * 그림 등록
                if (c == 0x6B) { int m = B(2); if (m < 0) return -1; if (m <= 6) { for (int k = i + 3; k < n; k++) if (a[k] == 0) return k - i + 1; return -1; } if (i + 4 > n) return -1; return 4L + B(3); } // 바코드
            }
            else if (a[i] == 0x1B && B(1) == 0x2A) { if (i + 5 > n) return -1; int m = B(2); return 5L + (long)(B(3) + B(4) * 256) * (m >= 32 ? 3 : 1); } // ESC * 그림
            return 0;
        }
        // 다른 포스 프린터로 보낼 때 위험한 명령 빼기 — 원래 포스 프린터 전용 알림음·돈통·설정 명령이
        // 다른 기종(2번 엡손 등)에선 오류(빨간불)로 멈추게 함. 그림·QR 데이터는 그대로 둠.
        public static byte[] Safe(byte[] a)
        {
            List<byte> o = new List<byte>(a.Length);
            int n = a.Length, i = 0;
            while (i < n)
            {
                byte b = a[i];
                int skip = 0;
                if (b == 0x1D || b == 0x1B)
                {
                    long pl = PayloadLen(a, i);
                    if (pl > 0) { int e = (int)Math.Min(n, i + pl); for (int k = i; k < e; k++) o.Add(a[k]); i = e; continue; }
                }
                int c1 = i + 1 < n ? a[i + 1] : -1;
                if (b == 0x10 && c1 == 0x14) skip = 5;                                  // DLE DC4 (돈통·전원끄기 같은 즉시 명령)
                else if (b == 0x10 && (c1 == 0x04 || c1 == 0x05)) skip = 3;            // DLE EOT/ENQ (상태 묻기·오류 복구)
                else if (b == 0x1B && c1 == 0x70) skip = 5;                            // ESC p 돈통
                else if (b == 0x1B && c1 == 0x42) skip = 4;                            // ESC B 알림음
                else if (b == 0x1B && c1 == 0x1E) skip = 2;                            // ESC RS 알림음(스타 계열)
                else if (b == 0x1B && c1 == 0x3D) skip = 3;                            // ESC = 프린터 끄기/켜기 선택
                else if (b == 0x1B && c1 == 0x28 && i + 4 < n && a[i + 2] == 0x41) skip = 5 + a[i + 3] + a[i + 4] * 256;   // ESC ( A 알림음
                else if (b == 0x1D && c1 == 0x28 && i + 4 < n && (a[i + 2] == 0x41 || a[i + 2] == 0x44 || a[i + 2] == 0x45 || a[i + 2] == 0x48 || a[i + 2] == 0x4D))
                    skip = 5 + a[i + 3] + a[i + 4] * 256;                              // GS ( A 시험인쇄, D/E/H/M 설정 바꾸기
                else if (b == 0x07) skip = 1;                                          // BEL 알림음
                if (skip > 0) { i += skip; continue; }
                o.Add(b); i++;
            }
            return o.ToArray();
        }
        // 다른 포스 프린터용 복사본: 원래 데이터(원래 프린터 기종 전용 명령 섞임) 대신 글자만 깨끗하게 다시 만듦
        // → 기종이 달라도(2번 엡손 등) 중간에 멈추지 않음. 그림·QR은 빠짐
        // taller: 주문번호 줄만 세로 세 배로 (쿠팡이츠 주문지용, 2026-12-30). 메뉴 줄은 두 배 그대로, 가로도 그대로라 줄이 안 밀려요
        public static byte[] TextCopy(string text, bool taller = false)
        {
            if (string.IsNullOrEmpty(text)) return null;
            byte tall = (byte)(taller ? 0x02 : 0x01);
            string[] lines = text.Replace("\r", "").Split('\n');
            List<byte> b = new List<byte> { 0x1B, 0x40 };
            int blank = 0; bool inMenu = false, seenHead = false;
            foreach (string raw in lines)
            {
                string x = raw.TrimEnd();
                if (x.Trim().Length == 0) { if (++blank > 1) continue; } else blank = 0;
                // 메뉴 줄(주문내역 머리줄 ~ 주문금액·합계 전)은 세로로 두 배 + 굵게 — 칸 폭은 그대로라 줄이 안 밀림
                string t = x.Trim();
                if (Head(t)) { inMenu = true; seenHead = true; b.AddRange(Enc(x)); b.Add(0x0A); continue; }
                if (inMenu && Stop(t)) inMenu = false;
                if (inMenu && t.Length > 0 && !Sep(t))
                {
                    b.AddRange(new byte[] { 0x1B, 0x45, 0x01, 0x1D, 0x21, 0x01, 0x1C, 0x21, 0x08 });
                    b.AddRange(Enc(x)); b.Add(0x0A);
                    b.AddRange(new byte[] { 0x1D, 0x21, 0x00, 0x1C, 0x21, 0x00, 0x1B, 0x45, 0x00 });
                    continue;
                }
                // 쿠팡이츠는 주문번호가 이름표 없이 "2RBX3L"처럼 혼자 한 줄로 와요 (메뉴 머리줄보다 위). 이것도 메뉴 줄 크기로 크게 찍어요
                bool code = !seenHead && Regex.IsMatch(t, @"^(?=.*[A-Z])[A-Z0-9]{5,7}$");
                bool big = code || Regex.IsMatch(x, @"주문\s*번호");
                if (big) b.AddRange(new byte[] { 0x1B, 0x45, 0x01, 0x1D, 0x21, tall, 0x1C, 0x21, 0x08 });
                b.AddRange(Enc(x)); b.Add(0x0A);
                if (big) b.AddRange(new byte[] { 0x1D, 0x21, 0x00, 0x1C, 0x21, 0x00, 0x1B, 0x45, 0x00 });
            }
            b.AddRange(new byte[] { 0x0A, 0x0A, 0x0A, 0x0A, 0x1D, 0x56, 0x42, 0x00 });
            return b.ToArray();
        }

        public static int CutEnd(IList<byte> a, int from)
        {
            for (int i = from; i + 1 < a.Count; i++)
            {
                if (a[i] == 0x1D || a[i] == 0x1B)
                {
                    long pl = PayloadLen(a, i);
                    if (pl < 0) return -1;
                    if (pl > 0) { if (i + pl > a.Count) return -1; i += (int)pl - 1; continue; }
                }
                if (a[i] == 0x1D && a[i + 1] == 0x56)
                {
                    if (i + 2 >= a.Count) return -1;
                    int m = a[i + 2]; int len = m >= 65 ? 4 : 3;
                    return i + len <= a.Count ? i + len : -1;
                }
                if (a[i] == 0x1B && (a[i + 1] == 0x69 || a[i + 1] == 0x6D)) return i + 2;
            }
            return -1;
        }

        // 프린터 명령을 빼고 글자만
        public static string ToText(IList<byte> bytes)
        {
            List<byte> o = new List<byte>(); int i = 0, n = bytes.Count;
            Func<int, int> at = k => k < n ? bytes[k] : 0;
            while (i < n)
            {
                int b = bytes[i];
                if (b == 0x1B)
                {
                    int c = at(i + 1);
                    if (c == 0x40) i += 2;
                    // 값이 안 붙는 두 글자짜리 명령 (ESC 2 줄간격 기본값 등). 세 글자로 세면 바로 뒤 명령(ESC a 가운데 맞춤)의 앞머리를 먹어서 줄 앞에 'a'가 찍혀요 (요기요 주문지)
                    else if (c == 0x32 || c == 0x30 || c == 0x31 || c == 0x3C || c == 0x69 || c == 0x6D || c == 0x0C) i += 2;
                    else if (c == 0x64 || c == 0x4A) { o.Add(0x0A); i += 3; }
                    else if (c == 0x2A) { int m = at(i + 2), nL = at(i + 3), nH = at(i + 4); i += 5 + (nL + nH * 256) * (m >= 32 ? 3 : 1); }
                    else if (c == 0x70) i += 5;
                    else if (c == 0x44) { i += 2; while (i < n && bytes[i] != 0) i++; i++; }
                    else i += 3;
                }
                else if (b == 0x1D)
                {
                    int c = at(i + 1);
                    if (c == 0x56) i += (at(i + 2) >= 65 ? 4 : 3);
                    else if (c == 0x76 && at(i + 2) == 0x30) i += 8 + (at(i + 4) + at(i + 5) * 256) * (at(i + 6) + at(i + 7) * 256);
                    else if (c == 0x28) i += 5 + at(i + 3) + at(i + 4) * 256;
                    else if (c == 0x6B) { int m = at(i + 2); if (m <= 6) { i += 3; while (i < n && bytes[i] != 0) i++; i++; } else i += 4 + at(i + 3); }
                    else i += 3;
                }
                else if (b == 0x1C) { int c = at(i + 1); i += (c == 0x26 || c == 0x2E) ? 2 : 3; }
                else if (b == 0x10) i += 3;
                else { if (b == 0x0A || b == 0x09 || b >= 0x20) o.Add((byte)b); i++; }
            }
            string s = KR.GetString(o.ToArray());
            s = Regex.Replace(s, "\n{3,}", "\n\n").Trim();
            return s;
        }

        public static string GuessSrc(string t)
        {
            if (Regex.IsMatch(t, @"쿠팡\s*이츠|coupang", RegexOptions.IgnoreCase)) return "쿠팡이츠";
            if (Regex.IsMatch(t, @"배달의\s*민족|배민|baemin", RegexOptions.IgnoreCase)) return "배달의민족";
            if (Regex.IsMatch(t, @"요기요|yogiyo", RegexOptions.IgnoreCase)) return "요기요";
            return "주문지";
        }

        // 고객용이 아닌 장: [매장용] [주방용] 등
        static readonly Regex STORE = new Regex(@"(매장|주방|가게|사장님|업주|점주)\s*용");
        public static bool IsStoreCopy(byte[] part)
        {
            string all = ToText(part);
            if (all.Contains("고객용")) return false;   // 고객용 표시가 어디든 있으면 절대 빼지 않음 (두 장이 붙어 온 경우 등)
            string t = all.Length > 300 ? all.Substring(0, 300) : all;
            return STORE.IsMatch(t);
        }

        static byte[][] marks;
        static List<int> FindAll(byte[] a, byte[] p)
        {
            List<int> r = new List<int>();
            for (int i = 0; i + p.Length <= a.Length; i++)
            {
                bool ok = true;
                for (int j = 0; j < p.Length; j++) if (a[i + j] != p[j]) { ok = false; break; }
                if (ok) r.Add(i);
            }
            return r;
        }
        // 자르기 명령 없이 두 장을 한꺼번에 보내는 앱 대비
        public static List<byte[]> SplitCopies(byte[] bytes)
        {
            if (marks == null) marks = new string[] { "고객용", "매장용", "주방용", "가게용", "사장님용", "업주용", "점주용" }.Select(w => Enc(w)).ToArray();
            List<int> hits = new List<int>();
            foreach (byte[] p in marks) hits.AddRange(FindAll(bytes, p));
            hits.Sort();
            List<byte[]> outp = new List<byte[]>();
            if (hits.Count < 2) { outp.Add(bytes); return outp; }
            List<int> cuts = new List<int> { 0 };
            foreach (int h in hits.Skip(1))
            {
                int c = -1, last = cuts[cuts.Count - 1];
                for (int i = h; i > last; i--) if (bytes[i] == 0x1B && i + 1 < bytes.Length && bytes[i + 1] == 0x40) { c = i; break; }
                if (c < 0) for (int i = h; i > last; i--) if (bytes[i] == 0x0A) { c = i + 1; break; }
                if (c > last) cuts.Add(c);
            }
            cuts.Add(bytes.Length);
            for (int i = 0; i + 1 < cuts.Count; i++) outp.Add(Sub(bytes, cuts[i], cuts[i + 1]));
            return outp;
        }
        public static byte[] Sub(byte[] a, int s, int e) { byte[] r = new byte[e - s]; Array.Copy(a, s, r, 0, e - s); return r; }

        // 주방 프린터 주문지 맨 위 표시: 준비완료는 홀/주방 포스기
        public static string PosLabel(string from)
        {
            if (from == "pos1") return "홀 포스기";
            if (from == "pos2") return "주방 포스기";
            return null;
        }
        public static byte[] HdrFor(string from)
        {
            string name = PosLabel(from); if (name == null) return null;
            List<byte> b = new List<byte>();
            byte[] line = Enc("================================");
            b.AddRange(new byte[] { 0x1B, 0x61, 0x01 }); b.AddRange(line); b.Add(0x0A);
            b.AddRange(new byte[] { 0x1B, 0x45, 0x01, 0x1D, 0x21, 0x01, 0x1C, 0x21, 0x08 });
            b.AddRange(Enc("준비완료는 " + name)); b.Add(0x0A);
            b.AddRange(new byte[] { 0x1D, 0x21, 0x00, 0x1C, 0x21, 0x00, 0x1B, 0x45, 0x00 });
            b.AddRange(line); b.Add(0x0A);
            b.AddRange(new byte[] { 0x1B, 0x61, 0x00 });
            return b.ToArray();
        }
        static bool HasText(byte[] a, int from)
        {
            return ToText(Sub(a, from, a.Length)).Length > 0;
        }
        public class HdrState { public bool Need = true; }
        // 한 장이 시작될 때와 자른 뒤 다음 장이 이어질 때 표시를 끼워 넣음
        public static byte[] WithHdr(byte[] bytes, byte[] hdr, HdrState st)
        {
            if (hdr == null || bytes.Length == 0) return bytes;
            List<byte> o = new List<byte>();
            if (st.Need && HasText(bytes, 0)) { o.AddRange(hdr); st.Need = false; }
            int from = 0, end;
            List<byte> lst = new List<byte>(bytes);
            while ((end = CutEnd(lst, from)) > 0)
            {
                for (int i = from; i < end; i++) o.Add(bytes[i]);
                from = end;
                if (HasText(bytes, end)) o.AddRange(hdr); else st.Need = true;
            }
            for (int i = from; i < bytes.Length; i++) o.Add(bytes[i]);
            return o.ToArray();
        }

        // ---------- 짧은 주문지 (메뉴·요청사항만) ----------
        static bool Sep(string x) { return Regex.IsMatch(x, @"^[\s\-=_*~.·]{4,}$"); }
        static bool Head(string x) { return Regex.IsMatch(x, @"(메뉴|품목|상품명|주문\s*내역|주문\s*메뉴)") && !x.Contains("요청"); }
        static bool Stop(string x) { return Regex.IsMatch(x, @"(합\s*계|총\s*(금액|결제|주문)|결제\s*(금액|수단|방법|정보)|상품\s*금액|주문\s*금액|메뉴\s*금액|배달\s*(팁|비|료)|할인|쿠폰|부가세|과세|면세|받을\s*금액|카드|현금)"); }
        public static bool ShortParts(string text, out List<string> items, out List<string> reqs)
        {
            items = new List<string>(); reqs = new List<string>();
            string[] L = (text ?? "").Split('\n').Select(x => x.TrimEnd()).ToArray();
            int s0 = Array.FindIndex(L, Head);
            if (s0 >= 0)
            {
                for (int i = s0 + 1; i < L.Length; i++)
                {
                    string x = L[i].Trim();
                    if (x.Length == 0 || Sep(x)) continue;
                    if (Stop(x) || x.Contains("요청")) break;
                    string y = Regex.Replace(x, @"\s*-?\d{1,3}(,\d{3})+\s*원?\s*$", "");
                    y = Regex.Replace(y, @"\s+\d{1,3}(,\d{3})+\s*원?(?=\s)", " ");
                    y = Regex.Replace(y, @"\s+0\s*원?\s*$", "");
                    y = Regex.Replace(y, @"\s+\d+원\s*$", "");
                    y = Regex.Replace(y, @"\s{2,}", "  ").Trim();
                    if (y.Length > 0) items.Add(y);
                    if (items.Count > 40) break;
                }
            }
            // 요청사항: 가게(손님→가게) 요청만. [요청사항] 괄호 머리줄, 머리줄 밑 빈 줄·구분선, '고객 요청'·'조리 요청'도 알아봄
            const string Lab = @"(?:(?:가게|사장님께?|매장|고객|손님|주문|조리|음식|메뉴)\s*)?";
            Func<string, bool> rider = x => Regex.IsMatch(x, @"^(배달|라이더|기사|배송|도착)") || Regex.IsMatch(x, @"(배달|라이더|기사|배송)\s*(요청|메모)");
            Func<string, bool> utensil = x => Regex.IsMatch(x, @"^(수저|포크|일회용|기본\s*반찬|반찬)") || (x.Length < 20 && Regex.IsMatch(x, "(수저|포크|일회용|반찬)"));
            Func<string, bool> reqHead = x => Regex.IsMatch(x, "^" + Lab + @"(?:요청\s*사항|요청|메모)") || Regex.IsMatch(x, @"^(?:가게|사장님께?|매장)\s*[:：]") || x.StartsWith("사장님께");
            Func<string, bool> contact = x => Regex.IsMatch(x, @"(주소|전화|연락처|안심번호|\d{2,4}-\d{3,4}-\d{4}|0\d{9,10})");
            Func<string, bool> empty = x => Regex.IsMatch(x, @"^(없음|없어요|x|X|-|해당\s*없음)$");
            // 배민 "(가게) …"·"(라이더) …" 괄호 이름표, 쿠팡 "[수저포크X] 요청…"
            Func<string, string> labelFix = x => Regex.Replace(x, @"^[(\[【<〈]\s*(가게|사장님|매장|라이더|배달|기사|고객|손님)\s*[)\]】>〉]\s*", "$1: ");
            Regex cpRe = new Regex(@"^[(\[【]\s*수저\s*포크[^)\]】]*[)\]】]\s*(.*)$");
            bool inReq = false, keep = false; int gap = 0;
            foreach (string raw0 in L)
            {
                Match cp = cpRe.Match(raw0.Trim());
                if (cp.Success) { string b = cp.Groups[1].Value.Trim(); inReq = keep = b.Length > 0 && !empty(b); gap = 2; if (keep && !reqs.Contains(b)) reqs.Add(b); continue; }
                string raw = labelFix(raw0.Trim());
                string x = Regex.Replace(Regex.Replace(raw, @"^[\s\[\]【】<>()〈〉《》*★☆#•·▶►>\-]+", ""), @"[\s\]】>)〉》*]+$", "").Trim();
                if (!inReq) { if (reqHead(x) && !rider(x)) { inReq = true; gap = 0; } else continue; }
                if (x.Length == 0 || Sep(raw.Trim())) { if (keep && gap < 2 && reqs.Count == 0) { gap++; continue; } inReq = keep = false; continue; }
                if (Stop(x) || contact(x) || Head(x)) { inReq = keep = false; continue; }
                if (rider(x) || utensil(x)) { keep = false; continue; }
                if (reqHead(x))
                {
                    keep = true;
                    int ci = x.IndexOfAny(new[] { ':', '：' });
                    string body = (ci >= 0 ? x.Substring(ci + 1) : Regex.Replace(x, "^" + Lab + @"(?:요청\s*사항|요청|메모)?\s*", "")).Trim();
                    if (body.Length > 0 && !empty(body) && !reqs.Contains(body)) reqs.Add(body);
                    continue;
                }
                if (keep && !empty(x) && !reqs.Contains(x)) reqs.Add(x);
            }
            if (reqs.Count > 8) reqs = reqs.Take(8).ToList();
            return items.Count > 0;
        }
        public static byte[] ShortReceipt(string text, string from, string src, long at)
        {
            List<string> items, reqs;
            if (!ShortParts(text, out items, out reqs)) return null;
            List<byte> B = new List<byte>();
            Action<string> line = t => { B.AddRange(Enc(t)); B.Add(0x0A); };
            DateTime t0 = at > 0 ? Fs.FromMs(at) : DateTime.Now;
            B.AddRange(new byte[] { 0x1B, 0x40, 0x1C, 0x26, 0x1B, 0x61, 0x00, 0x1B, 0x45, 0x01, 0x1D, 0x21, 0x00, 0x1C, 0x21, 0x00 });
            line("[" + (from ?? "").Replace("pos", "") + "번] " + (!string.IsNullOrEmpty(src) && src != "주문지" ? src + " " : "") + t0.ToString("HH:mm"));
            if (PosLabel(from) != null) line("준비완료: " + PosLabel(from));
            line("--------------------------------");
            B.AddRange(new byte[] { 0x1D, 0x21, 0x12, 0x1C, 0x21, 0x0C });
            // 2번 포스 엡손 프린터가 짧은 주문지를 찍다가 메뉴 끝·요청사항 띠 근처에서 멈췄어요(2026-12-29, 뒷부분과 자르기가 안 나옴).
            // 전체 주문지·테이블 주문지에는 없고 여기에만 있던 두 가지(줄 사이 띄움 명령, 검은 띠)를 빼서 잘 나오는 주문지와 같은 명령만 써요.
            foreach (string x in items) line(x);
            B.AddRange(new byte[] { 0x1D, 0x21, 0x00, 0x1C, 0x21, 0x00 });
            if (reqs.Count > 0)   // 요청사항: 검은 띠 "★ 요청사항 ★" + 글씨 가로·세로 두 배 (주방 뒤쪽에서도 보이게)
            {
                line("--------------------------------");
                B.AddRange(new byte[] { 0x1D, 0x21, 0x11, 0x1C, 0x21, 0x0C });
                line("★ 요청사항 ★");
                line(string.Join(" ", reqs));
                B.AddRange(new byte[] { 0x1D, 0x21, 0x00, 0x1C, 0x21, 0x00 });
            }
            // 끝맺음을 전체 주문지·테이블 주문지(2번 포스에서 잘 잘리는 것)와 똑같이: 글자 꾸밈을 모두 풀고, 빈 줄 4줄 뒤에 자르기
            B.AddRange(new byte[] { 0x1D, 0x21, 0x00, 0x1C, 0x21, 0x00, 0x1B, 0x45, 0x00, 0x0A, 0x0A, 0x0A, 0x0A, 0x1D, 0x56, 0x42, 0x00 });
            return B.ToArray();
        }

        // 테이블 오더 주문지
        public static byte[] TableBytes(Dictionary<string, object> o)
        {
            List<byte> B = new List<byte>();
            Action<string> text = t => B.AddRange(Enc(t));
            string line = "------------------------------------------\n";
            long tms = Fs.Long(o, "time");
            DateTime t0 = tms > 0 ? Fs.FromMs(tms) : DateTime.Now;
            string tm = t0.ToString("tt hh:mm", new System.Globalization.CultureInfo("ko-KR"));
            B.AddRange(new byte[] { 0x1B, 0x40, 0x1C, 0x26, 0x1B, 0x61, 0x01, 0x1B, 0x45, 0x01 });
            text("\n"); B.AddRange(new byte[] { 0x1D, 0x21, 0x33 }); text(tm + "\n");
            long no = Fs.Long(o, "no"); if (no > 0) text(no + "번\n");
            B.AddRange(new byte[] { 0x1D, 0x21, 0x11 }); string table = Fs.Str(o, "table");
            text((!string.IsNullOrEmpty(table) && table != "0" ? table + "번 테이블" : "주문") + "\n"); B.AddRange(new byte[] { 0x1D, 0x21, 0x00 });
            string resv = Fs.Str(o, "resv");
            if (!string.IsNullOrEmpty(resv)) { B.AddRange(new byte[] { 0x1D, 0x21, 0x22 }); text("예약 " + resv + "\n"); B.AddRange(new byte[] { 0x1D, 0x21, 0x00 }); }
            text(line);
            foreach (object io in Fs.List(o, "items"))
            {
                Dictionary<string, object> it = io as Dictionary<string, object>; if (it == null) continue;
                B.AddRange(new byte[] { 0x1D, 0x21, 0x22 }); text(it.ContainsKey("line") ? Fs.Str(it, "name") + " x" + Fs.Str(it, "qty") + " " + Fs.Str(it, "price") + "원\n" : Fs.Str(it, "name") + " x" + Fs.Str(it, "qty") + "\n"); B.AddRange(new byte[] { 0x1D, 0x21, 0x00 });
            }
            long sum1 = 0; bool any1 = false;
            foreach (object io in Fs.List(o, "items")) { Dictionary<string, object> it = io as Dictionary<string, object>; if (it != null && it.ContainsKey("line")) { any1 = true; sum1 += Fs.Long(it, "price") * Math.Max(1, Fs.Long(it, "qty")); } }
            if (any1) { text(line); B.AddRange(new byte[] { 0x1D, 0x21, 0x22 }); text("총 금액 " + sum1 + "원\n"); B.AddRange(new byte[] { 0x1D, 0x21, 0x00 }); }
            string memo = Fs.Str(o, "memo");
            if (!string.IsNullOrEmpty(memo)) { text(line); B.AddRange(new byte[] { 0x1D, 0x21, 0x22 }); text("요청: " + memo + "\n"); B.AddRange(new byte[] { 0x1D, 0x21, 0x00 }); }
            text(line); text("\n\n\n\n");
            B.AddRange(new byte[] { 0x1D, 0x56, 0x42, 0x00 });
            return B.ToArray();
        }
    }
}
