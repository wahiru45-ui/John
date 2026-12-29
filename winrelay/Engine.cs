// 주방 주문지 공유 엔진: 크롬 relay.html과 같은 일을 해요
//  - 이 포스 배달앱(가상 포트) 주문지 → 이 포스 프린터로 바로 + 서버에 공유
//  - 다른 포스가 공유한 주문지 → 이 포스 주방 프린터로 (3번 포스는 '짧게' 가능)
//  - 관리자 출력(printJobs), 테이블 오더 출력, 일시중지, 상태 보고
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.IO.Ports;
using System.Linq;
using System.Text;
using System.Threading;

namespace Matbap
{
    public class PortCfg { public string Com; public string Name; public int Baud = 9600; public bool OnlyCust; public bool Own; }
    public class Cfg
    {
        public int Pos;
        public bool Auto = true;
        public List<PortCfg> Ins = new List<PortCfg>();
        public List<PortCfg> Outs = new List<PortCfg>();
    }

    class InPort
    {
        public PortCfg C; public SerialPort P; public bool Down;
        public List<byte> Job = new List<byte>(), Seg = new List<byte>(), Hold = new List<byte>();
        public bool Ended; public Esc.HdrState Hst = new Esc.HdrState();
        public Timer Quiet; public int Tok;
        public int FirstAt; public int Got;   // 느린지 재기: 첫 글자 받은 시각, 받은 바이트
    }
    // 프린터로 보낼 한 장: 들어온 시각을 같이 기억해서, 늦게 나오면 '늦은 출력'이라고 찍어 줘요
    class OutJob { public byte[] B; public bool Late; public DateTime At = DateTime.Now; public OutJob(byte[] b) { B = b; } }
    class OutPort
    {
        public PortCfg C; public SerialPort P; public bool Down;
        public BlockingCollection<OutJob> Q = new BlockingCollection<OutJob>();
        public volatile bool Holding;  // 포트가 끊겨서 주문지를 들고 기다리는 중
        public volatile bool Stop;
        public volatile bool Sending;  // 첫 조각이 실제로 프린터로 나갔음
        public int Pending;            // 아직 다 안 나간 장수
        public Thread T;
        public bool SawDsr, SawCts;   // 프린터가 신호줄로 '준비됨'을 보낸 적이 있는지
        public bool NoSig;            // 신호줄을 믿을 수 없는 프린터 (계속 바쁨) → 안 봄
    }

    class Engine
    {
        public readonly Fire Fire;
        public Cfg Cfg;
        public bool Running;
        public event Action<string> OnLog;
        public event Action OnChange;
        readonly object L = new object();
        List<InPort> ins = new List<InPort>();
        List<OutPort> outs = new List<OutPort>();
        InPort owner = null;
        long lastIn = 0;
        Dictionary<string, object> ctrl = new Dictionary<string, object>();
        List<string> TP = new List<string> { "pos2" };
        readonly HashSet<string> doneRc = new HashSet<string>(), doneJobs = new HashSet<string>();
        long rcSince = 0, jobSince = 0, tableSince = 0;
        readonly List<Doc> rcRetry = new List<Doc>(), jobRetry = new List<Doc>();
        // 출력은 됐는데 서버에 '출력함' 기록이 실패한 것 (무선이 잠깐 끊길 때) — 다시 출력하지 말고 기록만 나중에 다시
        readonly List<KeyValuePair<string, Dictionary<string, object>>> markQ = new List<KeyValuePair<string, Dictionary<string, object>>>();
        void Mark(string path, Dictionary<string, object> f)
        {
            try { Fire.Patch(path, f); }
            catch { lock (markQ) markQ.Add(new KeyValuePair<string, Dictionary<string, object>>(path, f)); Log("출력은 됐는데 서버 기록이 실패 — 나중에 다시 기록해요 (두 번 출력 안 함)"); }
        }
        void FlushMarks()
        {
            List<KeyValuePair<string, Dictionary<string, object>>> q;
            lock (markQ) { q = markQ.ToList(); markQ.Clear(); }
            foreach (var m in q) { try { Fire.Patch(m.Key, m.Value); } catch { lock (markQ) markQ.Add(m); } }
        }
        Dictionary<string, long> tpSeen = new Dictionary<string, long>();
        Thread loop;
        public string Me { get { return Cfg.Pos > 0 ? "pos" + Cfg.Pos : null; } }
        // 2분 넘게 주문지가 안 들어오고 찍을 것도 없으면 한가한 때 (자동 업데이트용)
        public bool Idle
        {
            get
            {
                lock (L) return !Running || (owner == null && Environment.TickCount - Interlocked.Read(ref lastIn) > 120000 && outs.All(o => o.Pending == 0));
            }
        }
        static string CfgFile { get { return Path.Combine(Program.Home, "relay.json"); } }
        static string TpFile { get { return Path.Combine(Program.Home, "relay-table.json"); } }

