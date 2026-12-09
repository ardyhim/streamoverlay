/**
 * Markup YouTube live chat tiruan untuk mempratinjau stylesheet tema
 * tanpa membuka OBS. Mencakup pesan biasa, member, member highlighted,
 * moderator, owner, Super Chat, dan notifikasi membership.
 */

function chatAvatar(initials: string, bg: string, fg: string): string {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    '<rect width="64" height="64" fill="' + bg + '"/>' +
    '<text x="32" y="43" text-anchor="middle" font-family="monospace" ' +
    'font-size="28" font-weight="700" fill="' + fg + '">' + initials + '</text></svg>'
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}

interface Author {
  avatar: string
  name: string
  member?: boolean
  badges?: string
}

function authorPhoto(avatar: string): string {
  return '<yt-img-shadow id="author-photo"><img src="' + avatar + '" alt="" /></yt-img-shadow>'
}

function authorChip(opts: Author): string {
  return (
    '<yt-live-chat-author-chip' + (opts.member ? ' is-member=""' : '') + '>' +
    '<span id="author-name">' + opts.name + '</span>' +
    (opts.badges ? '<span id="chip-badges">' + opts.badges + '</span>' : '') +
    '</yt-live-chat-author-chip>'
  )
}

interface TextMessage extends Author {
  message: string
  time: string
  authorType?: 'moderator' | 'owner'
  highlighted?: boolean
}

function textMessage(opts: TextMessage): string {
  const attrs: string[] = []
  if (opts.authorType) attrs.push(' author-type="' + opts.authorType + '"')
  if (opts.highlighted) attrs.push(' is-highlighted')
  return (
    '<yt-live-chat-text-message-renderer' + attrs.join('') + '>' +
    authorPhoto(opts.avatar) +
    '<div id="content">' +
    authorChip(opts) +
    '<span id="message">' + opts.message + '</span>' +
    '<span id="timestamp">' + opts.time + '</span>' +
    '</div>' +
    '</yt-live-chat-text-message-renderer>'
  )
}

function membershipMessage(opts: { avatar: string; name: string; primary: string; subtext: string; message: string }): string {
  return (
    '<yt-live-chat-membership-item-renderer>' +
    '<div id="card">' +
    '<div id="header">' +
    authorPhoto(opts.avatar) +
    authorChip({ avatar: opts.avatar, name: opts.name }) +
    '<div id="header-primary-text">' + opts.primary + '</div>' +
    '<div id="header-subtext">' + opts.subtext + '</div>' +
    '</div>' +
    '<div id="content"><span id="message">' + opts.message + '</span></div>' +
    '</div>' +
    '</yt-live-chat-membership-item-renderer>'
  )
}

function paidMessage(opts: { avatar: string; name: string; amount: string; message: string }): string {
  return (
    '<yt-live-chat-paid-message-renderer>' +
    '<div id="card">' +
    '<div id="header">' +
    authorPhoto(opts.avatar) +
    authorChip({ avatar: opts.avatar, name: opts.name }) +
    '<div id="purchase-amount-column">' +
    '<span id="purchase-amount">' + opts.amount + '</span>' +
    '</div>' +
    '</div>' +
    '<div id="content"><span id="message">' + opts.message + '</span></div>' +
    '</div>' +
    '</yt-live-chat-paid-message-renderer>'
  )
}

/** CSS dasar yang menyamai struktur YouTube, supaya stylesheet tema tidak perlu menebak layout. */
const PREVIEW_BASE_CSS = `
html, body { margin: 0; padding: 0; background: transparent; }
body { padding: 6px 0; }
yt-live-chat-app, yt-live-chat-renderer { display: block; }
yt-live-chat-text-message-renderer { display: flex; align-items: flex-start; gap: 8px; padding: 6px 8px; margin: 0 0 6px; }
yt-live-chat-text-message-renderer #author-photo { display: block; width: 24px; height: 24px; flex: 0 0 24px; border-radius: 50%; overflow: hidden; }
yt-live-chat-text-message-renderer #content { flex: 1 1 auto; min-width: 0; }
yt-live-chat-author-chip { display: inline-block; margin-right: 6px; }
#chip-badges { display: inline-block; margin-left: 4px; vertical-align: middle; }
#chip-badges .badge { display: inline-block; padding: 1px 5px; border: 1px solid currentColor; border-radius: 2px; font-size: 9px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.75; }
#timestamp { display: none; }
#message { word-wrap: break-word; }
yt-live-chat-membership-item-renderer,
yt-live-chat-paid-message-renderer { display: block; padding: 8px; margin: 0 0 8px; }
yt-live-chat-membership-item-renderer #header,
yt-live-chat-paid-message-renderer #header { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
yt-live-chat-membership-item-renderer #author-photo,
yt-live-chat-paid-message-renderer #author-photo { display: block; width: 24px; height: 24px; flex: 0 0 24px; border-radius: 50%; overflow: hidden; }
yt-live-chat-membership-item-renderer #author-photo img,
yt-live-chat-paid-message-renderer #author-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
yt-live-chat-paid-message-renderer #purchase-amount-column { margin-left: auto; }
#header-primary-text, #header-subtext { width: 100%; }
`.trim()

