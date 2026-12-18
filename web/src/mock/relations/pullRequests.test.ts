import { describe, expect, it } from 'vitest'
import { parsePullRequest } from './pullRequests'

describe('parsePullRequest', () => {
  it('reads a GitHub pull request as owner/repo #n and keeps only the pull request in the link', () => {
    expect(parsePullRequest(' https://github.com/uesteibar/zirkular/pull/12/files?diff=split#top ')).toEqual({
      url: 'https://github.com/uesteibar/zirkular/pull/12',
      host: 'github.com',
      github: true,
      label: 'uesteibar/zirkular #12',
    })
  })

  it('reads GitLab and Forgejo style links as host · repo !n', () => {
    expect(parsePullRequest('https://gitlab.com/group/sub/repo/-/merge_requests/7')).toMatchObject({
      github: false,
      label: 'gitlab.com · repo !7',
    })
    expect(parsePullRequest('https://git.example.org/me/tool/pulls/3')).toMatchObject({
      github: false,
      label: 'git.example.org · tool !3',
    })
  })

  it('shows any other link as it is, without the scheme', () => {
    expect(parsePullRequest('https://example.com/review/abc/')).toMatchObject({
      github: false,
      label: 'example.com/review/abc',
    })
  })

  it('refuses what is not a web link', () => {
    expect(parsePullRequest('')).toBeNull()
    expect(parsePullRequest('not a link')).toBeNull()
    expect(parsePullRequest('javascript:alert(1)')).toBeNull()
  })
})