        public Engine()
        {
            Fire = new Fire(Path.Combine(Program.Home, "relay-login.dat"));
            try { Cfg = Fs.J.Deserialize<Cfg>(File.ReadAllText(CfgFile, Encoding.UTF8)); } catch { }
            if (Cfg == null) Cfg = new Cfg { Auto = true };
            try { tpSeen = Fs.J.Deserialize<Dictionary<string, long>>(File.ReadAllText(TpFile)); } catch { tpSeen = new Dictionary<string, long>(); }
        }
        public void SaveCfg() { try { Directory.CreateDirectory(Program.Home); File.WriteAllText(CfgFile, Fs.J.Serialize(Cfg), Encoding.UTF8); } catch { } }
        void Log(string s) { Program.Log(s); Action<string> h = OnLog; if (h != null) h(s); }
        void Changed() { Action h = OnChange; if (h != null) h(); }

        public static void DefaultsFor(Cfg c, int pos)
        {
            c.Pos = pos; c.Outs.Clear(); c.Ins.Clear();
            c.Outs.Add(new PortCfg { Com = "COM1", Name = pos == 1 ? "프린터1" : "주방", Baud = 9600 });
            if (pos == 1)
            {
                c.Ins.Add(new PortCfg { Com = "COM11", Name = "배달앱", OnlyCust = true });
                c.Ins.Add(new PortCfg { Com = "COM13", Name = "배민", OnlyCust = true });
                c.Ins.Add(new PortCfg { Com = "COM15", Name = "요기요", OnlyCust = true });
            }
            else if (pos == 2) c.Ins.Add(new PortCfg { Com = "COM11", Name = "배달앱" });
        }

        // ---------- 상태 ----------
        public bool PosPaused { get { return Me != null && ctrl.ContainsKey(Me) && ctrl[Me] is bool && (bool)ctrl[Me]; } }
        bool PrtPaused(OutPort o) { string k = Me + ":" + o.C.Name; return ctrl.ContainsKey(k) && ctrl[k] is bool && (bool)ctrl[k]; }
        bool PrtShort(OutPort o) { string k = "short:" + Me + ":" + o.C.Name; return ctrl.ContainsKey(k) && ctrl[k] is bool && (bool)ctrl[k]; }
        IEnumerable<OutPort> KOuts { get { return outs.Where(o => !o.C.Own); } }
        public string PortState()
        {
            lock (L)
            {
                StringBuilder sb = new StringBuilder();
                foreach (InPort i in ins) sb.Append(i.Down || i.P == null || !i.P.IsOpen ? "⚠ " : "✔ ").Append(i.C.Name + " (" + i.C.Com + ")  ");
                sb.Append("\r\n");
                foreach (OutPort o in outs) sb.Append(o.Down || o.P == null || !o.P.IsOpen ? "⚠ " : PrtPaused(o) ? "⏸ " : "✔ ").Append(o.C.Name + " (" + o.C.Com + ")" + (PrtShort(o) ? " [짧게]" : "") + "  ");
                return sb.ToString();
            }
        }

        // ---------- 시작 / 멈춤 ----------
        public void Start()
        {
            if (Running) return;
            if (Me == null) throw new Exception("몇 번 포스인지 먼저 골라 주세요");
            if (Cfg.Outs.Count == 0) throw new Exception("프린터 포트를 하나 이상 넣어 주세요");
            List<string> coms = Cfg.Ins.Select(x => x.Com.ToUpper()).Concat(Cfg.Outs.Select(x => x.Com.ToUpper())).ToList();
            string dup = coms.GroupBy(x => x).Where(g => g.Count() > 1).Select(g => g.Key).FirstOrDefault();
            if (dup != null) throw new Exception(dup + " 포트를 두 번 넣었어요. 하나를 빼 주세요");
            lock (L)
            {
                ins = Cfg.Ins.Select(c => new InPort { C = c }).ToList();
                outs = Cfg.Outs.Select(c => new OutPort { C = c }).ToList();
                foreach (OutPort o in outs) { OpenOut(o); StartWriter(o); }
                foreach (InPort i in ins) OpenIn(i);
                Running = true;
            }
            Cfg.Auto = true; SaveCfg();
            Log("시작 (" + Cfg.Pos + "번 포스, 프린터 " + outs.Count + "대" + (ins.Count > 0 ? ", 배달앱 " + ins.Count + "개" : "") + ")");
            if (loop == null) { loop = new Thread(Loop) { IsBackground = true }; loop.Start(); }
            Heartbeat();
            Changed();
        }
        public void Stop(bool user)
        {
            lock (L)
            {
                Running = false;
                foreach (InPort i in ins) { try { if (i.Quiet != null) i.Quiet.Dispose(); } catch { } FinishJob(i); try { if (i.P != null) i.P.Close(); } catch { } }
                foreach (OutPort o in outs) { o.Stop = true; try { o.Q.CompleteAdding(); } catch { } }
            }
            Thread.Sleep(300);
            lock (L) foreach (OutPort o in outs) { try { if (o.P != null) o.P.Close(); } catch { } }
            if (user) { Cfg.Auto = false; SaveCfg(); }
            Log("멈춤"); Heartbeat(); Changed();
        }

