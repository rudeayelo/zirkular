import { describe, expect, it } from 'vitest'
import { changePullRequests, describePullRequest, MAX_PULL_REQUESTS, normalizePullRequest } from './links'

describe('normalizePullRequest', () => {
  it('spells the GitHub forms of one pull request the same way', () => {
    const canonical = 'https://github.com/uesteibar/zirkular/pull/12'
    for (const input of [
      canonical,
      '  http://www.GitHub.com/uesteibar/zirkular/pull/12/files?diff=split#top ',
      'https://github.com/uesteibar/zirkular/pull/12/',
    ]) {
      expect(normalizePullRequest(input)).toBe(canonical)
    }
  })

  it('keeps host and path of other links, without fragment and trailing slash', () => {
    expect(normalizePullRequest('HTTPS://GitLab.com/group/sub/proj/-/merge_requests/7/#note_1')).toBe('https://gitlab.com/group/sub/proj/-/merge_requests/7')
    expect(normalizePullRequest('http://git.example.org:3000/o/r/pulls/3')).toBe('http://git.example.org:3000/o/r/pulls/3')
    expect(normalizePullRequest('https://gerrit.example.org/c/x/+/9?tab=1')).toBe('https://gerrit.example.org/c/x/+/9?tab=1')
  })

  it('refuses what is not a pull request link', () => {
    for (const input of [
      '',
      'uesteibar/zirkular#12',
      'ftp://github.com/o/r/pull/1',
      'javascript:alert(1)',
      'https://',
      'https://example.com',
      'https://user:pw@example.com/o/r/pull/1',
      'https://github.com/o/r/issues/12',
      'https://github.com/o/r/pull/abc',
      `https://example.com/${'a'.repeat(500)}`,
    ]) {
      expect(normalizePullRequest(input), input).toBeNull()
    }
  })
})

describe('changePullRequests', () => {
  const a = 'https://github.com/o/r/pull/1'
  const b = 'https://github.com/o/r/pull/2'

  it('removes first, then appends new links once', () => {
    expect(changePullRequests([a], [b, 'https://www.github.com/o/r/pull/2/files'], [])).toEqual([a, b])
    expect(changePullRequests([a, b], [], ['http://github.com/o/r/pull/1'])).toEqual([b])
    expect(changePullRequests([b], [], ['https://github.com/o/r/pull/9'])).toEqual([b])
  })

  it('says null when a link is not valid, and has a ceiling constant the UI shares with the server', () => {
    expect(changePullRequests([], ['nope'], [])).toBeNull()
    expect(MAX_PULL_REQUESTS).toBe(10)
  })
})

describe('describePullRequest', () => {
  it('reads GitHub as owner/repo #n', () => {
    expect(describePullRequest('https://github.com/uesteibar/zirkular/pull/12')).toEqual({
      url: 'https://github.com/uesteibar/zirkular/pull/12',
      github: true,
      label: 'uesteibar/zirkular #12',
    })
  })

  it('reads GitLab and Forgejo style links as host · repo !n', () => {
    expect(describePullRequest('https://gitlab.com/group/sub/repo/-/merge_requests/7').label).toBe('gitlab.com · repo !7')
    expect(describePullRequest('https://git.example.org/me/tool/pulls/3').label).toBe('git.example.org · tool !3')
  })

  it('shows any other link as host and path', () => {
    expect(describePullRequest('https://example.com/review/abc').label).toBe('example.com/review/abc')
  })
})
