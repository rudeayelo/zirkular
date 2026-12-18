import { Icon } from '../ui/icons'

export const SendButton = ({ disabled, onSend }: { disabled: boolean; onSend: () => void }) => (
  // The tip sits on a wrapper: a disabled button takes no hover, and the shortcut is worth knowing before there is text.
  <span className="send-wrap" data-tip="Send ⌘↵">
    <button type="button" className="send" disabled={disabled} onClick={onSend} aria-label="Send comment">
      <Icon name="arrow-up" />
    </button>
  </span>
)