        void OpenOut(OutPort o)
        {
            try
            {
                o.P = new SerialPort(o.C.Com, o.C.Baud, Parity.None, 8, StopBits.One) { DtrEnable = true, RtsEnable = true, WriteTimeout = 15000, Encoding = Esc.KR };
                o.P.DataReceived += delegate { try { o.P.ReadExisting(); } catch { } };   // 프린터 응답은 버림
                o.P.Open(); o.Down = false;
                Log("프린터 " + o.C.Name + " (" + o.C.Com + ") 연결됨");
            }
            catch (Exception e) { o.Down = true; Log("⚠ 프린터 " + o.C.Name + " (" + o.C.Com + ") 못 엶: " + Why(e)); }
        }
        void OpenIn(InPort i)
        {
            try
            {
                i.P = new SerialPort(i.C.Com, 9600, Parity.None, 8, StopBits.One) { DtrEnable = true, RtsEnable = true, ReadBufferSize = 1 << 20 };
                i.P.DataReceived += delegate { OnData(i); };
                i.P.Open(); i.Down = false;
                Log("가상 포트 " + i.C.Name + " (" + i.C.Com + ") 연결됨");
            }
            catch (Exception e) { i.Down = true; Log("⚠ 가상 포트 " + i.C.Name + " (" + i.C.Com + ") 못 엶: " + Why(e)); }
        }
        static string Why(Exception e)
        {
            if (e is UnauthorizedAccessException) return "다른 프로그램(크롬 주문지 공유 등)이 쓰는 중이에요";
            if (e is IOException && e.Message.Contains("not exist")) return "이 컴퓨터에 없는 포트예요";
            return e.Message;
        }

