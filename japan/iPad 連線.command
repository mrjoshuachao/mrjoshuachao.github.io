#!/bin/zsh -f
# 東川日和  •  Mac 與 iPad 同網路配對
# 僅讀取同層的課程 HTML。配對網址不送到任何 QR Code 網站。
exec /usr/bin/python3 -I -B -u - "${0:A:h}/東川日和.html" <<'PYTHON'
import html
import ipaddress
import json
import pathlib
import re
import secrets
import subprocess
import sys
import tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 8197
PRIVATE = tuple(ipaddress.ip_network(n) for n in ("10.0.0.0/8","172.16.0.0/12","192.168.0.0/16"))


def get_lan(config):
    candidates = []
    for section in re.split(r"\n(?=\S)",config):
        interface = re.match(r"(en\d+):",section)
        if not interface or not re.search(r"\bstatus:\s*active\b",section):
            continue
        for addr, mask in re.findall(r"\binet\s+([\d.]+)\s+netmask\s+(0x[0-9a-fA-F]+)",section):
            try:
                netmask = str(ipaddress.IPv4Address(int(mask,16)))
                lan = ipaddress.ip_interface(addr+"/"+netmask)
            except ValueError:
                continue
            if lan.network.prefixlen > 30:
                continue
            if any(lan.network.subnet_of(p) for p in PRIVATE):
                candidates.append((interface[1]!="en0",lan))
    return sorted(candidates,key=lambda pair:pair[0])[0][1] if candidates else None


def qr_png(url):
    # macOS Core Image 直接離線產生 PNG。連結經由標準輸入傳入，不出現在程式參數中。
    code = """
ObjC.import('Foundation');
ObjC.import('AppKit');
ObjC.import('CoreImage');
function run() {
 const qr=$.CIFilter.filterWithName('CIQRCodeGenerator');
 qr.setValueForKey($("""+json.dumps(url)+""").dataUsingEncoding($.NSUTF8StringEncoding),'inputMessage');
 qr.setValueForKey($('M'),'inputCorrectionLevel');
 const image=qr.valueForKey('outputImage');
 const rep=$.NSBitmapImageRep.alloc.initWithCIImage(image);
 return ObjC.unwrap(rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG,$.NSDictionary.dictionary).base64EncodedStringWithOptions(0));
}
"""
    try:
        output = subprocess.run(["/usr/bin/osascript","-l","JavaScript","-"],input=code,
                                text=True,capture_output=True,timeout=10,check=True).stdout.strip()
        if re.fullmatch(r"iVBORw[A-Za-z0-9+/=]+",output):
            return output
    except (subprocess.SubprocessError,OSError):
        pass
    return ""


def pairing_page(url):
    png = qr_png(url)
    qr = '<img alt="iPad 配對 QR Code" src="data:image/png;base64,'+png+'">' if png else ""
    title = "用 iPad 相機掃描" if png else "請在 iPad 的 Safari 輸入網址"
    return """<!doctype html>
<html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>東川日和 · iPad 配對</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#164e46;background:#f6f3eb;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif;display:grid;place-items:center;min-height:100vh;padding:20px}
main{text-align:center;width:min(550px,100%);background:#fffef9;border:1px solid #deded4;border-radius:26px;padding:32px 26px;box-shadow:0 12px 48px #1939330a}
small{letter-spacing:.12em;font-weight:650;color:#a14921}h1{font-size:29px;margin:13px 0 8px}p{margin:6px 0 12px;line-height:1.7}img{width:min(270px,84%);margin:4px auto;padding:32px;background:white;image-rendering:pixelated;border:1px solid #e1e6df;border-radius:16px}
code{display:block;font:600 15px/1.6 ui-monospace,monospace;user-select:all;overflow-wrap:anywhere;background:#eaf2ed;border-radius:9px;padding:11px;margin:12px 0 18px}
footer{font-size:14px;line-height:1.8;color:#476962}kbd{border:1px solid #dae0db;border-radius:5px;background:white;padding:1px 4px}
</style>
<main><small>東川日和　／　iPad 配對</small>
<h1>"""+title+"""</h1><p>請讓兩台裝置連上同一個可信任的私人網路。</p>"""+qr+"""
<code>"""+html.escape(url)+"""</code>
<footer>連線期間請讓 Mac 保持喚醒，並保留終端機視窗。<br>
學習進度分別存在各自的瀏覽器，不會自動同步。<br>
練完後回到終端機按 <kbd>Control</kbd> + <kbd>C</kbd> 停止分享。<br>
每次啟動會換新網址，請重新掃描。</footer></main></html>"""


