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

        public static string Last = "아직 확인 전";   // 마지막 업데이트 확인 결과 (가게 화면·점검용)

        public static void Start(string exeName, Func<bool> idle, Func<string[]> alt = null)
        {
            Thread t = new Thread(delegate ()
            {
                Thread.Sleep(60000);
                while (true)
                {
                    try { Check(exeName, idle, alt); }
                    catch (Exception e) { Program.Log("업데이트 확인 실패: " + e.Message); Last = "실패: " + (e.InnerException != null ? e.InnerException.Message : e.Message); if (Last.Length > 150) Last = Last.Substring(0, 150); }
                    Thread.Sleep(30 * 60 * 1000);   // 30분마다 새 버전 확인
                }
            }) { IsBackground = true };
            t.Start();
        }

        // alt: 깃허브에 연결이 안 되는 컴퓨터(오래된 윈도우)를 위한 예비 길. 구글 서버에 올려 둔 같은 파일을 받아요 → { 버전, 지문(sha256), 파일(base64) }
        static void Check(string exeName, Func<bool> idle, Func<string[]> alt)
        {
            int latest = 0; bool got = false; string ghErr = null, via = "";
            string tmp = Path.Combine(Path.GetTempPath(), "matbap-update-" + exeName);
            try
            {
                using (WebClient w = new WebClient())
                {
                    string v = w.DownloadString(BASE + "matbap-exe-version.txt?t=" + DateTime.Now.Ticks).Trim();
                    if (!int.TryParse(v, out latest)) throw new Exception("버전 번호를 못 읽음");
                }
                if (latest <= Ver.BUILD) { Last = "최신 (" + DateTime.Now.ToString("MM-dd HH:mm") + ")"; return; }
                Last = "새 버전 " + latest + " 받는 중";
                using (WebClient w = new WebClient()) w.DownloadFile(BASE + exeName + "?t=" + DateTime.Now.Ticks, tmp);
                got = true;
            }
            catch (Exception e) { ghErr = e.InnerException != null ? e.InnerException.Message : e.Message; }
            if (!got)
            {
                if (alt == null) throw new Exception(ghErr);
                string[] u = alt();
                if (u == null || u.Length < 3 || !int.TryParse(u[0], out latest) || string.IsNullOrEmpty(u[2])) throw new Exception(ghErr + " / 예비 서버에도 파일이 없음");
                via = " (예비 서버)";
                if (latest <= Ver.BUILD) { Last = "최신" + via + " (" + DateTime.Now.ToString("MM-dd HH:mm") + ")"; return; }
                Last = "새 버전 " + latest + " 받는 중" + via;
                byte[] bytes = Convert.FromBase64String(u[2]);
                string sha;
                using (System.Security.Cryptography.SHA256 h = System.Security.Cryptography.SHA256.Create()) sha = BitConverter.ToString(h.ComputeHash(bytes)).Replace("-", "").ToLowerInvariant();
                if (sha != (u[1] ?? "").ToLowerInvariant()) { Last = "예비 서버 파일 지문이 달라서 건너뜀"; Program.Log(Last); return; }
                File.WriteAllBytes(tmp, bytes);
            }
            FileInfo fi = new FileInfo(tmp);
            if (fi.Length < 50000) { Program.Log("업데이트 파일이 이상해서 건너뜀"); Last = "업데이트 파일이 이상해서 건너뜀"; return; }
            using (FileStream f = File.OpenRead(tmp)) { if (f.ReadByte() != 'M' || f.ReadByte() != 'Z') { Program.Log("업데이트 파일이 이상해서 건너뜀"); Last = "업데이트 파일이 이상해서 건너뜀"; return; } }
            // 주문이 없는 한가한 때까지 기다리기 (최대 6시간)
            for (int i = 0; i < 720 && !idle(); i++) Thread.Sleep(30000);
            if (!idle()) { Last = "새 버전 " + latest + " 대기 (바빠서 미룸)" + via; return; }
            Program.Log("새 버전 " + latest + "으로 업데이트 (지금 " + Ver.BUILD + ")");
            Process.Start(tmp, "/silent");
        }
    }
}