        // 프린터마다 한 줄로 차례대로 쓰기 (선 속도에 맞춰 천천히)
        void StartWriter(OutPort o)
        {
            o.T = new Thread(delegate ()
            {
                foreach (OutJob job in o.Q.GetConsumingEnumerable())
                {
                    o.Sending = false;
                    try { SendJob(o, job); } catch (Exception e) { Log("⚠ " + o.C.Name + " 출력 오류: " + e.Message); }
                    o.Holding = false; Interlocked.Decrement(ref o.Pending);
                }
            }) { IsBackground = true };
            o.T.Start();
        }
        // 한 장 보내기. 포트가 끊겨 있으면 버리지 않고 들고 있다가, 다시 연결되면 처음부터 찍어요
        //  - 주방 프린터: 30분까지 기다림 / 생각대로 같은 가상 포트: 3분까지만 (늦은 배달 접수가 들어가면 안 되니까)
        void SendJob(OutPort o, OutJob job)
        {
            int limitSec = o.C.Own ? LateOwnSec : LatePrtSec; bool late = job.Late; int fails = 0;
            while (true)
            {
                if ((DateTime.Now - job.At).TotalSeconds > limitSec) { Log("⚠ " + o.C.Name + " 연결이 오래 끊겨서 " + job.At.ToString("HH:mm") + " 주문지 1장은 못 찍음 — 접수 화면에서 확인하세요"); return; }
                SerialPort p = o.P;
                if (p != null && p.IsOpen && !o.Down)
                {
                    try
                    {
                        if (late && (PrtPaused(o) || PosPaused)) { Log(o.C.Name + ": 기다리던 주문지 1장은 일시중지라 안 찍음"); return; }
                        byte[] bytes = late && !o.C.Own ? LateMark(job) : job.B;
                        WriteBytes(o, p, bytes);
                        if (late) Log("✔ " + o.C.Name + " 다시 연결돼서 밀린 주문지 1장 출력함 (" + job.At.ToString("HH:mm") + " 접수)");
                        return;
                    }
                    catch (Exception e)
                    {
                        // 생각대로 같은 가상 포트는 다시 보내면 접수가 두 번 될 수 있어서, 예전처럼 다시 보내지 않아요
                        if (o.C.Own) { Log(o.C.Name + " 쓰기 오류: " + e.Message); return; }
                        // 찍다가 자꾸 멈추는 프린터가 같은 주문지를 계속 찍지 않게 3번까지만
                        if (++fails >= 3) { Log("⚠ " + o.C.Name + " 쓰기 오류가 3번 나서 " + job.At.ToString("HH:mm") + " 주문지 1장은 못 찍음 — 접수 화면에서 확인하세요"); return; }
                        Log("⚠ " + o.C.Name + " 쓰기 오류: " + e.Message + " — 다시 연결되면 처음부터 찍어요");
                        o.Sending = false;
                        lock (L) { o.Down = true; try { p.Close(); } catch { } }
                    }
                }
                else if (!o.Down) lock (L) { if (o.P == null || !o.P.IsOpen) o.Down = true; }   // 12초마다 다시 열기를 시도하게
                if (o.Stop) return;
                if (!o.Holding) { o.Holding = true; Log("⏳ " + o.C.Name + " 연결이 끊겨서 주문지를 들고 기다려요"); Changed(); }
                late = true;
                Thread.Sleep(500);
            }
        }
        internal static int LatePrtSec = 30 * 60, LateOwnSec = 3 * 60;
        static byte[] LateMark(OutJob job)
        {
            List<byte> b = new List<byte> { 0x1B, 0x40, 0x1C, 0x26, 0x1B, 0x61, 0x01, 0x1B, 0x45, 0x01 };
            b.AddRange(Esc.Enc("** 늦은 출력 · " + job.At.ToString("HH:mm") + " 접수 **\n이미 만든 주문인지 확인하세요\n"));
            b.AddRange(new byte[] { 0x1B, 0x45, 0x00, 0x1B, 0x61, 0x00 });
            b.AddRange(job.B); return b.ToArray();
        }
        void WriteBytes(OutPort o, SerialPort p, byte[] bytes)
        {
            int w0 = Environment.TickCount, chunk = 512;
            double perByte = 10.0 * 1000 / o.C.Baud * 1.05;
            for (int i = 0; i < bytes.Length; i += chunk)
            {
                int n = Math.Min(chunk, bytes.Length - i);
                DateTime t0 = DateTime.Now;
                p.Write(bytes, i, n); o.Sending = true;
                double rest = n * perByte - (DateTime.Now - t0).TotalMilliseconds;
                if (rest > 5) Thread.Sleep((int)rest);
            }
            int ms = Environment.TickCount - w0;
            if (bytes.Length > 1500 || ms > 3000) Log(o.C.Name + " 보냄 " + bytes.Length + "B · " + (ms / 1000.0).ToString("0.0") + "초" + (o.Q.Count > 0 ? " (대기 " + o.Q.Count + ")" : ""));
        }
        void WriteOut(OutPort o, byte[] bytes, bool force)
        {
            if (!force && (PrtPaused(o) || PosPaused)) return;
            if (o.Q.IsAddingCompleted) return;
            Interlocked.Increment(ref o.Pending);
            try { o.Q.Add(new OutJob(bytes) { Late = o.Holding }); } catch { Interlocked.Decrement(ref o.Pending); }
        }
        // 다 써질 때까지 기다리기 (공유 주문지 순서 지키기)
        void WaitOut(OutPort o) { // 실제로 프린터로 나가기 시작했거나(Sending), 끊겨서 들고 있는 게 확인될 때까지
            for (int k = 0; k < 600 && !o.Holding && (o.Q.Count > 0 || (o.Pending > 0 && !o.Sending)); k++) Thread.Sleep(50);
        }

