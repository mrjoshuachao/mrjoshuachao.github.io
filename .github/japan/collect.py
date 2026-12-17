"""Read public JLPT catalogues, search results and articles. No third-party packages."""
import html
import re
import time
from collections import defaultdict
from html.parser import HTMLParser
from http.client import HTTPException
from datetime import datetime
from urllib.parse import quote, urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from xml.etree import ElementTree

HOSTS = {'www.ptt.cc', 'note.com', 'www.jlpt.jp', 'jlpt.jp', 'www.irodori.jpf.go.jp',
         'jlptsensei.com', 'publishing.bonjinsha.co.jp', 'chiastf.wordpress.com'}
UNKNOWN = '未標明出版日期'


def safe(url):
    u = urlsplit(url)
    if u.scheme != 'https' or u.netloc not in HOSTS or len(url) > 512 or re.search(r'[\s\\\x00-\x1f]', url):
        raise ValueError('untrusted destination')
    return u


class Redirects(HTTPRedirectHandler):
    max_redirections = 3

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if safe(newurl).netloc.removeprefix('www.') != safe(req.full_url).netloc.removeprefix('www.'):
            raise ValueError('cross-domain redirect')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def clean(s):
    return ' '.join(re.sub(r'[\x00-\x1f\u200b-\u200f\u202a-\u202e\u2066-\u2069]', ' ', s).split())


class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = False

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style'):
            self.skip = True

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.skip = False

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def page(data):
    title = re.search(r'<title[^>]*>(.*?)</title>', data, re.I | re.S)
    if not title:
        raise ValueError('missing page title')
    title = clean(html.unescape(title[1]))
    if re.search(r'forbidden|maintenance|メンテナンス|404|just a moment|not found|access denied|captcha', title, re.I):
        raise ValueError('unavailable page')
    parts = Text()
    parts.feed(data)
    body = clean(' '.join(parts.parts))
    if len(body) < 140:
        raise ValueError('empty page')
    published = re.search(r'"datePublished"\s*:\s*"(\d{4}-\d\d-\d\d)', data)
    return title, body, published[1] if published else UNKNOWN


