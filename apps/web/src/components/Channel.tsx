import { ArrowLeftRight, Image, Mail, MessageSquareText, ShoppingCart } from 'lucide-react'
import type { SourceMessage } from '../data/demo'
import { useT } from '../lib/i18n'

export function channelOf(source: SourceMessage) {
  switch (source.kind) {
    case 'sms':
      return { Icon: MessageSquareText, key: 'sms' as const }
    case 'email':
      return { Icon: Mail, key: 'email' as const }
    case 'photo':
      return { Icon: Image, key: 'photo' as const }
    case 'structured':
      return source.system === 'Webshop'
        ? { Icon: ShoppingCart, key: 'webshop' as const }
        : { Icon: ArrowLeftRight, key: 'edi' as const }
  }
}

export function ChannelLabel({ source }: { source: SourceMessage }) {
  const t = useT()
  const { Icon, key } = channelOf(source)
  return (
    <span className="inline-flex items-center gap-2 text-ink-2">
      <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
      {t.channel[key]}
    </span>
  )
}