        // ---------- 배달앱 주문지 받기 ----------
        void OnData(InPort i)
        {
            byte[] v;
            try { int n = i.P.BytesToRead; if (n <= 0) return; v = new byte[n]; n = i.P.Read(v, 0, n); if (n < v.Length) v = Esc.Sub(v, 0, n); }
            catch { return; }
            lock (L)
            {
                lastIn = Environment.TickCount;
                // 배달앱이 프린터 상태를 물어보면(DLE EOT) '정상'이라고 대답
                for (int k = 0; k + 1 < v.Length; k++) if (v[k] == 0x10 && v[k + 1] == 0x04) { try { i.P.Write(new byte[] { 0x12 }, 0, 1); } catch { } }
                Capture(i, v);
            }
        }
        void Capture(InPort o, byte[] v)
        {
            if (o.Got == 0) o.FirstAt = Environment.TickCount;
            o.Got += v.Length;
            o.Ended = false;
            if (o.C.OnlyCust)
            {
                o.Seg.AddRange(v);
                int end;
                while ((end = Esc.CutEnd(o.Seg, 0)) > 0) { PassSeg(o, o.Seg.GetRange(0, end).ToArray()); o.Seg.RemoveRange(0, end); }
            }
            else { LocalPrint(o, v); o.Job.AddRange(v); }
            // 0.8초 조용하면 한 장 끝
            int tok = ++o.Tok;
            if (o.Quiet != null) o.Quiet.Dispose();
            o.Quiet = new Timer(delegate { lock (L) { if (o.Tok == tok) FinishJob(o); } }, null, 800, Timeout.Infinite);
        }
        void PassSeg(InPort o, byte[] bytes)
        {
            foreach (byte[] part in Esc.SplitCopies(bytes))
            {
                if (Esc.IsStoreCopy(part))
                {
                    string head = System.Text.RegularExpressions.Regex.Replace(Esc.ToText(part), @"\s+", " ").Trim();
                    Log(o.C.Name + ": 고객용 아닌 장 1장 뺌 (" + (head.Length > 30 ? head.Substring(0, 30) : head) + "…)");
                    continue;
                }
                LocalPrint(o, part);
                o.Job.AddRange(part);
            }
        }
        void LocalPrint(InPort o, byte[] v)
        {
            if (owner == null || owner == o) { owner = o; SendLocal(o, v); }
            else o.Hold.AddRange(v);
        }
        void SendLocal(InPort o, byte[] v)
        {
            byte[] k = Esc.WithHdr(v, Esc.HdrFor(Me), o.Hst);
            foreach (OutPort p in outs) WriteOut(p, p.C.Own ? v : k, false);
        }
        void FlushNext()
        {
            InPort n = ins.FirstOrDefault(x => x.Hold.Count > 0);
            if (n == null) return;
            byte[] b = n.Hold.ToArray(); n.Hold.Clear();
            owner = n; SendLocal(n, b);
            if (n.Ended) { n.Ended = false; owner = null; FlushNext(); }
        }
        void FinishJob(InPort o)
        {
            if (o.Got > 1500) Log(o.C.Name + " 주문지 받음 " + o.Got + "B · 배달앱이 보내는 데 " + ((Environment.TickCount - o.FirstAt - 800) / 1000.0).ToString("0.0") + "초");
            o.Got = 0;
            o.Hst = new Esc.HdrState();
            if (o.Seg.Count > 0) { byte[] rest = o.Seg.ToArray(); o.Seg.Clear(); if (rest.Length > 8) PassSeg(o, rest); else LocalPrint(o, rest); }
            if (o.Job.Count == 0) { if (owner == o) { owner = null; FlushNext(); } return; }
            byte[] bytes = o.Job.ToArray(); o.Job.Clear();
            if (owner == o) { owner = null; FlushNext(); } else o.Ended = true;
            if (bytes.Length < 20) return;   // 상태 확인 같은 짧은 신호는 공유 안 함
            if (bytes.Length > 700000) { Log("⚠ 주문지가 너무 커서 공유 못 함"); return; }
            string text = Esc.ToText(bytes), src = Esc.GuessSrc(text), app = o.C.Name, me = Me;
            ThreadPool.QueueUserWorkItem(delegate
            {
                try
                {
                    Dictionary<string, object> d = new Dictionary<string, object>();
                    d["from"] = me; d["app"] = app; d["src"] = src; d["text"] = text.Length > 4000 ? text.Substring(0, 4000) : text;
                    d["raw"] = Convert.ToBase64String(bytes); d["size"] = (long)bytes.Length; d["at"] = Fs.NowMs(); d["createdAt"] = DateTime.UtcNow;
                    d["printed"] = new Dictionary<string, object> { { me, true } };
                    Fire.Create("receipts", d);
                    Log("주문지 공유함 (" + src + ", " + bytes.Length + "B)");
                }
                catch (Exception e) { Log("공유 실패: " + e.Message); }
            });
        }

        // ---------- 서버 확인 (2초마다) ----------
        int tick = 0;
        void Loop()
        {
            while (true)
            {
                try
                {
                    if (Fire.LoggedIn && Me != null)
                    {
                        // 2초마다 한 바퀴. 테이블 오더는 바로 나와야 해서 2초마다, 다른 포스 주문지는 4초마다
                        // (테이블 오더 확인은 테이블 오더를 찍는 포스만 서버에 물어봄)
                        if (tick % 20 == 0) ReadCtrl();                 // 40초마다
                        if (Running)
                        {
                            Jobs();                                     // 2초마다 (전화 주문·자사 배달앱·정기도시락 주문지, 빨리 나오게)
                            Table();                                    // 2초마다
                            if (tick % 2 == 0) { FlushMarks(); Receipts(); }   // 4초마다
                            if (tick % 6 == 3) Reopen();                // 12초마다
                        }
                        if (tick % 30 == 0) Heartbeat();               // 1분마다
                    }
                }
                catch (Exception e) { if (tick % 30 == 0) Log("서버 확인 오류: " + Short(e.Message)); }
                tick++;
                Thread.Sleep(2000);
            }
        }
        static string Short(string s) { return s.Length > 120 ? s.Substring(0, 120) : s; }

