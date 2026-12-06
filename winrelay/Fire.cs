// Firebase 로그인과 Firestore 읽기·쓰기 (인터넷 주소로 직접)
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;

namespace Matbap
{
    static class Fs
    {
        public static readonly JavaScriptSerializer J = new JavaScriptSerializer() { MaxJsonLength = 100000000 };
        static readonly DateTime EPOCH = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        public static long NowMs() { return (long)(DateTime.UtcNow - EPOCH).TotalMilliseconds; }
        public static DateTime FromMs(long ms) { return EPOCH.AddMilliseconds(ms).ToLocalTime(); }

        // Firestore 값 → 보통 값
        public static object From(object v)
        {
            Dictionary<string, object> d = v as Dictionary<string, object>;
            if (d == null) return null;
            if (d.ContainsKey("stringValue")) return Convert.ToString(d["stringValue"]);
            if (d.ContainsKey("integerValue")) return Convert.ToInt64(d["integerValue"]);
            if (d.ContainsKey("doubleValue")) return Convert.ToDouble(d["doubleValue"]);
            if (d.ContainsKey("booleanValue")) return Convert.ToBoolean(d["booleanValue"]);
            if (d.ContainsKey("timestampValue")) return Convert.ToString(d["timestampValue"]);
            if (d.ContainsKey("nullValue")) return null;
            if (d.ContainsKey("mapValue"))
            {
                Dictionary<string, object> m = d["mapValue"] as Dictionary<string, object>;
                return Fields(m != null && m.ContainsKey("fields") ? m["fields"] as Dictionary<string, object> : null);
            }
            if (d.ContainsKey("arrayValue"))
            {
                List<object> l = new List<object>();
                Dictionary<string, object> a = d["arrayValue"] as Dictionary<string, object>;
                if (a != null && a.ContainsKey("values")) foreach (object x in (IEnumerable)a["values"]) l.Add(From(x));
                return l;
            }
            return null;
        }
        public static Dictionary<string, object> Fields(Dictionary<string, object> f)
        {
            Dictionary<string, object> o = new Dictionary<string, object>();
            if (f != null) foreach (KeyValuePair<string, object> kv in f) o[kv.Key] = From(kv.Value);
            return o;
        }
        // 보통 값 → Firestore 값
        public static object To(object v)
        {
            Dictionary<string, object> r = new Dictionary<string, object>();
            if (v == null) r["nullValue"] = null;
            else if (v is bool) r["booleanValue"] = v;
            else if (v is int || v is long) r["integerValue"] = Convert.ToString(v);
            else if (v is double) r["doubleValue"] = v;
            else if (v is DateTime) r["timestampValue"] = ((DateTime)v).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'");
            else if (v is string) r["stringValue"] = v;
            else if (v is IDictionary<string, object>) { Dictionary<string, object> m = new Dictionary<string, object>(); m["fields"] = ToFields((IDictionary<string, object>)v); r["mapValue"] = m; }
            else if (v is IEnumerable) { List<object> l = new List<object>(); foreach (object x in (IEnumerable)v) l.Add(To(x)); Dictionary<string, object> a = new Dictionary<string, object>(); a["values"] = l; r["arrayValue"] = a; }
            else r["stringValue"] = Convert.ToString(v);
            return r;
        }
        public static Dictionary<string, object> ToFields(IDictionary<string, object> o)
        {
            Dictionary<string, object> f = new Dictionary<string, object>();
            foreach (KeyValuePair<string, object> kv in o) f[kv.Key] = To(kv.Value);
            return f;
        }

        public static string Str(Dictionary<string, object> o, string k) { return o != null && o.ContainsKey(k) && o[k] != null ? Convert.ToString(o[k]) : null; }
        public static long Long(Dictionary<string, object> o, string k)
        {
            if (o == null || !o.ContainsKey(k) || o[k] == null) return 0;
            try { return Convert.ToInt64(o[k]); } catch { return 0; }
        }
        public static bool Bool(Dictionary<string, object> o, string k) { return o != null && o.ContainsKey(k) && o[k] is bool && (bool)o[k]; }
        public static Dictionary<string, object> Map(Dictionary<string, object> o, string k) { return o != null && o.ContainsKey(k) ? o[k] as Dictionary<string, object> ?? new Dictionary<string, object>() : new Dictionary<string, object>(); }
        public static List<object> List(Dictionary<string, object> o, string k) { return o != null && o.ContainsKey(k) && o[k] is List<object> ? (List<object>)o[k] : new List<object>(); }
    }