class LocalServer(ThreadingHTTPServer):
    daemon_threads = True

    def verify_request(self,request,client_address):
        source = ipaddress.ip_address(client_address[0])
        if source not in self.lan.network:
            return False
        request.settimeout(8)
        return True

    def handle_error(self,request,client_address):
        pass


class Lesson(BaseHTTPRequestHandler):
    # 只有帶本次隨機連結的 GET/HEAD 會讀到已載入的課程。無目錄、檔案寫入、請求日誌。
    def log_message(self,*args):
        pass

    def send_error(self,code,*args,**kwargs):
        self.send_response_only(code)
        self.send_header("Connection","close")
        self.send_header("Content-Length","0")
        self.end_headers()
        self.close_connection = True

    def do_GET(self):
        server = self.server
        valid_host = self.headers.get_all("Host",[]) == [server.expected_host]
        path = self.requestline.split()[1].encode('latin-1')
        if not valid_host or not secrets.compare_digest(path,server.lesson_path):
            return self.send_error(404)
        self.send_response_only(200)
        self.send_header("Content-Type","text/html; charset=utf-8")
        self.send_header("Content-Length",str(len(server.lesson)))
        self.send_header("Cache-Control","private, no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("X-Frame-Options","DENY")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("Connection","close")
        self.end_headers()
        if self.command=="GET":
            self.wfile.write(server.lesson)

    do_HEAD = do_GET


def prepare(server,lan,lesson):
    server.lan = lan
    server.lesson = lesson
    server.expected_host = str(lan.ip)+":"+str(server.server_port)
    server.lesson_path = ("/"+secrets.token_urlsafe(18)).encode("ascii")
    return "http://"+server.expected_host+server.lesson_path.decode("ascii")


def main(path):
    print("\n  東川日和　•　iPad 配對\n")
    print("  僅限家中等可信任的私人網路使用，請勿在公共 Wi-Fi 上分享。")
    if path.is_symlink() or not path.is_file():
        print("  找不到課程，請把這個啟動檔放回「東川日和.html」旁邊。")
        return 1
    lesson = path.read_bytes()
    if not lesson:
        print("  課程檔是空的，請先確認「東川日和.html」的內容。")
        return 1
    config = subprocess.check_output(["/sbin/ifconfig","-a"],text=True,timeout=6)
    lan = get_lan(config)
    if not lan:
        print("  找不到可用的私人 IPv4 網路。請連上家中 Wi-Fi 後重新開啟。")
        return 1
    try:
        server = LocalServer((str(lan.ip),PORT),Lesson)
    except OSError:
        print("  無法啟動連線。請先關閉舊的分享視窗，並確認連接埠",PORT,"可用。")
        return 1
    with server, tempfile.TemporaryDirectory(prefix='hiyori-pair-') as folder:
        url = prepare(server,lan,lesson)
        print("\n  用 iPad 掃描 QR Code，或在 Safari 輸入下面的網址。\n")
        print("  "+url+"\n")
        print("  如果 macOS 詢問是否允許 Python 接受連入連線，請確認目前是可信任的私人網路。")
        print("  請保持 Mac 喚醒。兩端的進度各自儲存，不會自動同步。")
        print("  每次啟動需重新掃描。停止分享請回這個視窗按 Control + C。\n")
        pair = pathlib.Path(folder)/'pair.html'
        pair.write_text(pairing_page(url),encoding='utf-8')
        try:
            subprocess.run(["/usr/bin/open",str(pair)],timeout=8,check=True)
        except (subprocess.SubprocessError,OSError):
            print("  未能開啟配對畫面，請直接使用上方網址。")
        server.serve_forever(poll_interval=.25)
    return 0


if __name__=='__main__':
    try:
        sys.exit(main(pathlib.Path(sys.argv[1])))
    except KeyboardInterrupt:
        print("\n  已停止分享。下次開啟會產生新的配對網址。\n")
    except (OSError,subprocess.SubprocessError):
        print("\n  無法啟動配對。請確認 Mac 能讀取課程檔案，並且已連到私人網路。\n")
        sys.exit(1)
PYTHON
