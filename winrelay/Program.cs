// 맛있는밥집 주방 주문지 공유 (가벼운 윈도우 전용 프로그램, 윈도우7 이상 / .NET 4)
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Ports;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Matbap
{
    static class Program
    {
        public const string SITE = "https://wahiru45-ui.github.io/John/";
        public const string APPNAME = "맛있는밥집 주방 주문지 공유";
        public static string Home { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "맛있는밥집"); } }
        public static string InstalledExe { get { return Path.Combine(Home, "MatbapRelay.exe"); } }

        [STAThread]
        static void Main(string[] args)
        {
            try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)(3072 | 768 | 192); } catch { try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; } catch { } }
            ServicePointManager.Expect100Continue = false;
            ServicePointManager.DefaultConnectionLimit = 8;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            if (!string.Equals(Path.GetFullPath(Application.ExecutablePath), Path.GetFullPath(InstalledExe), StringComparison.OrdinalIgnoreCase))
            {
                try
                {
                    Install(Application.ExecutablePath);
                    Process.Start(InstalledExe);
                    if (Array.IndexOf(args, "/silent") >= 0) return;   // 자동 업데이트는 조용히
                    MessageBox.Show("설치가 끝났어요!\n\n- 바탕화면과 시작 메뉴 '맛있는밥집' 폴더에 '맛있는밥집 주방 주문지 공유' 아이콘을 만들었어요\n- 컴퓨터를 켠 뒤에는 바탕화면 아이콘을 눌러 켜 주세요\n\n크롬에 켜 둔 '주방 주문지 공유' 화면은 꼭 닫아 주세요. 둘이 같이 켜져 있으면 프린터를 서로 차지해요.",
                        APPNAME, MessageBoxButtons.OK, MessageBoxIcon.Information);
                }
                catch (Exception e) { MessageBox.Show("설치하지 못했어요: " + e.Message, APPNAME, MessageBoxButtons.OK, MessageBoxIcon.Error); }
                return;
            }
            bool first;
            using (Mutex m = new Mutex(true, "MatbapRelayOnlyOne", out first))
            {
                if (!first) { MessageBox.Show("주방 주문지 공유가 이미 켜져 있어요. 시계 옆 로고 아이콘을 눌러 보세요.", APPNAME); return; }
                Application.ThreadException += delegate (object s, ThreadExceptionEventArgs e) { Log("화면 오류: " + e.Exception.Message); };
                AppDomain.CurrentDomain.UnhandledException += delegate (object s, UnhandledExceptionEventArgs e) { Log("오류: " + e.ExceptionObject); };
                Application.Run(new MainForm());
            }
        }

        static readonly object logLock = new object();
        public static void Log(string s)
        {
            lock (logLock)
            {
                try
                {
                    Directory.CreateDirectory(Home);
                    string f = Path.Combine(Home, "relay-log.txt");
                    if (File.Exists(f) && new FileInfo(f).Length > 2000000)
                    {
                        // 기록이 2메가를 넘으면 지우지 않고 이전 기록 하나로 남겨요 (고장 원인을 찾을 수 있게)
                        string old = Path.Combine(Home, "relay-log-old.txt");
                        try { if (File.Exists(old)) File.Delete(old); File.Move(f, old); }
                        catch { try { File.Delete(f); } catch { } }
                    }
                    File.AppendAllText(f, DateTime.Now.ToString("MM-dd HH:mm:ss ") + s + "\r\n", Encoding.UTF8);
                }
                catch { }
            }
        }
        public static Stream Res(string n) { return Assembly.GetExecutingAssembly().GetManifestResourceStream(n); }

        public static string FindChrome()
        {
            string[] c = {
                Path.Combine(Environment.GetEnvironmentVariable("ProgramFiles") ?? "", @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetEnvironmentVariable("ProgramFiles(x86)") ?? "", @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe") };
            foreach (string p in c) { try { if (File.Exists(p)) return p; } catch { } }
            return null;
        }

        static void Install(string from)
        {
            Directory.CreateDirectory(Home);
            foreach (Process p in Process.GetProcessesByName("MatbapRelay")) { try { p.Kill(); p.WaitForExit(3000); } catch { } }
            for (int i = 0; ; i++) { try { File.Copy(from, InstalledExe, true); break; } catch { if (i >= 10) throw; Thread.Sleep(700); } }
            string ico = Path.Combine(Home, "relay.ico");
            using (Stream s = Res("app.ico")) using (FileStream f = File.Create(ico)) s.CopyTo(f);
            // 자동 실행 등록(레지스트리 Run)은 하지 않아요 — 포스 보안 프로그램(안랩)이 악성 행위로 막아서.
            // 켤 때 자동으로 시작하려면 바탕화면 아이콘을 '시작프로그램' 폴더에 직접 복사해 두면 돼요.
            // 크롬으로 주문지 공유를 자동으로 여는 바로가기는 지워요 (둘이 프린터를 서로 차지하지 않게)
            string startup = Environment.GetFolderPath(Environment.SpecialFolder.Startup);
            foreach (string n in new string[] { "맛있는밥집 주문지 공유.lnk", "맛있는밥집 주방 주문지 공유.lnk" }) { try { File.Delete(Path.Combine(startup, n)); } catch { } }
            string progs = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "맛있는밥집");
            Directory.CreateDirectory(progs);
            string desk = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
            foreach (string dir in new string[] { progs, desk })
            {
                try { File.Delete(Path.Combine(dir, "맛있는밥집 주문지 공유.lnk")); } catch { }
                Shortcut(Path.Combine(dir, "맛있는밥집 주방 주문지 공유.lnk"), InstalledExe, "", ico);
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
            catch (Exception e) { Log("바로가기 실패: " + e.Message); }
        }
    }

    class MainForm : Form
    {
        readonly Engine E = new Engine();
        readonly Label state = new Label(), ports = new Label(), who = new Label();
        readonly ComboBox posBox = new ComboBox();
        readonly DataGridView gIn = new DataGridView(), gOut = new DataGridView();
        readonly Button startBtn = new Button(), loginBtn = new Button(), webBtn = new Button();
        readonly TextBox logBox = new TextBox();
        readonly NotifyIcon tray = new NotifyIcon();
        readonly List<string> logs = new List<string>();
        bool reallyExit = false;
        static readonly Color GREEN = Color.FromArgb(46, 125, 79), RED = Color.FromArgb(192, 57, 43), AMBER = Color.FromArgb(230, 167, 0);

        public MainForm()
        {
            Text = Program.APPNAME; Font = new Font("맑은 고딕", 10f); ClientSize = new Size(760, 640);
            StartPosition = FormStartPosition.CenterScreen; BackColor = Color.FromArgb(246, 241, 232);
            try { using (Stream s = Program.Res("app.ico")) Icon = new Icon(s); } catch { }

            state.Dock = DockStyle.Top; state.Height = 56; state.TextAlign = ContentAlignment.MiddleCenter; state.Font = new Font("맑은 고딕", 16f, FontStyle.Bold); state.ForeColor = Color.White;
            Panel top = new Panel { Dock = DockStyle.Top, Height = 46, Padding = new Padding(10, 8, 10, 4) };
            Label lp = new Label { Text = "이 컴퓨터는", AutoSize = true, Location = new Point(10, 13) };
            posBox.DropDownStyle = ComboBoxStyle.DropDownList; posBox.Items.AddRange(new object[] { "(고르기)", "1번 포스", "2번 포스", "3번 포스" });
            posBox.Location = new Point(95, 9); posBox.Width = 110;
            startBtn.Location = new Point(220, 6); startBtn.Size = new Size(130, 34); startBtn.FlatStyle = FlatStyle.Flat; startBtn.ForeColor = Color.White; startBtn.Font = new Font("맑은 고딕", 10f, FontStyle.Bold);
            loginBtn.Location = new Point(360, 6); loginBtn.Size = new Size(100, 34);
            webBtn.Location = new Point(470, 6); webBtn.Size = new Size(170, 34); webBtn.Text = "상태판·일시중지 (웹)";
            who.Location = new Point(645, 13); who.AutoSize = true; who.ForeColor = Color.DimGray; who.Font = new Font("맑은 고딕", 8f);
            top.Controls.AddRange(new Control[] { lp, posBox, startBtn, loginBtn, webBtn, who });

            ports.Dock = DockStyle.Top; ports.Height = 50; ports.Padding = new Padding(12, 4, 12, 4); ports.Font = new Font("맑은 고딕", 9f);

            Label h1 = new Label { Text = "② 배달앱 주문 받는 가상 포트 (배달앱이 있는 1·2번 포스만)", Dock = DockStyle.Top, Height = 26, Padding = new Padding(10, 6, 0, 0), Font = new Font("맑은 고딕", 10f, FontStyle.Bold) };
            SetupGrid(gIn, new string[] { "COM", "이름", "고객용만" });
            Panel inBtns = Btns(delegate { AddRow(true); }, delegate { DelRow(true); }, null);
            Label h2 = new Label { Text = "③ 이 컴퓨터의 주방 프린터", Dock = DockStyle.Top, Height = 26, Padding = new Padding(10, 6, 0, 0), Font = new Font("맑은 고딕", 10f, FontStyle.Bold) };
            SetupGrid(gOut, new string[] { "COM", "이름", "속도", "이 포스 배달앱 주문지만 (생각대로 등)" });
            Panel outBtns = Btns(delegate { AddRow(false); }, delegate { DelRow(false); }, delegate { Test(); });

            logBox.Dock = DockStyle.Fill; logBox.Multiline = true; logBox.ReadOnly = true; logBox.ScrollBars = ScrollBars.Vertical; logBox.Font = new Font("맑은 고딕", 9f); logBox.BackColor = Color.White;

            Controls.Add(logBox);
            foreach (Control c in new Control[] { outBtns, gOut, h2, inBtns, gIn, h1, ports, top, state }) Controls.Add(c);

            posBox.SelectedIndexChanged += delegate { PosChanged(); };
            startBtn.Click += delegate { Toggle(); };
            loginBtn.Click += delegate { if (E.Fire.LoggedIn) { if (MessageBox.Show("로그아웃할까요? 로그아웃하면 주문지 공유가 멈춰요.", Program.APPNAME, MessageBoxButtons.YesNo) == DialogResult.Yes) { if (E.Running) E.Stop(false); E.Fire.Logout(); Draw(); } } else ShowLogin(); };
            webBtn.Click += delegate { OpenWeb(); };
            gIn.CellEndEdit += delegate { SaveGrids(); }; gOut.CellEndEdit += delegate { SaveGrids(); };
            gIn.CurrentCellDirtyStateChanged += delegate { if (gIn.IsCurrentCellDirty) gIn.CommitEdit(DataGridViewDataErrorContexts.Commit); };
            gOut.CurrentCellDirtyStateChanged += delegate { if (gOut.IsCurrentCellDirty) gOut.CommitEdit(DataGridViewDataErrorContexts.Commit); };
            gIn.CellValueChanged += delegate { SaveGrids(); }; gOut.CellValueChanged += delegate { SaveGrids(); };

            E.OnLog += s => { try { BeginInvoke((MethodInvoker)delegate { AddLog(s); }); } catch { } };
            E.OnChange += () => { try { BeginInvoke((MethodInvoker)delegate { Draw(); }); } catch { } };

            tray.Icon = Icon; tray.Text = Program.APPNAME; tray.Visible = true;
            ContextMenu menu = new ContextMenu();
            menu.MenuItems.Add("화면 열기", delegate { ShowMe(); });
            menu.MenuItems.Add("-");
            menu.MenuItems.Add("끝내기", delegate { AskExit(); });
            tray.ContextMenu = menu;
            tray.MouseClick += delegate (object o, MouseEventArgs e) { if (e.Button == MouseButtons.Left) ShowMe(); };

            Shown += delegate { FirstRun(); };
            Updater.Start("matbap-relay.exe", () => E.Idle, delegate ()
            {
                if (!E.Fire.LoggedIn) return null;
                Doc d = E.Fire.Get("updates/relay"); if (d == null) return null;
                return new string[] { Fs.Long(d.F, "ver").ToString(), Fs.Str(d.F, "sha"), Fs.Str(d.F, "b64") };
            });
            System.Windows.Forms.Timer t = new System.Windows.Forms.Timer { Interval = 3000 }; t.Tick += delegate { DrawPorts(); }; t.Start();
            LoadGrids(); Draw();
        }

        void SetupGrid(DataGridView g, string[] cols)
        {
            g.Dock = DockStyle.Top; g.Height = 120; g.AllowUserToAddRows = false; g.RowHeadersVisible = false; g.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
            g.BackgroundColor = Color.White; g.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill; g.MultiSelect = false;
            for (int i = 0; i < cols.Length; i++)
            {
                DataGridViewColumn c;
                if (cols[i] == "COM") { DataGridViewComboBoxColumn cb = new DataGridViewComboBoxColumn(); cb.Items.AddRange(ComList()); c = cb; c.FillWeight = 60; }
                else if (cols[i] == "속도") { DataGridViewComboBoxColumn cb = new DataGridViewComboBoxColumn(); cb.Items.AddRange(new object[] { "9600", "19200", "38400", "57600", "115200" }); c = cb; c.FillWeight = 50; }
                else if (i >= 2) { c = new DataGridViewCheckBoxColumn(); c.FillWeight = 80; }
                else { c = new DataGridViewTextBoxColumn(); c.FillWeight = 100; }
                c.HeaderText = cols[i]; g.Columns.Add(c);
            }
            g.DataError += delegate (object s, DataGridViewDataErrorEventArgs e) { e.ThrowException = false; };
        }
        static object[] ComList()
        {
            List<string> l = new List<string>();
            try { l.AddRange(SerialPort.GetPortNames()); } catch { }
            for (int i = 1; i <= 30; i++) l.Add("COM" + i);
            return l.Select(x => x.ToUpper().Trim()).Distinct().OrderBy(x => { int n; return int.TryParse(x.Replace("COM", ""), out n) ? n : 999; }).Cast<object>().ToArray();
        }
        Panel Btns(EventHandler add, EventHandler del, EventHandler test)
        {
            Panel p = new Panel { Dock = DockStyle.Top, Height = 38, Padding = new Padding(10, 4, 10, 4) };
            Button a = new Button { Text = "➕ 추가", Size = new Size(90, 30), Location = new Point(10, 4) }; a.Click += add;
            Button d = new Button { Text = "빼기", Size = new Size(70, 30), Location = new Point(105, 4) }; d.Click += del;
            p.Controls.Add(a); p.Controls.Add(d);
            if (test != null) { Button t = new Button { Text = "선택한 프린터 시험 출력", Size = new Size(180, 30), Location = new Point(180, 4) }; t.Click += test; p.Controls.Add(t); }
            return p;
        }

        bool loading = false;
        void LoadGrids()
        {
            loading = true;
            gIn.Rows.Clear(); gOut.Rows.Clear();
            foreach (PortCfg c in E.Cfg.Ins) gIn.Rows.Add(Norm(c.Com, gIn), c.Name, c.OnlyCust);
            foreach (PortCfg c in E.Cfg.Outs) gOut.Rows.Add(Norm(c.Com, gOut), c.Name, c.Baud.ToString(), c.Own);
            posBox.SelectedIndex = E.Cfg.Pos >= 1 && E.Cfg.Pos <= 3 ? E.Cfg.Pos : 0;
            loading = false;
        }
        static string Norm(string com, DataGridView g)
        {
            com = (com ?? "COM1").ToUpper().Trim();
            DataGridViewComboBoxColumn cb = (DataGridViewComboBoxColumn)g.Columns[0];
            if (!cb.Items.Contains(com)) cb.Items.Add(com);
            return com;
        }
        void SaveGrids()
        {
            if (loading) return;
            E.Cfg.Ins = gIn.Rows.Cast<DataGridViewRow>().Select(r => new PortCfg { Com = Convert.ToString(r.Cells[0].Value), Name = Convert.ToString(r.Cells[1].Value), OnlyCust = Convert.ToBoolean(r.Cells[2].Value ?? false) }).Where(c => !string.IsNullOrEmpty(c.Com)).ToList();
            E.Cfg.Outs = gOut.Rows.Cast<DataGridViewRow>().Select(r => { int b; int.TryParse(Convert.ToString(r.Cells[2].Value), out b); return new PortCfg { Com = Convert.ToString(r.Cells[0].Value), Name = Convert.ToString(r.Cells[1].Value), Baud = b > 0 ? b : 9600, Own = Convert.ToBoolean(r.Cells[3].Value ?? false) }; }).Where(c => !string.IsNullOrEmpty(c.Com)).ToList();
            E.SaveCfg();
        }
        void AddRow(bool isIn)
        {
            if (E.Running) { MessageBox.Show("먼저 ⏸ 멈추기를 누른 뒤 바꿔 주세요.", Program.APPNAME); return; }
            if (isIn) gIn.Rows.Add(Norm("COM11", gIn), "배달앱", false); else gOut.Rows.Add(Norm("COM1", gOut), "주방", "9600", false);
            SaveGrids();
        }
        void DelRow(bool isIn)
        {
            if (E.Running) { MessageBox.Show("먼저 ⏸ 멈추기를 누른 뒤 바꿔 주세요.", Program.APPNAME); return; }
            DataGridView g = isIn ? gIn : gOut;
            if (g.CurrentRow == null) return;
            g.Rows.Remove(g.CurrentRow); SaveGrids();
        }
        void Test()
        {
            if (gOut.CurrentRow == null) { MessageBox.Show("시험 출력할 프린터 줄을 먼저 눌러 주세요.", Program.APPNAME); return; }
            SaveGrids();
            PortCfg c = E.Cfg.Outs[gOut.CurrentRow.Index];
            try { E.TestPrint(c); AddLog(c.Name + " 시험 출력 보냄"); }
            catch (Exception e) { MessageBox.Show("시험 출력 실패: " + e.Message, Program.APPNAME); }
        }

        void PosChanged()
        {
            if (loading) return;
            int n = posBox.SelectedIndex;
            if (E.Running) { MessageBox.Show("먼저 ⏸ 멈추기를 누른 뒤 바꿔 주세요.", Program.APPNAME); loading = true; posBox.SelectedIndex = E.Cfg.Pos; loading = false; return; }
            if (n < 1) return;
            if (MessageBox.Show(n + "번 포스로 정할까요?\n\n[예] 이 포스에 맞는 기본 포트로 채워요\n[아니오] 포트 설정은 그대로 두고 번호만 바꿔요", Program.APPNAME, MessageBoxButtons.YesNo) == DialogResult.Yes)
                Engine.DefaultsFor(E.Cfg, n);
            else E.Cfg.Pos = n;
            E.SaveCfg(); LoadGrids(); Draw(); E.Heartbeat();
        }

        void FirstRun()
        {
            if (E.Cfg.Pos == 0)
            {
                using (PosForm f = new PosForm())
                {
                    if (f.ShowDialog(this) == DialogResult.OK) { Engine.DefaultsFor(E.Cfg, f.Pos); E.SaveCfg(); LoadGrids(); }
                }
            }
            if (!E.Fire.LoggedIn) ShowLogin();
            if (E.Fire.LoggedIn && E.Cfg.Auto && E.Cfg.Pos > 0 && E.Cfg.Outs.Count > 0)
            {
                try { E.Start(); WindowState = FormWindowState.Minimized; } catch (Exception e) { AddLog("자동 시작 못 함: " + e.Message); }
            }
            Draw();
        }
        void ShowLogin()
        {
            using (LoginForm f = new LoginForm(E.Fire)) { f.ShowDialog(this); }
            Draw();
        }
        void Toggle()
        {
            if (E.Running) { if (MessageBox.Show("주문지 공유를 멈출까요?\n멈추면 다른 포스 주문지가 이 프린터로 안 나와요.", Program.APPNAME, MessageBoxButtons.YesNo) == DialogResult.Yes) E.Stop(true); return; }
            if (!E.Fire.LoggedIn) { ShowLogin(); if (!E.Fire.LoggedIn) return; }
            SaveGrids();
            try { E.Start(); } catch (Exception e) { MessageBox.Show(e.Message, Program.APPNAME); }
        }
        void OpenWeb()
        {
            string ch = Program.FindChrome(), url = Program.SITE + "relay.html";
            try { if (ch != null) Process.Start(ch, "--app=" + url); else Process.Start(url); } catch { }
            MessageBox.Show("웹 화면에서는 위쪽 상태판(일시중지·짧게 출력·테이블 오더)만 쓰세요.\n이 포스에서 웹 화면의 ▶ 시작은 누르지 마세요. (이 프로그램이 이미 하고 있어요)", Program.APPNAME, MessageBoxButtons.OK, MessageBoxIcon.Information);
        }

        void Draw()
        {
            bool on = E.Running;
            state.Text = !E.Fire.LoggedIn ? "로그인이 필요해요" : on ? (E.PosPaused ? "⏸ " + E.Cfg.Pos + "번 포스 · 일시중지 중 (주문지 안 찍음)" : "● " + E.Cfg.Pos + "번 포스 · 작동 중") : "■ 꺼짐 · 다른 포스 주문지가 안 나와요!";
            state.BackColor = on ? (E.PosPaused ? AMBER : GREEN) : RED;
            startBtn.Text = on ? "⏸ 멈추기" : "▶ 시작"; startBtn.BackColor = on ? Color.Gray : GREEN;
            loginBtn.Text = E.Fire.LoggedIn ? "로그아웃" : "로그인";
            who.Text = E.Fire.LoggedIn ? E.Fire.Email : "";
            gIn.ReadOnly = on; gOut.ReadOnly = on; posBox.Enabled = !on;
            Text = (on ? "[켜짐] " : "[꺼짐] ") + Program.APPNAME + (E.Cfg.Pos > 0 ? " · " + E.Cfg.Pos + "번 포스" : "");
            tray.Text = (on ? "켜짐 · " : "꺼짐 · ") + "주방 주문지 공유";
            DrawPorts();
        }
        void DrawPorts() { ports.Text = E.Running ? "가상 포트: " + E.PortState().Replace("\r\n", "\r\n프린터: ") : "▶ 시작을 누르면 포트를 열어요."; }
        void AddLog(string s)
        {
            logs.Insert(0, DateTime.Now.ToString("HH:mm:ss ") + s);
            if (logs.Count > 200) logs.RemoveAt(logs.Count - 1);
            logBox.Text = string.Join("\r\n", logs);
        }
        void ShowMe() { Show(); WindowState = FormWindowState.Normal; Activate(); }
        void AskExit()
        {
            if (MessageBox.Show("주방 주문지 공유를 완전히 끌까요?\n끄면 다른 포스 주문지가 이 프린터로 안 나와요.", Program.APPNAME, MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
            reallyExit = true;
            try { if (E.Running) E.Stop(false); } catch { }
            tray.Visible = false;
            Application.Exit();
        }
        protected override void OnResize(EventArgs e) { base.OnResize(e); if (WindowState == FormWindowState.Minimized) Hide(); }
        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (!reallyExit && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Hide(); tray.ShowBalloonTip(4000, "주방 주문지 공유는 계속 켜져 있어요", "시계 옆 로고 아이콘을 누르면 다시 열려요.", ToolTipIcon.Info); return; }
            tray.Visible = false;
            base.OnFormClosing(e);
        }
    }

    class PosForm : Form
    {
        public int Pos;
        public PosForm()
        {
            Text = "몇 번 포스인가요?"; Font = new Font("맑은 고딕", 11f); ClientSize = new Size(360, 150);
            FormBorderStyle = FormBorderStyle.FixedDialog; StartPosition = FormStartPosition.CenterScreen; MaximizeBox = false; MinimizeBox = false;
            Label l = new Label { Text = "이 컴퓨터는 몇 번 포스인가요?", Location = new Point(16, 16), AutoSize = true };
            Controls.Add(l);
            for (int i = 1; i <= 3; i++)
            {
                int n = i;
                Button b = new Button { Text = n + "번 포스", Location = new Point(16 + (i - 1) * 112, 60), Size = new Size(104, 60), Font = new Font("맑은 고딕", 12f, FontStyle.Bold) };
                b.Click += delegate { Pos = n; DialogResult = DialogResult.OK; Close(); };
                Controls.Add(b);
            }
        }
    }

    class LoginForm : Form
    {
        readonly Fire fire; readonly TextBox email = new TextBox(), pw = new TextBox(); readonly Label err = new Label(); readonly Button go = new Button();
        public LoginForm(Fire f)
        {
            fire = f; Text = "맛있는밥집 직원 로그인"; Font = new Font("맑은 고딕", 10f);
            FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false; MinimizeBox = false; StartPosition = FormStartPosition.CenterScreen; ClientSize = new Size(340, 210); TopMost = true;
            Controls.Add(new Label { Text = "가게 직원 화면에 쓰는 이메일과 비밀번호를 넣어 주세요.", Location = new Point(14, 12), Size = new Size(320, 22) });
            Controls.Add(new Label { Text = "이메일", Location = new Point(14, 44), Size = new Size(70, 22) });
            email.Location = new Point(90, 41); email.Size = new Size(234, 25); email.Text = f.Email;
            Controls.Add(new Label { Text = "비밀번호", Location = new Point(14, 80), Size = new Size(70, 22) });
            pw.Location = new Point(90, 77); pw.Size = new Size(234, 25); pw.UseSystemPasswordChar = true;
            err.Location = new Point(14, 112); err.Size = new Size(312, 40); err.ForeColor = Color.FromArgb(195, 50, 28);
            go.Text = "로그인"; go.Location = new Point(90, 158); go.Size = new Size(160, 38); go.BackColor = Color.FromArgb(47, 125, 79); go.ForeColor = Color.White; go.FlatStyle = FlatStyle.Flat;
            go.Click += delegate { DoLogin(); }; AcceptButton = go;
            Controls.AddRange(new Control[] { email, pw, err, go });
        }
        void DoLogin()
        {
            if (email.Text.Trim().Length == 0 || pw.Text.Length == 0) { err.Text = "이메일과 비밀번호를 모두 넣어 주세요"; return; }
            go.Enabled = false; Cursor = Cursors.WaitCursor;
            string why = fire.Login(email.Text.Trim(), pw.Text);
            Cursor = Cursors.Default; go.Enabled = true;
            if (why == null) { DialogResult = DialogResult.OK; Close(); } else err.Text = why;
        }
    }
}
