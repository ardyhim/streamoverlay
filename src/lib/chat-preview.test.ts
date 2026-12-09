import { describe, expect, it } from 'vitest'
import { chatPreviewHtml } from './chat-preview.ts'

describe('chatPreviewHtml', () => {
  const html = chatPreviewHtml('.foo { color: red; }', 'Droplets')

  it('menyisipkan stylesheet tema setelah CSS dasar', () => {
    expect(html).toContain('<style>.foo { color: red; }</style>')
    expect(html).toContain('yt-live-chat-text-message-renderer { display: flex')
  })

  it('memuat markup role yang diwajibkan AGENTS.md', () => {
    expect(html).toContain('author-type="moderator"')
    expect(html).toContain('author-type="owner"')
    expect(html).toContain('is-member=""')
    expect(html).toContain('is-highlighted')
  })

  it('memuat notifikasi membership dan Super Chat', () => {
    expect(html).toContain('<yt-live-chat-membership-item-renderer>')
    expect(html).toContain('<yt-live-chat-paid-message-renderer>')
    expect(html).toContain('id="purchase-amount"')
  })

  it('memuat header dan komposer agar tema bisa menguji penyembunyiannya', () => {
    expect(html).toContain('<yt-live-chat-header-renderer>')
    expect(html).toContain('<yt-live-chat-message-input-renderer>')
  })

  it('memakai latar transparan seperti browser source OBS', () => {
    expect(html).toContain('background: transparent;')
  })

  it('meng-escape penutup style di dalam CSS tema', () => {
    const injected = chatPreviewHtml('body::after { content: "</style><script>alert(1)</script>"; }', 'X')
    expect(injected).toContain('content: "<\\/style><script>alert(1)</script>";')
    expect(injected.match(/<\/style>/g)).toHaveLength(2)
  })

  it('menyertakan nama tema di judul dokumen', () => {
    expect(html).toContain('<title>Live chat preview — Droplets</title>')
  })
})
