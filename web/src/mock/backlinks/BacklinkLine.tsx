import { Link } from 'react-router'
import { path } from '../../shell/routes'
import { Icon } from '../../ui/icons'
import { NameLink } from '../../ui/people'
import { abs, rel } from '../../ui/time'
import { MockPill } from '../MockPill'
import type { Backlink } from './backlinks'

const MOCK_ISSUE = 'ZIR-30'

/** "Mentioned in ZIR-30": a line among the activity, not a record: it is worked out from what the browser has loaded. */
export function BacklinkLine({ link }: { link: Backlink }) {
  return (
    <div className="ev ev-backlink">
      <span className="ic">
        <Icon name="link" />
      </span>
      <span className="ev-in">
        <NameLink id={link.actor} /> mentioned this in{' '}
        <Link className="backlink-pill" to={path.issue(link.from)}>
          {link.from}
        </Link>
        <span className="t" data-tip={abs(link.at)}>
          · {rel(link.at)}
        </span>
        <MockPill issue={MOCK_ISSUE} />
      </span>
    </div>
  )
}