        void Reopen()
        {
            List<OutPort> o2; List<InPort> i2;
            lock (L) { o2 = outs.Where(o => o.Down).ToList(); i2 = ins.Where(i => i.Down).ToList(); }
            foreach (OutPort o in o2) lock (L) { OpenOut(o); }
            foreach (InPort i in i2) lock (L) { OpenIn(i); }
            if (o2.Count + i2.Count > 0) Changed();
        }

        void ReadCtrl()
        {
            Doc c = Fire.Get("settings/relay-control");
            bool was = PosPaused;
            ctrl = c != null ? c.F : new Dictionary<string, object>();
            if (was != PosPaused) Log(PosPaused ? "⏸ 이 포스 일시중지됨 (주문지 안 찍음)" : "▶ 이 포스 다시 출력");
            Doc t = Fire.Get("settings/tablePrint");
            List<object> tg = t != null ? Fs.List(t.F, "targets") : null;
            TP = tg != null && tg.Count > 0 ? tg.Select(x => Convert.ToString(x)).ToList() : new List<string> { "pos2" };
            Changed();
        }

        public void Heartbeat()
        {
            if (Me == null || !Fire.LoggedIn) return;
            try
            {
                Dictionary<string, object> d = new Dictionary<string, object>();
                d["at"] = Fs.NowMs(); d["running"] = Running; d["printers"] = (long)KOuts.Count();
                d["names"] = KOuts.Select(o => (object)o.C.Name).ToList(); d["hasIn"] = ins.Count > 0; d["exe"] = true; d["ver"] = (long)Ver.BUILD; d["upd"] = Updater.Last;   // 몇 번째 버전인지 (휴대폰 화면에 표시)
                Fire.Patch("settings/relay-" + Me, d);
            }
            catch (Exception e) { Program.Log("상태 보고 실패: " + Short(e.Message)); }
        }

        // 다른 포스 주문지 찍기 (최근 10분)
        void Receipts()
        {
            string me = Me;
            long since = rcSince > 0 ? Math.Max(rcSince - 5 * 60000, Fs.NowMs() - 10 * 60000) : Fs.NowMs() - 10 * 60000;
            List<Doc> recent = Fire.Query("receipts", "at", 30, "at", "GREATER_THAN", since);
            recent.Reverse();
            foreach (Doc r in recent) rcSince = Math.Max(rcSince, Fs.Long(r.F, "at"));
            if (rcSince == 0) rcSince = Fs.NowMs() - 5 * 60000;
            recent.AddRange(rcRetry); rcRetry.Clear();
            foreach (Doc r in recent)
            {
                string from = Fs.Str(r.F, "from");
                Dictionary<string, object> printed = Fs.Map(r.F, "printed");
                if (from == null || from == me || printed.ContainsKey(me) || Fs.Long(r.F, "at") < Fs.NowMs() - 10 * 60000) continue;
                if (doneRc.Contains(r.Id)) continue;
                doneRc.Add(r.Id);
                PrintShared(r, from);
            }
        }
        void PrintShared(Doc r, string from)
        {
            string me = Me;
            List<OutPort> k = KOuts.ToList();
            if (PosPaused || (k.Count > 0 && k.All(PrtPaused)))
            {
                try { Fire.Patch("receipts/" + r.Id, new Dictionary<string, object> { { "printed." + me, "중지" } }); } catch { }
                Log("일시중지 중이라 " + from.Replace("pos", "") + "번 포스 주문지 건너뜀");
                return;
            }
            try
            {
                for (int w = 0; w < 60 && Environment.TickCount - Interlocked.Read(ref lastIn) < 2000; w++) Thread.Sleep(500);   // 내 배달앱 주문지 나오는 중이면 기다림
                byte[] raw = Convert.FromBase64String(Fs.Str(r.F, "raw") ?? "");
                byte[] copy = Esc.TextCopy(Fs.Str(r.F, "text"), Fs.Str(r.F, "src") == "쿠팡이츠") ?? Esc.Safe(raw);   // 글자만 다시 만든 복사본 (기종 달라도 안 멈추게)
                byte[] bytes = Esc.WithHdr(copy, Esc.HdrFor(from), new Esc.HdrState());
                byte[] shortB = null; bool triedShort = false;
                foreach (OutPort o in k)
                {
                    if (PrtShort(o))
                    {
                        if (!triedShort) { triedShort = true; shortB = Esc.ShortReceipt(Fs.Str(r.F, "text"), from, Fs.Str(r.F, "src"), Fs.Long(r.F, "at")); if (shortB == null) Log("짧게 출력할 메뉴를 못 찾아서 전체로 출력했어요"); }
                        if (shortB != null) { WriteOut(o, shortB, false); continue; }
                    }
                    WriteOut(o, bytes, false);
                }
                foreach (OutPort o in k) WaitOut(o);
                if (k.Count > 0 && k.All(o => o.Holding)) { Log("프린터가 끊겨서 " + from.Replace("pos", "") + "번 포스 주문지를 들고 기다려요"); return; }
                Log(from.Replace("pos", "") + "번 포스 주문지 출력함 (" + Fs.Str(r.F, "src") + ")");
                Mark("receipts/" + r.Id, new Dictionary<string, object> { { "printed." + me, true } });   // 기록 실패해도 다시 출력 안 함
            }
            catch (Exception e) { doneRc.Remove(r.Id); rcRetry.Add(r); Log("출력 실패: " + e.Message); }
        }

