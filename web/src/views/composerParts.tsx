import { Icon } from '../ui/icons'

export const SendButton = ({ disabled, onSend }: { disabled: boolean; onSend: () => void }) => (
  <button type="button" className="send" disabled={disabled} onClick={onSend} aria-label="Send comment" data-tip="Send · ⌘↵">
    <Icon name="arrow-up" />
  </button>
)
