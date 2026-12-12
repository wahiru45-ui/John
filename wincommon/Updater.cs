// 자동 업데이트: 켜질 때(1분 뒤)와 6시간마다 깃허브에 새 버전이 있는지 보고, 한가할 때 알아서 바꿔요
using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;

namespace Matbap
{
    static class Updater
    {
        const string BASE = "https://github.com/wahiru45-ui/John/releases/download/windows/";

        public static void Start(string exeName, Func<bool> idle)
        {
            Thread t = new Thread(delegate ()
            {
                Thread.Sleep(60000);
                while (true)
                {
                    try { Check(exeName, idle); }
                    catch (Exception e) { Program.Log("업데이트 확인 실패: " + e.Message); }
                    Thread.Sleep(30 * 60 * 1000);   // 30분마다 새 버전 확인
                }
            }) { IsBackground = true };
            t.Start();
        }

        static void Check(string exeName, Func<bool> idle)
        {
            int latest;
            using (WebClient w = new WebClient())
            {
                string v = w.DownloadString(BASE + "matbap-exe-version.txt?t=" + DateTime.Now.Ticks).Trim();
                if (!int.TryParse(v, out latest)) return;
            }
            if (latest <= Ver.BUILD) return;
            string tmp = Path.Combine(Path.GetTempPath(), "matbap-update-" + exeName);
            using (WebClient w = new WebClient()) w.DownloadFile(BASE + exeName + "?t=" + DateTime.Now.Ticks, tmp);
            FileInfo fi = new FileInfo(tmp);
            if (fi.Length < 50000) { Program.Log("업데이트 파일이 이상해서 건너뜀"); return; }
            using (FileStream f = File.OpenRead(tmp)) { if (f.ReadByte() != 'M' || f.ReadByte() != 'Z') { Program.Log("업데이트 파일이 이상해서 건너뜀"); return; } }
            // 주문이 없는 한가한 때까지 기다리기 (최대 6시간)
            for (int i = 0; i < 720 && !idle(); i++) Thread.Sleep(30000);
            if (!idle()) return;
            Program.Log("새 버전 " + latest + "으로 업데이트 (지금 " + Ver.BUILD + ")");
            Process.Start(tmp, "/silent");
        }
    }
}