        // 관리자 화면(정기도시락 등)에서 보낸 출력
        void Jobs()
        {
            string me = Me;
            // 기기마다 시계가 조금씩 달라도 주문서가 빠지지 않게 5분 여유를 두고 봐요 (이미 뽑은 건 doneJobs·doneBy 로 걸러요)
            long since = jobSince > 0 ? Math.Max(Math.Min(jobSince, Fs.NowMs()) - 5 * 60000, Fs.NowMs() - 30 * 60000) : Fs.NowMs() - 30 * 60000;
            List<Doc> jobs = Fire.Query("printJobs", "at", 60, "at", "GREATER_THAN", since);
            jobs.Reverse();
            foreach (Doc d in jobs) jobSince = Math.Max(jobSince, Fs.Long(d.F, "at"));
            if (jobSince == 0) jobSince = Fs.NowMs() - 5 * 60000;
            jobs.AddRange(jobRetry); jobRetry.Clear();
            foreach (Doc d in jobs)
            {
                Dictionary<string, object> j = d.F;
                if (doneJobs.Contains(d.Id) || Fs.NowMs() - Fs.Long(j, "at") > 30 * 60000) continue;
                string data = Fs.Str(j, "data") ?? "";
                List<object> targets = j.ContainsKey("targets") ? Fs.List(j, "targets") : null;
                Dictionary<string, object> doneBy = Fs.Map(j, "doneBy");
                if (data.Length > 60000)
                {
                    doneJobs.Add(d.Id);
                    if (targets != null && !doneBy.ContainsKey(me)) { try { Fire.Patch("printJobs/" + d.Id, new Dictionary<string, object> { { "doneBy." + me, Fs.NowMs() } }); } catch { } Log("건너뜀(너무 큼): " + (Fs.Str(j, "what") ?? "출력")); }
                    continue;
                }
                List<OutPort> mine;
                if (targets != null)
                {
                    if (doneBy.ContainsKey(me)) continue;
                    List<string> ts = targets.Select(x => Convert.ToString(x)).ToList();
                    if (ts.Contains(me)) mine = KOuts.ToList();
                    else if (ts.Contains(me + ":@own")) mine = outs.Where(o => o.C.Own).ToList();
                    else mine = outs.Where(o => ts.Contains(me + ":" + o.C.Name)).ToList();
                }
                else
                {
                    if (Fs.Bool(j, "done") || Fs.Str(j, "target") != me) continue;
                    mine = KOuts.ToList();
                }
                if (mine.Count == 0) continue;
                doneJobs.Add(d.Id);
                try
                {
                    for (int w = 0; w < 60 && (owner != null || Environment.TickCount - Interlocked.Read(ref lastIn) < 1500); w++) Thread.Sleep(500);
                    byte[] bytes = Convert.FromBase64String(data);
                    foreach (OutPort o in mine) WriteOut(o, bytes, false);
                    foreach (OutPort o in mine) WaitOut(o);
                    if (mine.All(o => o.Holding)) { Log("프린터가 끊겨서 기다리는 중: " + (Fs.Str(j, "what") ?? "관리자 출력")); continue; }   // '출력 완료'로 적지 않아서 접수 화면이 대신 인쇄 창을 띄워요
                    Log("출력함: " + (Fs.Str(j, "what") ?? "관리자 출력"));
                    if (targets != null) Mark("printJobs/" + d.Id, new Dictionary<string, object> { { "doneBy." + me, Fs.NowMs() } });
                    else Mark("printJobs/" + d.Id, new Dictionary<string, object> { { "done", true }, { "doneAt", Fs.NowMs() }, { "by", me } });
                }
                catch (Exception e) { doneJobs.Remove(d.Id); jobRetry.Add(d); Log("관리자 출력 실패: " + e.Message); }
            }
        }