    class Doc
    {
        public string Id;
        public Dictionary<string, object> F;
    }

    class Fire
    {
        const string KEY = "AIzaSyC2zCKXtWxY9vgHf2bS_L1bvuXUUvKQpSA";
        const string BASE = "https://firestore.googleapis.com/v1/projects/house-order-a689f/databases/(default)/documents";
        string idToken = null, refresh = null; DateTime exp = DateTime.MinValue;
        readonly object tokLock = new object();
        public string Email = "";
        readonly string file;

        public Fire(string dataFile)
        {
            file = dataFile;
            try
            {
                if (File.Exists(file))
                {
                    string[] p = Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(file), null, DataProtectionScope.CurrentUser)).Split('\n');
                    Email = p[0]; refresh = p.Length > 1 ? p[1] : null;
                }
            }
            catch { refresh = null; }
        }
        public bool LoggedIn { get { return !string.IsNullOrEmpty(refresh); } }
        void Save() { try { File.WriteAllBytes(file, ProtectedData.Protect(Encoding.UTF8.GetBytes(Email + "\n" + refresh), null, DataProtectionScope.CurrentUser)); } catch { } }
        public void Logout() { refresh = null; idToken = null; try { File.Delete(file); } catch { } }

        static string Http(string method, string url, string body, string type, string bearer)
        {
            HttpWebRequest r = (HttpWebRequest)WebRequest.Create(url);
            r.Method = method; r.Timeout = 25000; r.ReadWriteTimeout = 25000;
            r.Referer = "https://wahiru45-ui.github.io/";
            if (bearer != null) r.Headers["Authorization"] = "Bearer " + bearer;
            if (body != null)
            {
                r.ContentType = type + "; charset=utf-8";
                byte[] b = Encoding.UTF8.GetBytes(body);
                r.ContentLength = b.Length;
                using (Stream s = r.GetRequestStream()) s.Write(b, 0, b.Length);
            }
            try
            {
                using (HttpWebResponse res = (HttpWebResponse)r.GetResponse())
                using (StreamReader sr = new StreamReader(res.GetResponseStream(), Encoding.UTF8)) return sr.ReadToEnd();
            }
            catch (WebException e)
            {
                string msg = "";
                try { using (StreamReader sr = new StreamReader(e.Response.GetResponseStream(), Encoding.UTF8)) msg = sr.ReadToEnd(); } catch { }
                throw new Exception((msg.Length > 0 ? msg : e.Message).Replace("\n", " "));
            }
        }

        public string Login(string email, string pw)
        {
            try
            {
                Dictionary<string, object> q = new Dictionary<string, object>();
                q["email"] = email; q["password"] = pw; q["returnSecureToken"] = true;
                Dictionary<string, object> d = Fs.J.Deserialize<Dictionary<string, object>>(Http("POST", "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + KEY, Fs.J.Serialize(q), "application/json", null));
                lock (tokLock)
                {
                    idToken = (string)d["idToken"]; refresh = (string)d["refreshToken"];
                    exp = DateTime.Now.AddSeconds(Convert.ToInt32(d["expiresIn"]) - 300);
                    Email = email; Save();
                }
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
            lock (tokLock)
            {
                if (idToken != null && DateTime.Now < exp) return idToken;
                if (refresh == null) throw new Exception("로그인 필요");
                Dictionary<string, object> d = Fs.J.Deserialize<Dictionary<string, object>>(Http("POST", "https://securetoken.googleapis.com/v1/token?key=" + KEY,
                    "grant_type=refresh_token&refresh_token=" + Uri.EscapeDataString(refresh), "application/x-www-form-urlencoded", null));
                idToken = (string)d["id_token"]; refresh = (string)d["refresh_token"];
                exp = DateTime.Now.AddSeconds(Convert.ToInt32(d["expires_in"]) - 300);
                Save();
                return idToken;
            }
        }
        string Call(string method, string url, string body)
        {
            try { return Http(method, url, body, "application/json", Token()); }
            catch (Exception e)
            {
                if (e.Message.Contains("UNAUTHENTICATED") || e.Message.Contains("401")) { lock (tokLock) idToken = null; return Http(method, url, body, "application/json", Token()); }
                throw;
            }
        }

        static Doc ToDoc(Dictionary<string, object> d)
        {
            string name = Convert.ToString(d["name"]);
            return new Doc { Id = name.Substring(name.LastIndexOf('/') + 1), F = Fs.Fields(d.ContainsKey("fields") ? d["fields"] as Dictionary<string, object> : null) };
        }

        public Doc Get(string path)
        {
            try { return ToDoc(Fs.J.Deserialize<Dictionary<string, object>>(Call("GET", BASE + "/" + path, null))); }
            catch (Exception e) { if (e.Message.Contains("NOT_FOUND") || e.Message.Contains("404")) return null; throw; }
        }

        // 컬렉션에서 orderBy 필드 내림차순으로 limit개 (where 하나 선택)
        public List<Doc> Query(string col, string orderBy, int limit, string whereField, string op, object whereVal)
        {
            Dictionary<string, object> sq = new Dictionary<string, object>();
            sq["from"] = new object[] { new Dictionary<string, object> { { "collectionId", col } } };
            if (orderBy != null) sq["orderBy"] = new object[] { new Dictionary<string, object> { { "field", new Dictionary<string, object> { { "fieldPath", orderBy } } }, { "direction", "DESCENDING" } } };
            if (limit > 0) sq["limit"] = limit;
            if (whereField != null)
                sq["where"] = new Dictionary<string, object> { { "fieldFilter", new Dictionary<string, object> {
                    { "field", new Dictionary<string, object> { { "fieldPath", whereField } } }, { "op", op }, { "value", Fs.To(whereVal) } } } };
            Dictionary<string, object> body = new Dictionary<string, object> { { "structuredQuery", sq } };
            object[] arr = Fs.J.Deserialize<object[]>(Call("POST", BASE + ":runQuery", Fs.J.Serialize(body)));
            List<Doc> l = new List<Doc>();
            foreach (object o in arr)
            {
                Dictionary<string, object> it = o as Dictionary<string, object>;
                if (it != null && it.ContainsKey("document")) l.Add(ToDoc((Dictionary<string, object>)it["document"]));
            }
            return l;
        }

        public void Create(string col, Dictionary<string, object> data)
        {
            Dictionary<string, object> body = new Dictionary<string, object> { { "fields", Fs.ToFields(data) } };
            Call("POST", BASE + "/" + col, Fs.J.Serialize(body));
        }

        // 일부 필드만 바꾸기. "printed.pos1" 같은 점 경로도 돼요
        public void Patch(string path, Dictionary<string, object> dotted)
        {
            Dictionary<string, object> nested = new Dictionary<string, object>();
            StringBuilder mask = new StringBuilder();
            foreach (KeyValuePair<string, object> kv in dotted)
            {
                mask.Append(mask.Length > 0 ? "&" : "?").Append("updateMask.fieldPaths=").Append(Uri.EscapeDataString(kv.Key));
                string[] parts = kv.Key.Split('.');
                Dictionary<string, object> cur = nested;
                for (int i = 0; i < parts.Length - 1; i++)
                {
                    if (!cur.ContainsKey(parts[i]) || !(cur[parts[i]] is Dictionary<string, object>)) cur[parts[i]] = new Dictionary<string, object>();
                    cur = (Dictionary<string, object>)cur[parts[i]];
                }
                cur[parts[parts.Length - 1]] = kv.Value;
            }
            Dictionary<string, object> body = new Dictionary<string, object> { { "fields", Fs.ToFields(nested) } };
            Call("PATCH", BASE + "/" + path + mask, Fs.J.Serialize(body));
        }
    }
}
