// 「今日詞語」採用修訂版赫本式羅馬字。以詞卡提供的讀音為準，保留 ii、ei。
// 這不是整句斷詞器。助詞、詞界和不同讀音的漢字，依教材中的詞組處理。
;(() => {
  const kana = Object.create(null)
  for (const [row, sounds] of [
    ['あいうえお', 'a i u e o'], ['かきくけこ', 'ka ki ku ke ko'],
    ['さしすせそ', 'sa shi su se so'], ['たちつてと', 'ta chi tsu te to'],
    ['なにぬねの', 'na ni nu ne no'], ['はひふへほ', 'ha hi fu he ho'],
    ['まみむめも', 'ma mi mu me mo'], ['やゆよ', 'ya yu yo'],
    ['らりるれろ', 'ra ri ru re ro'], ['わをん', 'wa o n'],
    ['がぎぐげご', 'ga gi gu ge go'], ['ざじずぜぞ', 'za ji zu ze zo'],
    ['だぢづでど', 'da ji zu de do'], ['ばびぶべぼ', 'ba bi bu be bo'],
    ['ぱぴぷぺぽ', 'pa pi pu pe po'], ['ゔ', 'vu']
  ]) {
    const parts = sounds.split(' ')
    Array.from(row).forEach((char, i) => { kana[char] = parts[i] })
  }
  for (const [start, stem] of Object.entries({
    き:'ky', ぎ:'gy', し:'sh', じ:'j', ち:'ch', ぢ:'j', に:'ny',
    ひ:'hy', び:'by', ぴ:'py', み:'my', り:'ry'
  })) {
    kana[start+'ゃ'] = stem+'a'
    kana[start+'ゅ'] = stem+'u'
    kana[start+'ょ'] = stem+'o'
  }
  Object.assign(kana, {
    'ふぁ':'fa','ふぃ':'fi','ふぇ':'fe','ふぉ':'fo','てぃ':'ti','でぃ':'di',
    'しぇ':'she','じぇ':'je','ちぇ':'che','うぃ':'wi','うぇ':'we','うぉ':'wo'
  })
  // 在詞界分開讀，避免把「迷う」「誘う」的動詞語尾誤作長音。
  const phrases = {
    'おはようございます':'おはよう ございます', 'こんにちは':'こんにちわ', 'こんばんは':'こんばんわ',
    'ありがとうございます':'ありがとう ございます', 'おめでとうございます':'おめでとう ございます',
    'しつれいします':'しつれい します', 'おさきにしつれいします':'おさき に しつれい します',
    'おつかれさまでした':'おつかれさま でした', 'おとしましたよ':'おとしました よ',
    'もういちど':'もう いちど', 'すんでいます':'すんで います', 'ここで':'ここ で',
    'ていくあうとで':'ていくあうと で', 'あとで':'あと で', 'すぐに':'すぐ に',
    'でんわします':'でんわ します', 'べんきょうします':'べんきょう します',
    'やすみのひ':'やすみ の ひ', 'ひとりで':'ひとり で', 'いっしょに':'いっしょ に',
    'いちじかんはん':'いちじかん はん', 'うんどうします':'うんどう します',
    'りょこうします':'りょこう します', 'もうすぐ':'もう すぐ',
    'にほんごがっこう':'にほんご がっこう', 'みちにまよう':'みち に まよ|う',
    'もっていく':'もって いく', 'やすみをとる':'やすみ を とる',
    'おじゃまします':'おじゃま します', 'せがたかい':'せ が たかい',
    'たちいりきんし':'たちいり きんし', 'さそう':'さそ|う', 'みずうみ':'みず|うみ', 'ばあい':'ば|あい'
  }
  const long = {a:'ā', i:'ī', u:'ū', e:'ē', o:'ō'}
  function convert(text) {
    let output = '', double = false
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]
      if (ch === 'っ') { double = true; continue }
      if (ch === 'ん') {
        output += /[あいうえおやゆよ]/.test(text[i+1] || '') ? "n'" : 'n'
        continue
      }
      const previous = output.slice(-1)
      if ((ch === 'ー' && long[previous]) || (ch === 'う' && /[ou]/.test(previous)) ||
          (ch === 'お' && previous === 'o') || (ch === 'あ' && previous === 'a')) {
        output = output.slice(0,-1) + long[previous]
        continue
      }
      const pair = i+1 < text.length && kana[text.slice(i,i+2)]
      if (pair) i++
      const sound = pair || kana[ch] || ch
      if (double) output += sound.startsWith('ch') ? 't' : sound[0]
      double = false
      output += sound
    }
    return output
  }
  // 當讀音欄缺漏或誤放了數字、漢字，優先找回教材裡同一個詞的假名。
  const isKana = value => typeof value === 'string' && /^[ぁ-ゖァ-ヶー、。！？\s]+$/.test(value)
  function lookup(word) {
    for (const [i, lesson] of (window.IRODORI || []).entries()) {
      const rows = [...lesson.pairs, ...(window.EXTRA?.[i] || [])]
      const match = rows.find(p => p[0] === word && isKana(p[2]))
      if (match) return match[2]
    }
    return isKana(word) ? word : ''
  }
  window.romaji = (reading, word = '') => {
    const raw = (isKana(reading) ? reading : lookup(word || reading)).normalize('NFKC').trim()
      .replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 96))
    const text = Object.prototype.hasOwnProperty.call(phrases, raw) ? phrases[raw] : raw
      .replace(/(.+)(ください|する)$/, '$1 $2')
    const result = text.replace(/、/g, ', ').replace(/。/g, '.')
      .replace(/(^| )は(?= |$)/g, '$1わ').replace(/(^| )へ(?= |$)/g, '$1え')
      .split('|').map(convert).join('')
    return result.charAt(0).toUpperCase() + result.slice(1)
  }
})()