        // 테이블 오더 주문 출력
        void Table()
        {
            string me = Me;
            List<OutPort> mine = TP.Contains(me) ? KOuts.ToList() : KOuts.Where(x => TP.Contains(me + ":" + x.C.Name)).ToList();
            if (mine.Count == 0) return;
            long since = tableSince > 0 ? Math.Max(Math.Min(tableSince, Fs.NowMs()) - 5 * 60000, Fs.NowMs() - 10 * 60000) : Fs.NowMs() - 10 * 60000;
            List<Doc> docs = Fire.Query("orders", null, 0, "time", "GREATER_THAN", since);
            foreach (Doc d in docs) tableSince = Math.Max(tableSince, Fs.Long(d.F, "time"));
            if (tableSince == 0) tableSince = Fs.NowMs() - 5 * 60000;
            bool saved = false;
            foreach (Doc d in docs)
            {
                if (d.Id == "fish_state" || tpSeen.ContainsKey(d.Id)) continue;
                Dictionary<string, object> o = d.F;
                if (Fs.Bool(o, "closed") || Fs.List(o, "items").Count == 0) continue;
                if (Fs.NowMs() - Fs.Long(o, "time") > 10 * 60000) continue;
                tpSeen[d.Id] = Fs.NowMs(); saved = true;
                bool only1 = false; foreach (object io0 in Fs.List(o, "items")) { Dictionary<string, object> i0 = io0 as Dictionary<string, object>; if (i0 != null && i0.ContainsKey("only1")) only1 = true; }
                if (only1 && Cfg.Pos != 1) continue;   // 총 금액 입력 주문은 1번 포스만 출력
                for (int w = 0; w < 60 && (owner != null || Environment.TickCount - Interlocked.Read(ref lastIn) < 1500); w++) Thread.Sleep(500);
                byte[] bytes = Esc.TableBytes(o);
                foreach (OutPort x in mine) WriteOut(x, bytes, false);
                Log("테이블 오더 출력함");
            }
            if (saved)
            {
                long cut = Fs.NowMs() - 86400000;
                foreach (string k in tpSeen.Where(kv => kv.Value < cut).Select(kv => kv.Key).ToList()) tpSeen.Remove(k);
                try { File.WriteAllText(TpFile, Fs.J.Serialize(tpSeen)); } catch { }
            }
        }

        // 프린터 '바쁨' 신호 기다리기 (DSR·CTS 줄). 신호줄이 연결 안 된 프린터면 바로 통과
        void WaitReady(OutPort o)
        {
            try
            {
                if (o.NoSig) return;
                if (o.P.DsrHolding) o.SawDsr = true;
                if (o.P.CtsHolding) o.SawCts = true;
                int t0 = Environment.TickCount; bool logged = false;
                while ((o.SawDsr && !o.P.DsrHolding) || (o.SawCts && !o.P.CtsHolding))
                {
                    if (!logged && Environment.TickCount - t0 > 2000) { Log(o.C.Name + " 프린터가 바쁨/오류 신호 — 기다리는 중 (용지·덮개 확인)"); logged = true; }
                    // 5초 넘게 계속 '바쁨'이면 이 프린터는 신호줄을 믿을 수 없는 것 → 앞으로 신호 안 보고 그냥 보냄
                    if (Environment.TickCount - t0 > 5000) { Log(o.C.Name + " 바쁨 신호가 안 풀려서 신호 무시하고 보냄"); o.SawDsr = o.SawCts = false; o.NoSig = true; break; }
                    Thread.Sleep(20);
                }
            }
            catch { }
        }

        // 시험 출력
        public void TestPrint(PortCfg c)
        {
            OutPort o; lock (L) o = outs.FirstOrDefault(x => x.C == c) ?? outs.FirstOrDefault(x => string.Equals(x.C.Com, c.Com, StringComparison.OrdinalIgnoreCase));   // 설정 저장으로 객체가 바뀌어도 같은 COM이면 열려 있는 포트로 출력
            List<byte> b = new List<byte> { 0x1B, 0x40 };
            b.AddRange(Esc.Enc("\n[시험 출력] " + c.Name + " (" + c.Com + ")\n맛있는밥집 주방 주문지 공유\n" + DateTime.Now.ToString("MM-dd HH:mm:ss") + "\n\n\n\n"));
            b.AddRange(new byte[] { 0x1D, 0x56, 0x42, 0x00 });
            if (Running && o != null) { WriteOut(o, b.ToArray(), true); return; }
            using (SerialPort p = new SerialPort(c.Com, c.Baud)) { p.Open(); p.Write(b.ToArray(), 0, b.Count); Thread.Sleep(800); }
        }
    }

    static class LongExt { }
}
