import { Link } from 'react-router'
import type { Mention } from '../../replica/types'
import { path } from '../../shell/routes'
import { Icon } from '../../ui/icons'
import { NameLink } from '../../ui/people'
import { abs, rel } from '../../ui/time'

/** "Someone mentioned this in ZIR-30": a line among the activity, from the server's mention index. */
export function MentionLine({ mention }: { mention: Mention }) {
  return (
    <div className="ev ev-backlink">
      <span className="ic">
        <Icon name="link" />
      </span>
      <span className="ev-in">
        <NameLink id={mention.actor} /> mentioned this in{' '}
        <Link className="backlink-pill" to={path.issue(mention.from)}>
          {mention.from}
        </Link>
        <span className="t" data-tip={abs(mention.at)}>
          · {rel(mention.at)}
        </span>
      </span>
    </div>
  )
}
