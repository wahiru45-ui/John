// 맛있는밥집 주문 알림 (가벼운 윈도우 전용 프로그램, 윈도우7 이상 / .NET 4)
// - 화면 구석에 항상 위에 뜨는 작은 배너, 새 주문이 오면 깜빡임·소리·알림
// - 배너를 누르면 배달·포장 접수 화면(크롬)
// - 처음 실행하면 스스로 설치: 시작 메뉴 "맛있는밥집" 폴더, 바탕화면 아이콘, 자동 실행, 예전 프로그램 정리
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Media;
using System.Net;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Matbap
{
    static class Program
    {
        public const string SITE = "https://wahiru45-ui.github.io/John/";
        public const string APPNAME = "맛있는밥집 주문알림";
        public static string Home { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "맛있는밥집"); } }
        public static string InstalledExe { get { return Path.Combine(Home, "MatbapBanner.exe"); } }

        [STAThread]
        static void Main(string[] args)
        {
            try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)(3072 | 768 | 192); }
            catch { try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; } catch { } }
            ServicePointManager.Expect100Continue = false;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            string me = Application.ExecutablePath;
            bool installed = string.Equals(Path.GetFullPath(me), Path.GetFullPath(InstalledExe), StringComparison.OrdinalIgnoreCase);
            if (!installed)
            {
                // 설치 파일로 실행됨 → 설치하고 설치된 프로그램을 켜요
                try
                {
                    Installer.Install(me);
                    Process.Start(InstalledExe);
                    if (Array.IndexOf(args, "/silent") >= 0) return;   // 자동 업데이트는 조용히
                    MessageBox.Show("설치가 끝났어요!\n\n- 화면 오른쪽 위에 주문 배너가 떠요\n- 시작 메뉴 '맛있는밥집' 폴더와 바탕화면에 아이콘을 만들었어요\n- 컴퓨터를 켜면 자동으로 실행돼요\n\n처음 한 번 배너를 눌러 직원 이메일로 로그인해 주세요.",
                        APPNAME, MessageBoxButtons.OK, MessageBoxIcon.Information);
                }
                catch (Exception e)
                {
                    MessageBox.Show("설치하지 못했어요: " + e.Message, APPNAME, MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
                return;
            }

            bool first;
            using (Mutex m = new Mutex(true, "MatbapBannerOnlyOne", out first))
            {
                if (!first) return;   // 이미 켜져 있음
                Application.ThreadException += delegate(object s, ThreadExceptionEventArgs e) { Log("UI 오류: " + e.Exception.Message); };
                AppDomain.CurrentDomain.UnhandledException += delegate(object s, UnhandledExceptionEventArgs e) { Log("오류: " + e.ExceptionObject); };
                Application.Run(new BannerForm());
            }
        }

        public static void Log(string s)
        {
            try { Directory.CreateDirectory(Home); File.AppendAllText(Path.Combine(Home, "log.txt"), DateTime.Now.ToString("MM-dd HH:mm:ss ") + s + "\r\n", Encoding.UTF8); } catch { }
        }

        public static Stream Res(string name)
        {
            return Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
        }

        public static string FindChrome()
        {
            string[] c = {
                Path.Combine(Environment.GetEnvironmentVariable("ProgramFiles") ?? "", @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetEnvironmentVariable("ProgramFiles(x86)") ?? "", @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe"),
                @"C:\Program Files\Google\Chrome\Application\chrome.exe",
                @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" };
            foreach (string p in c) { try { if (File.Exists(p)) return p; } catch { } }
            return null;
        }

        // ---- 이미 열린 창이 있으면 새로 열지 않고 앞으로 가져오기 ----
        [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
        delegate bool EnumProc(IntPtr h, IntPtr l);
        [System.Runtime.InteropServices.DllImport("user32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
        [System.Runtime.InteropServices.DllImport("user32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
        [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
        [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
        [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
        [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);

        static IntPtr FindWin(string[] keys)
        {
            IntPtr found = IntPtr.Zero;
            EnumWindows(delegate(IntPtr h, IntPtr l)
            {
                if (!IsWindowVisible(h)) return true;
                StringBuilder cls = new StringBuilder(256); GetClassName(h, cls, 256);
                if (!cls.ToString().StartsWith("Chrome_WidgetWin")) return true;
                StringBuilder t = new StringBuilder(512); GetWindowText(h, t, 512);
                string title = t.ToString();
                foreach (string k in keys) if (title.Contains(k)) { found = h; return false; }
                return true;
            }, IntPtr.Zero);
            return found;
        }

        static string[] TitlesFor(string page)
        {
            if (page.StartsWith("orders")) return new string[] { "배달·포장 주문 접수", "주문 접수", "새 주문", "단체도시락 주문", "입금 확인" };
            if (page.StartsWith("relay")) return new string[] { "주방 주문지 공유" };
            if (page.StartsWith("staff")) return new string[] { "맛있는밥집 가게 메뉴" };
            return new string[0];
        }

        public static void OpenPage(string page)
        {
            try
            {
                IntPtr h = FindWin(TitlesFor(page));
                if (h != IntPtr.Zero)
                {
                    if (IsIconic(h)) ShowWindow(h, 9);   // 내려가 있으면 다시 펼치기
                    else ShowWindow(h, 5);
                    SetForegroundWindow(h);
                    return;
                }
            }
            catch { }
            string url = SITE + page;
            try
            {
                string ch = FindChrome();
                if (ch != null) Process.Start(ch, "--app=" + url + " --start-maximized");
                else Process.Start(url);
            }
            catch (Exception e) { MessageBox.Show("화면을 열지 못했어요: " + e.Message, APPNAME); }
        }
    }

    // ---------------- 설치 ----------------
    static class Installer
    {
        public static void Install(string from)
        {
            // 예전 프로그램(MatbapPOS1, 크롬을 통째로 넣은 것) 정리
            try { foreach (Process p in Process.GetProcessesByName("MatbapPOS1")) { try { p.Kill(); } catch { } } } catch { }
            string la = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string old = Path.Combine(la, @"Programs\matbap-kitchen");
            string un = Path.Combine(old, "Uninstall MatbapPOS1.exe");
            try { if (File.Exists(un)) { Process p = Process.Start(un, "/S"); p.WaitForExit(20000); Thread.Sleep(2000); } } catch { }
            try { if (Directory.Exists(old)) Directory.Delete(old, true); } catch { }
            try
            {
                using (RegistryKey k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run", true))
                {
                    foreach (string n in new string[] { "matbap-kitchen", "MatbapPOS1", "electron.app.MatbapPOS1" }) { try { k.DeleteValue(n, false); } catch { } }
                }
            }
            catch { }

            // 내 프로그램 복사
            Directory.CreateDirectory(Program.Home);
            foreach (Process p in Process.GetProcessesByName("MatbapBanner")) { try { if (p.Id != Process.GetCurrentProcess().Id) p.Kill(); } catch { } }
            for (int i = 0; ; i++)
            {
                try { File.Copy(from, Program.InstalledExe, true); break; }
                catch { if (i >= 10) throw; Thread.Sleep(700); }
            }
            string ico = Path.Combine(Program.Home, "logo.ico");
            using (Stream s = Program.Res("app.ico")) using (FileStream f = File.Create(ico)) { s.CopyTo(f); }

            // 자동 실행
            using (RegistryKey k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run", true))
                k.SetValue("MatbapBanner", "\"" + Program.InstalledExe + "\"");

            // 바로가기: 시작 메뉴 '맛있는밥집' 폴더 + 바탕화면
            string progs = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "맛있는밥집");
            Directory.CreateDirectory(progs);
            string desk = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
            try { File.Delete(Path.Combine(desk, "MatbapPOS1.lnk")); } catch { }
            string ch = Program.FindChrome();
            foreach (string dir in new string[] { progs, desk })
            {
                Shortcut(Path.Combine(dir, Program.APPNAME + ".lnk"), Program.InstalledExe, "", ico);
                if (ch != null)
                {
                    Shortcut(Path.Combine(dir, "맛있는밥집 배달포장 접수.lnk"), ch, "--app=" + Program.SITE + "orders.html --start-maximized", ico);
                    Shortcut(Path.Combine(dir, "맛있는밥집 주방 주문지 공유.lnk"), ch, "--app=" + Program.SITE + "relay.html --start-maximized", ico);
                    Shortcut(Path.Combine(dir, "맛있는밥집 가게 메뉴.lnk"), ch, "--app=" + Program.SITE + "staff.html --start-maximized", ico);
                }
            }
        }

        static void Shortcut(string path, string target, string args, string icon)
        {
            try
            {
                Type t = Type.GetTypeFromProgID("WScript.Shell");
                object sh = Activator.CreateInstance(t);
                object lnk = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, sh, new object[] { path });
                Type lt = lnk.GetType();
                lt.InvokeMember("TargetPath", BindingFlags.SetProperty, null, lnk, new object[] { target });
                lt.InvokeMember("Arguments", BindingFlags.SetProperty, null, lnk, new object[] { args });
                lt.InvokeMember("IconLocation", BindingFlags.SetProperty, null, lnk, new object[] { icon + ",0" });
                lt.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, lnk, new object[] { Path.GetDirectoryName(target) });
                lt.InvokeMember("Save", BindingFlags.InvokeMethod, null, lnk, null);
            }
            catch (Exception e) { Program.Log("바로가기 실패 " + path + ": " + e.Message); }
        }
    }

    // ---------------- Firebase (로그인·주문 읽기) ----------------
    class Fire
    {
        const string KEY = "AIzaSyC2zCKXtWxY9vgHf2bS_L1bvuXUUvKQpSA";
        const string PROJECT = "house-order-a689f";
        static readonly JavaScriptSerializer J = new JavaScriptSerializer() { MaxJsonLength = 50000000 };
        string idToken = null, refresh = null; DateTime exp = DateTime.MinValue;
        public string Email = "";
        string DataFile { get { return Path.Combine(Program.Home, "login.dat"); } }

        public Fire()
        {
            try
            {
                if (File.Exists(DataFile))
                {
                    byte[] b = ProtectedData.Unprotect(File.ReadAllBytes(DataFile), null, DataProtectionScope.CurrentUser);
                    string[] p = Encoding.UTF8.GetString(b).Split('\n');
                    Email = p[0]; refresh = p.Length > 1 ? p[1] : null;
                }
            }
            catch { refresh = null; }
        }
        public bool LoggedIn { get { return !string.IsNullOrEmpty(refresh); } }

        void Save()
        {
            try
            {
                Directory.CreateDirectory(Program.Home);
                File.WriteAllBytes(DataFile, ProtectedData.Protect(Encoding.UTF8.GetBytes(Email + "\n" + refresh), null, DataProtectionScope.CurrentUser));
            }
            catch { }
        }
        public void Logout() { refresh = null; idToken = null; try { File.Delete(DataFile); } catch { } }

        // 예비 업데이트 길: 구글 서버(Firestore)에 올려 둔 새 프로그램 { 버전, 지문, 파일 }
        public string[] Update(string name)
        {
            HttpWebRequest r = (HttpWebRequest)WebRequest.Create("https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents/updates/" + name);
            r.Method = "GET"; r.Timeout = 60000; r.ReadWriteTimeout = 60000; r.Referer = "https://wahiru45-ui.github.io/";
            r.Headers["Authorization"] = "Bearer " + Token();
            string json;
            using (HttpWebResponse res = (HttpWebResponse)r.GetResponse())
            using (StreamReader sr = new StreamReader(res.GetResponseStream(), Encoding.UTF8)) json = sr.ReadToEnd();
            Dictionary<string, object> d = J.Deserialize<Dictionary<string, object>>(json);
            if (d == null || !d.ContainsKey("fields")) return null;
            Dictionary<string, object> f = (Dictionary<string, object>)d["fields"];
            return new string[] { Str(f, "ver", "integerValue"), Str(f, "sha", "stringValue"), Str(f, "b64", "stringValue") };
        }

        static string Post(string url, string body, string type, string bearer)
        {
            HttpWebRequest r = (HttpWebRequest)WebRequest.Create(url);
            r.Method = "POST"; r.ContentType = type + "; charset=utf-8"; r.Timeout = 20000; r.ReadWriteTimeout = 20000;
            r.Referer = "https://wahiru45-ui.github.io/";
            if (bearer != null) r.Headers["Authorization"] = "Bearer " + bearer;
            byte[] b = Encoding.UTF8.GetBytes(body);
            r.ContentLength = b.Length;
            using (Stream s = r.GetRequestStream()) s.Write(b, 0, b.Length);
            try
            {
                using (HttpWebResponse res = (HttpWebResponse)r.GetResponse())
                using (StreamReader sr = new StreamReader(res.GetResponseStream(), Encoding.UTF8)) return sr.ReadToEnd();
            }
            catch (WebException e)
            {
                string msg = "";
                try { using (StreamReader sr = new StreamReader(e.Response.GetResponseStream(), Encoding.UTF8)) msg = sr.ReadToEnd(); } catch { }
                throw new Exception(msg.Length > 0 ? msg : e.Message);
            }
        }

        // 성공하면 null, 실패하면 이유
        public string Login(string email, string pw)
        {
            try
            {
                Dictionary<string, object> q = new Dictionary<string, object>();
                q["email"] = email; q["password"] = pw; q["returnSecureToken"] = true;
                Dictionary<string, object> d = J.Deserialize<Dictionary<string, object>>(
                    Post("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + KEY, J.Serialize(q), "application/json", null));
                idToken = (string)d["idToken"]; refresh = (string)d["refreshToken"];
                exp = DateTime.Now.AddSeconds(Convert.ToInt32(d["expiresIn"]) - 300);
                Email = email; Save();
                return null;
            }
            catch (Exception e)
            {
                string m = e.Message;
                if (m.Contains("INVALID") || m.Contains("EMAIL_NOT_FOUND") || m.Contains("PASSWORD")) return "이메일이나 비밀번호가 맞지 않아요";
                if (m.Contains("TOO_MANY")) return "시도가 너무 많아요. 잠시 뒤 다시 해 주세요";
                return "인터넷 연결을 확인해 주세요 (" + (m.Length > 60 ? m.Substring(0, 60) : m) + ")";
            }
        }

        string Token()
        {
            if (idToken != null && DateTime.Now < exp) return idToken;
            if (refresh == null) throw new Exception("로그인 필요");
            Dictionary<string, object> d = J.Deserialize<Dictionary<string, object>>(
                Post("https://securetoken.googleapis.com/v1/token?key=" + KEY, "grant_type=refresh_token&refresh_token=" + Uri.EscapeDataString(refresh), "application/x-www-form-urlencoded", null));
            idToken = (string)d["id_token"]; refresh = (string)d["refresh_token"];
            exp = DateTime.Now.AddSeconds(Convert.ToInt32(d["expires_in"]) - 300);
            Save();
            return idToken;
        }

        // 접수 기다리는 주문 수, 입금 확인 기다리는 수
        public void CountNew(out int newCnt, out int payCnt)
        {
            newCnt = 0; payCnt = 0;
            string body = "{\"structuredQuery\":{\"from\":[{\"collectionId\":\"onlineOrders\"}],\"where\":{\"fieldFilter\":{\"field\":{\"fieldPath\":\"status\"},\"op\":\"EQUAL\",\"value\":{\"stringValue\":\"new\"}}}}}";
            string res;
            try { res = Post("https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents:runQuery", body, "application/json", Token()); }
            catch (Exception e) { if (e.Message.Contains("UNAUTHENTICATED") || e.Message.Contains("401")) { idToken = null; } throw; }
            object[] arr = J.Deserialize<object[]>(res);
            foreach (object o in arr)
            {
                Dictionary<string, object> it = o as Dictionary<string, object>;
                if (it == null || !it.ContainsKey("document")) continue;
                Dictionary<string, object> doc = (Dictionary<string, object>)it["document"];
                Dictionary<string, object> f = doc.ContainsKey("fields") ? (Dictionary<string, object>)doc["fields"] : new Dictionary<string, object>();
                DateTime created = DateTime.Now;
                string ts = Str(f, "createdAt", "timestampValue");
                if (ts != null) { DateTime t; if (DateTime.TryParse(ts, null, System.Globalization.DateTimeStyles.RoundtripKind, out t)) created = t.ToLocalTime(); }
                if ((DateTime.Now - created).TotalHours > 3) continue;   // 오래 남은 주문은 빼요
                bool payWait = Bool(f, "payWait"), paySent = Bool(f, "paySent");
                if (!payWait) newCnt++;
                else if (paySent) payCnt++;
            }
        }
        static string Str(Dictionary<string, object> f, string k, string t)
        {
            if (!f.ContainsKey(k)) return null;
            Dictionary<string, object> v = f[k] as Dictionary<string, object>;
            return v != null && v.ContainsKey(t) ? Convert.ToString(v[t]) : null;
        }
        static bool Bool(Dictionary<string, object> f, string k)
        {
            if (!f.ContainsKey(k)) return false;
            Dictionary<string, object> v = f[k] as Dictionary<string, object>;
            return v != null && v.ContainsKey("booleanValue") && Convert.ToBoolean(v["booleanValue"]);
        }
    }

    // ---------------- 배너 ----------------
    class BannerForm : Form
    {
        readonly Fire fire = new Fire();
        readonly Label t1 = new Label(), t2 = new Label();
        readonly PictureBox logo = new PictureBox();
        readonly Button muteBtn = new Button(), smallBtn = new Button();
        readonly NotifyIcon tray = new NotifyIcon();
        readonly System.Windows.Forms.Timer pollT = new System.Windows.Forms.Timer(), blinkT = new System.Windows.Forms.Timer(), ringT = new System.Windows.Forms.Timer();
        SoundPlayer ding;
        int newCnt = 0, payCnt = 0, lastNew = 0, fails = 0;
        bool muted = false, blinkOn = false, busy = false;
        Point? savedPos = null;
        Point downAt; bool dragging = false; Point formAt;
        static readonly Color DARK = Color.FromArgb(31, 26, 21), RED = Color.FromArgb(195, 50, 28), RED2 = Color.FromArgb(143, 31, 16), AMBER = Color.FromArgb(183, 121, 31);
        string SetFile { get { return Path.Combine(Program.Home, "settings.txt"); } }

        public BannerForm()
        {
            Text = Program.APPNAME;
            FormBorderStyle = FormBorderStyle.None; TopMost = true; ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual; BackColor = DARK; Size = new Size(140, 140);
            Font = new Font("맑은 고딕", 9f);
            try { using (Stream s = Program.Res("app.ico")) Icon = new Icon(s); } catch { }

            logo.Size = new Size(52, 52); logo.Location = new Point(44, 8); logo.SizeMode = PictureBoxSizeMode.StretchImage;
            try { logo.Image = Image.FromStream(Program.Res("logo52.png")); } catch { }
            t1.Location = new Point(0, 62); t1.Size = new Size(140, 16); t1.ForeColor = Color.FromArgb(217, 207, 194); t1.Text = "배달·포장"; t1.TextAlign = ContentAlignment.MiddleCenter; t1.Font = new Font("맑은 고딕", 8f);
            t2.Location = new Point(0, 78); t2.Size = new Size(140, 34); t2.ForeColor = Color.White; t2.Font = new Font("맑은 고딕", 12f, FontStyle.Bold); t2.Text = "연결 중…"; t2.TextAlign = ContentAlignment.MiddleCenter;
            foreach (Button b in new Button[] { muteBtn, smallBtn })
            {
                b.FlatStyle = FlatStyle.Flat; b.FlatAppearance.BorderSize = 0; b.BackColor = Color.FromArgb(58, 50, 43); b.ForeColor = Color.White;
                b.Size = new Size(70, 26); b.Font = new Font("맑은 고딕", 8f, FontStyle.Bold); b.TabStop = false;
            }
            muteBtn.Location = new Point(0, 114); smallBtn.Location = new Point(70, 114);
            smallBtn.Text = "— 숨기기";
            muteBtn.Click += delegate { muted = !muted; SaveSettings(); DrawMute(); if (muted) StopSound(); };
            smallBtn.Click += delegate { HideToTray(); };
            Controls.AddRange(new Control[] { logo, t1, t2, muteBtn, smallBtn });

            foreach (Control c in new Control[] { this, logo, t1, t2 })
            {
                c.MouseDown += OnDown; c.MouseMove += OnMove; c.MouseUp += OnUp; c.Cursor = Cursors.Hand;
            }

            try { ding = new SoundPlayer(Program.Res("ding.wav")); ding.Load(); } catch { }

            // 트레이 아이콘
            tray.Icon = Icon; tray.Text = Program.APPNAME; tray.Visible = true;
            ContextMenu menu = new ContextMenu();
            menu.MenuItems.Add("배달·포장 접수 열기", delegate { Program.OpenPage("orders.html"); });
            menu.MenuItems.Add("주방 주문지 공유 열기", delegate { Program.OpenPage("relay.html"); });
            menu.MenuItems.Add("배너 보이기", delegate { Show(); TopMost = true; });
            menu.MenuItems.Add("-");
            menu.MenuItems.Add("다시 로그인", delegate { fire.Logout(); ShowLogin(); });
            menu.MenuItems.Add("끝내기", delegate { if (MessageBox.Show("주문 알림을 끌까요?\n끄면 새 주문 소리가 안 나요.", Program.APPNAME, MessageBoxButtons.YesNo) == DialogResult.Yes) { tray.Visible = false; Application.Exit(); } });
            tray.ContextMenu = menu;
            tray.MouseClick += delegate(object o, MouseEventArgs e) { if (e.Button == MouseButtons.Left) { Show(); TopMost = true; Activate(); } };
            tray.DoubleClick += delegate { Program.OpenPage("orders.html"); };
            tray.BalloonTipClicked += delegate { Program.OpenPage("orders.html"); };

            LoadSettings();
            Layout2(); DrawMute();
            Rectangle wa = Screen.PrimaryScreen.WorkingArea;
            Location = savedPos.HasValue ? savedPos.Value : new Point(wa.Right - Width - 10, wa.Bottom - Height - 10);   // 처음엔 오른쪽 아래, 옮기면 그 자리 기억

            pollT.Interval = 10000; pollT.Tick += delegate { Poll(); }; pollT.Start();
            blinkT.Interval = 600; blinkT.Tick += delegate { Blink(); }; blinkT.Start();
            ringT.Interval = 10000; ringT.Tick += delegate { Ring(); };
            Shown += delegate { if (!fire.LoggedIn) ShowLogin(); Poll(); };
            Updater.Start("matbap-banner.exe", () => newCnt == 0 && payCnt == 0, () => fire.LoggedIn ? fire.Update("banner") : null);
        }

        protected override CreateParams CreateParams
        {
            get { CreateParams cp = base.CreateParams; cp.ExStyle |= 0x80; return cp; }   // 작업 전환(Alt+Tab)에 안 보이게
        }

        void LoadSettings()
        {
            try
            {
                foreach (string line in File.ReadAllLines(SetFile))
                {
                    if (line == "mute=1") muted = true;
                    if (line.StartsWith("pos="))
                    {
                        string[] xy = line.Substring(4).Split(',');
                        Point p = new Point(int.Parse(xy[0]), int.Parse(xy[1]));
                        foreach (Screen sc in Screen.AllScreens) if (sc.WorkingArea.Contains(p)) { savedPos = p; break; }
                    }
                }
            }
            catch { }
        }
        void SaveSettings()
        {
            try { File.WriteAllText(SetFile, "mute=" + (muted ? 1 : 0) + "\r\npos=" + Location.X + "," + Location.Y); } catch { }
        }
        void DrawMute() { muteBtn.Text = muted ? "소리 꺼짐" : "소리 켜짐"; }
        bool hintShown = false;
        void HideToTray()
        {
            Hide();
            if (!hintShown)
            {
                hintShown = true;
                tray.BalloonTipTitle = "주문 알림은 계속 켜져 있어요";
                tray.BalloonTipText = "새 주문이 오면 배너가 다시 떠요. 이 로고 아이콘을 누르면 언제든 다시 보여요.";
                tray.BalloonTipIcon = ToolTipIcon.Info;
                tray.ShowBalloonTip(6000);
            }
        }
        void Layout2() { Size = new Size(140, 140); }

        // 끌어서 옮기기 / 누르면 접수 화면
        void OnDown(object s, MouseEventArgs e) { if (e.Button == MouseButtons.Left) { downAt = Cursor.Position; formAt = Location; dragging = true; } }
        void OnMove(object s, MouseEventArgs e)
        {
            if (!dragging) return;
            Point p = Cursor.Position;
            if (Math.Abs(p.X - downAt.X) + Math.Abs(p.Y - downAt.Y) > 4) Location = new Point(formAt.X + p.X - downAt.X, formAt.Y + p.Y - downAt.Y);
        }
        void OnUp(object s, MouseEventArgs e)
        {
            if (!dragging) return; dragging = false;
            Point p = Cursor.Position;
            if (Math.Abs(p.X - downAt.X) + Math.Abs(p.Y - downAt.Y) > 4) { SaveSettings(); return; }
            {
                if (!fire.LoggedIn) ShowLogin(); else Program.OpenPage("orders.html");
            }
        }

        void ShowLogin()
        {
            using (LoginForm f = new LoginForm(fire))
            {
                f.TopMost = true;
                if (f.ShowDialog(this) == DialogResult.OK) { fails = 0; Poll(); }
                else t2.Text = "로그인 필요";
            }
        }

        void Poll()
        {
            if (busy) return;
            if (!fire.LoggedIn) { t1.Text = "눌러서 로그인"; t2.Text = "로그인 필요"; return; }
            busy = true;
            ThreadPool.QueueUserWorkItem(delegate
            {
                int n = 0, p = 0; string err = null;
                try { fire.CountNew(out n, out p); } catch (Exception e) { err = e.Message; }
                try
                {
                    BeginInvoke((MethodInvoker)delegate
                    {
                        busy = false;
                        if (err != null)
                        {
                            fails++;
                            if (err.Contains("로그인 필요")) { t2.Text = "로그인 필요"; }
                            else if (fails >= 3) { t1.Text = "인터넷 확인 중…"; }
                            if (fails == 3) Program.Log("주문 확인 실패: " + err);
                            return;
                        }
                        fails = 0;
                        newCnt = n; payCnt = p;
                        Draw();
                    });
                }
                catch { busy = false; }
            });
        }

        void Draw()
        {
            t1.Text = "배달·포장";
            if (newCnt > 0) t2.Text = "새 주문 " + newCnt + "건!";
            else if (payCnt > 0) t2.Text = "입금 확인 " + payCnt + "건";
            else t2.Text = "새 주문 없음";
            Layout2();
            if (newCnt > 0 || payCnt > 0)
            {
                TopMost = true; if (!Visible) Show();
                if (!ringT.Enabled) { Ring(); ringT.Start(); }
            }
            else { ringT.Stop(); BackColor = DARK; }
            if (newCnt > lastNew)
            {
                tray.BalloonTipTitle = "맛있는밥집 새 주문";
                tray.BalloonTipText = "배달·포장 주문 " + newCnt + "건이 접수를 기다려요. 눌러서 열기";
                tray.BalloonTipIcon = ToolTipIcon.Info;
                tray.ShowBalloonTip(8000);
            }
            lastNew = newCnt;
            tray.Text = newCnt > 0 ? "맛있는밥집 · 새 주문 " + newCnt + "건" : Program.APPNAME;
        }

        void Blink()
        {
            if (newCnt > 0) { blinkOn = !blinkOn; BackColor = blinkOn ? RED : RED2; }
            else if (payCnt > 0) BackColor = AMBER;
            else BackColor = DARK;
            if (newCnt > 0 || payCnt > 0) TopMost = true;
        }

        void Ring()
        {
            if (newCnt == 0 && payCnt == 0) { ringT.Stop(); return; }
            if (muted || ding == null) return;
            try { ding.Play(); } catch { }
        }
        void StopSound() { try { if (ding != null) ding.Stop(); } catch { } }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Hide(); return; }
            tray.Visible = false;
            base.OnFormClosing(e);
        }
    }

    // ---------------- 로그인 창 ----------------
    class LoginForm : Form
    {
        readonly Fire fire;
        readonly TextBox email = new TextBox(), pw = new TextBox();
        readonly Label err = new Label();
        readonly Button go = new Button();
        public LoginForm(Fire f)
        {
            fire = f;
            Text = "맛있는밥집 직원 로그인"; Font = new Font("맑은 고딕", 10f);
            FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false; MinimizeBox = false;
            StartPosition = FormStartPosition.CenterScreen; ClientSize = new Size(340, 210);
            Label l1 = new Label(); l1.Text = "가게 직원 화면에 쓰는 이메일과 비밀번호를 넣어 주세요."; l1.Location = new Point(14, 12); l1.Size = new Size(320, 22);
            Label le = new Label(); le.Text = "이메일"; le.Location = new Point(14, 44); le.Size = new Size(70, 22);
            email.Location = new Point(90, 41); email.Size = new Size(234, 25); email.Text = f.Email;
            Label lp = new Label(); lp.Text = "비밀번호"; lp.Location = new Point(14, 80); lp.Size = new Size(70, 22);
            pw.Location = new Point(90, 77); pw.Size = new Size(234, 25); pw.UseSystemPasswordChar = true;
            err.Location = new Point(14, 112); err.Size = new Size(312, 40); err.ForeColor = Color.FromArgb(195, 50, 28);
            go.Text = "로그인"; go.Location = new Point(90, 158); go.Size = new Size(160, 38);
            go.BackColor = Color.FromArgb(47, 125, 79); go.ForeColor = Color.White; go.FlatStyle = FlatStyle.Flat;
            go.Click += delegate { DoLogin(); };
            AcceptButton = go;
            Controls.AddRange(new Control[] { l1, le, email, lp, pw, err, go });
        }
        void DoLogin()
        {
            if (email.Text.Trim().Length == 0 || pw.Text.Length == 0) { err.Text = "이메일과 비밀번호를 모두 넣어 주세요"; return; }
            go.Enabled = false; go.Text = "로그인 중…"; Cursor = Cursors.WaitCursor;
            string why = fire.Login(email.Text.Trim(), pw.Text);
            Cursor = Cursors.Default; go.Enabled = true; go.Text = "로그인";
            if (why == null) { DialogResult = DialogResult.OK; Close(); }
            else err.Text = why;
        }
    }
}