export function chatPreviewHtml(css: string, themeId: string): string {
  const avatar = {
    dita: chatAvatar('DA', '#e7d8b8', '#1b1a17'),
    rafi: chatAvatar('RM', '#c8d8e8', '#14181f'),
    nadia: chatAvatar('NA', '#e8c8c8', '#201414'),
    mod: chatAvatar('MZ', '#cfd8c8', '#161a14'),
    owner: chatAvatar('JB', '#d8c8e8', '#1a1420')
  }

  const memberBadge = '<span class="badge">Member (3 bulan)</span>'

  const messages = [
    textMessage({
      avatar: avatar.dita,
      name: 'dita_aprilia',
      message: 'selamat malam semuanya, akhirnya bisa mampir lagi',
      time: '10:21'
    }),
    textMessage({
      avatar: avatar.rafi,
      name: 'Rafi Maulana',
      member: true,
      badges: memberBadge,
      message: 'scene barunya rapi banget, palet warnanya enak dilihat',
      time: '10:21'
    }),
    membershipMessage({
      avatar: avatar.nadia,
      name: 'Nadia',
      primary: 'Member baru',
      subtext: 'Member (3 bulan)',
      message: 'siap nemenin tiap malam minggu'
    }),
    textMessage({
      avatar: avatar.mod,
      name: 'mod_zen',
      authorType: 'moderator',
      message: 'link sosial media ada di deskripsi ya, jangan lupa follow',
      time: '10:22'
    }),
    textMessage({
      avatar: avatar.nadia,
      name: 'Nadia',
      member: true,
      highlighted: true,
      badges: memberBadge,
      message: 'momen tadi tolong di-clip dong bang, keren banget',
      time: '10:23'
    }),
    paidMessage({
      avatar: avatar.rafi,
      name: 'Rafi Maulana',
      amount: 'Rp50.000',
      message: 'buat kopi dulu bang, semangat streamingnya!'
    }),
    textMessage({
      avatar: avatar.owner,
      name: 'JadenBahtera',
      authorType: 'owner',
      message: 'makasih semua yang sudah nemenin dari awal, kita mulai sebentar lagi',
      time: '10:24'
    }),
    textMessage({
      avatar: avatar.dita,
      name: 'dita_aprilia',
      message: 'sudah standby di sofa, bawa cemilan juga',
      time: '10:24'
    })
  ].join('')

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Live chat preview — ${themeId}</title>
<style>${PREVIEW_BASE_CSS}</style>
<style>${css.replace(/<\/style/gi, '<\\/style')}</style>
</head>
<body>
<yt-live-chat-app>
<yt-live-chat-renderer>
<yt-live-chat-header-renderer>
<div id="header"><div id="contents"><span id="title">Live chat</span></div></div>
</yt-live-chat-header-renderer>
<div id="chat-messages">
<yt-live-chat-item-list-renderer id="item-list">
<div id="item-scroller">
<div id="items" class="yt-live-chat-item-list-renderer">
<div id="item-offset">
<div id="contents">${messages}</div>
</div>
</div>
</div>
</yt-live-chat-item-list-renderer>
</div>
<yt-live-chat-message-input-renderer>
<div id="input"><span>Chat sebagai penonton</span></div>
</yt-live-chat-message-input-renderer>
</yt-live-chat-renderer>
</yt-live-chat-app>
</body>
</html>`
}