def collect():
    items, checks = [], []
    seen, last = set(), defaultdict(float)
    opener = build_opener(Redirects())

    def read(url):
        host = safe(url).netloc
        time.sleep(max(0., last[host] + .65 - time.monotonic()))
        last[host] = time.monotonic()
        req = Request(url, headers={'User-Agent': 'HigashikawaStudy/1.0 (+https://mrjoshuachao.github.io/japan/)'})
        with opener.open(req, timeout=8) as r:
            if r.status != 200 or re.search('maintenance|captcha|challenge', safe(r.url).path, re.I):
                raise ValueError('maintenance')
            raw = r.read(1_500_001)
            if len(raw) > 1_500_000:
                raise ValueError('oversize')
            return raw.decode('utf-8')

    def scan(name, fn):
        before = len(items)
        try:
            fn()
            ok = True
        except (OSError, HTTPException, ValueError, ElementTree.ParseError, EOFError, RuntimeError) as exc:
            print('Source unavailable:', name, type(exc).__name__)
            ok = False
        # Search indexes count the articles that we could open from their results.
        total = len(items) - before
        checks.append(dict(name=name, ok=ok, count=total))

    def add(kind, name, url, published, note, excerpt=''):
        safe(url)
        if url in seen:
            return
        seen.add(url)
        item = dict(type=kind, name=clean(name)[:106], url=url, published=published, note=note)
        if excerpt:
            item['excerpt'] = clean(excerpt)[:550]
        items.append(item)

    def fixed(kind, label, url, pattern, note, date=None):
        def check():
            title, body, found = page(read(url))
            if not re.search(pattern, title, re.I):
                raise ValueError('unexpected content')
            add(kind, label, url, date or found, note)
        scan(label, check)

    fixed('題庫', '日本語能力試驗官方樣題', 'https://www.jlpt.jp/samples/sampleindex.html',
          '問題例|サンプル|Sample Questions', '先讀 N5 各大題的作答指示，再把計時留給正式練習。')
    fixed('題庫', 'JLPT Sensei · N5 模擬試題', 'https://jlptsensei.com/downloads/jlpt-n5-practice-test/',
          'N5 Practice Test', '民間模擬題，適合按科目練習。測驗時間、題數與計分以主辦單位為準。')
    fixed('考古題', '日本語能力試驗官方問題集', 'https://www.jlpt.jp/samples/forlearners.html',
          '問題集|Practice Workbook', '從 N5 題本選練一題，聽解先不看逐字稿，作答後再比對。')
    catalogue = 'https://publishing.bonjinsha.co.jp/books/'
    books = ['9400', '8210']

    def discover():
        data = read(catalogue + 'tag/N5')
        title, body, _ = page(data)
        if '凡人社' not in title or 'N5' not in body:
            raise ValueError('bad catalogue')
        for code in re.findall(r'href="(?:https://publishing.bonjinsha.co.jp)?/books/(\d+)"', data):
            if code not in books:
                books.append(code)
        add('題庫', '凡人社 · N5 練習書目', catalogue + 'tag/N5', UNKNOWN,
            '依 N5 分類查找問題集。選書時先確認是官方試題、模擬題或分科練習。')

    scan('凡人社 N5 分類搜尋', discover)

    def book(code):
        url = catalogue + code
        title, body, _ = page(read(url))
        if 'N5' not in title or '問題集' not in title:
            return
        actual = '日本語能力試験公式問題集' in title
        d = re.search(r'(20\d\d)年(\d\d)月(\d\d)日', body)
        add('考古題' if actual else '題庫', '凡人社 · ' + title.split('｜')[0], url,
            '-'.join(d.groups()) + ' 出版' if d else UNKNOWN,
            '官方問題集收錄改制後的實際試題。出版年不代表各題施測年。' if actual else '民間編寫的 N5 問題集，先參考出版社的教材介紹和練習範圍。')

    for code in books[:5]:
        scan('凡人社書目 ' + code, lambda: book(code))

    def ptt():
        url = 'https://www.ptt.cc/bbs/NIHONGO/search?q=N5'
        data = read(url)
        title, _, _ = page(data)
        if 'NIHONGO' not in title:
            raise ValueError('bad board')
        candidates = re.findall(r'href="(/bbs/NIHONGO/M\.\d+\.A\.[A-Fa-f0-9]+\.html)">([^<]+)</a>', data)
        for i, (path, label) in enumerate([(p, t) for p, t in candidates if re.search('合格|心得|自學', t)][:2], 1):
            link = urljoin(url, path)
            scan(f'PTT 心得內文 {i}', lambda: story(link, 'PTT', 'N5'))

    def story(url, author, pattern):
        title, body, date = page(read(url))
        if not re.search(pattern, title, re.I) or not re.search('學習|文法|考試|合格|練習|單字|教材', body):
            raise ValueError('unrelated article')
        text = body.split('※ 發信站')[0]
        if author == 'PTT':
            stamp = re.search(r'時間\s*([A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2} \d\d:\d\d:\d\d \d{4})', text)
            if stamp:
                date = datetime.strptime(stamp[1], '%a %b %d %H:%M:%S %Y').date().isoformat()
                text = text[stamp.end():]
        add('學習心得', author+' · '+title.split(' - 看板')[0], url, date,
            '個人應試經驗。比較作者的準備時間與練習方式，先挑一個能在今天完成的做法。', text)

    scan('PTT 日文板 N5 心得搜尋', ptt)
    scan('哩卡的 N5 合格心得', lambda: story('https://chiastf.wordpress.com/2018/08/30/'+quote('jlpt-n5-合格．書單與心得分享')+'/', '哩卡', 'N5 合格'))

    def tip(link, hint):
        title, body, date = page(read(link))
        if not re.search('JLPT|N5|日本語|Hiragana|Katakana|Drill|Particle|Kanji', title, re.I):
            return
        add('備考技巧', 'note · '+title, link, date, hint, body)

    def rss():
        data = read('https://note.com/hashtag/JLPTN5/rss')
        if '<!DOCTYPE' in data or '<!ENTITY' in data:
            raise ValueError('unexpected XML declaration')
        posts = ElementTree.fromstring(data).findall('./channel/item')
        if not posts:
            raise ValueError('empty feed')
        patterns = [('Hiragana|ひらがな', '平假名練習。先讀一行，再蓋住字表默寫，圈出容易混淆的字形。'),
                    ('Katakana|カタカナ', '片假名練習。先聽讀音，再寫下假名並對照字表。'),
                    ('Particle|助詞', '助詞練習。把例句中的助詞遮住，先想句意，再回填助詞。'),
                    ('Kanji|漢字', '漢字練習。挑一個詞連同整句朗讀，避免只背單字的孤立讀音。')]
        found = set()
        for row in posts:
            link = row.findtext('link') or ''
            title = row.findtext('title') or ''
            if not re.fullmatch(r'https://note\.com/[a-zA-Z0-9_]+/n/n[0-9a-f]{12}', link):
                continue
            if re.search('N[1234]|流出|解答速報|漏題|洩題|外洩|leak', title, re.I):
                continue
            for key, note in patterns:
                if key not in found and re.search(key, title, re.I):
                    found.add(key)
                    scan(f'note 個人分享內文 {len(found)}', lambda: tip(link, '本站延伸建議 · '+note))
                    break
            if len(found) >= 3:
                break

    scan('note 日檢 N5 文章搜尋', rss)
    scan('note 檢定技巧', lambda: tip('https://note.com/reza_fragaria/n/n5e5db476209d',
         '作者分享應試技巧。把適用於自己的做法帶入一次限時測驗，再比較各科用時。'))
    fixed('教材', '國際交流基金《いろどり》入門', 'https://www.irodori.jpf.go.jp/starter/pdf.html',
          'いろどり', '對照入門課本的情境，用原音練習一句，再換成自己的回答。')
    return items, checks
