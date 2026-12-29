// A cached page can still discover a release. Never run a stale game module
// while checking, and keep the camera request inside its original tap handler.
const release = document.documentElement.dataset.release
const marker = /[?&]_ace_refresh=\d+$/
const redirected = marker.test(location.search)
if (redirected) {
  const clean = location.pathname + location.search.replace(marker, '') + location.hash
  history.replaceState(history.state, '', clean)
}

function refresh() {
  const url = new URL(location.href)
  url.search += (url.search ? '&' : '?') + '_ace_refresh=' + Date.now()
  location.replace(url)
}

const stage = document.getElementById('stage')
const panel = document.getElementById('update')
const status = document.getElementById('updateStatus')
const retry = document.getElementById('retryUpdate')
retry.onclick = refresh
let checking = false
let started = false

async function check(allowRefresh) {
  if (checking) return
  checking = true
  stage.inert = true
  status.textContent = '正在確認遊戲版本…'
  retry.hidden = true
  const slow = setTimeout(() => { panel.hidden = false }, 500)
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 6000)
  try {
    // Bypass both the browser cache and the Pages edge cache for just 17 bytes.
    const response = await fetch('./version.txt?t=' + Date.now(), {
      cache: 'no-store', signal: abort.signal
    })
    const latest = (await response.text()).trim()
    if (!response.ok || !/^[0-9a-f]{16}$/.test(latest)) throw Error('Invalid release')
    if (latest !== release) {
      // If an edge still serves mismatched files, never loop between releases.
      if (allowRefresh) return refresh()
      throw Error('Release not available yet')
    }
    if (!started) {
      await import('./game.js?v=f3eff6ddac9d95dc')
      started = true
    }
    panel.hidden = true
    stage.inert = false
  } catch (error) {
    console.warn('AR startup', error)
    status.textContent = '無法載入最新版本，請檢查網路連線後再試。'
    retry.hidden = false
    panel.hidden = false
  } finally {
    clearTimeout(slow)
    clearTimeout(timer)
    checking = false
  }
}

check(!redirected)
window.addEventListener('pageshow', event => {
  if (event.persisted) check(true)
})

// Safari may resume an idle tab without a navigation or a pageshow event.
// Never reload an active camera session or interrupt a card selection.
document.addEventListener('visibilitychange', () => {
  const idle = ['entry', 'home'].includes(document.body.dataset.mode)
  if (document.visibilityState === 'visible' && started && idle && !document.querySelector('dialog[open]')) {
    check(true)
  }
})
