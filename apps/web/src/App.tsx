import { useStore } from './data/store'
import { TopBar } from './components/TopBar'
import { Toast } from './components/ui'
import { useT } from './lib/i18n'
import { useRoute } from './lib/router'
import { Inbox } from './screens/Inbox'
import { Review } from './screens/Review'

export default function App() {
  const route = useRoute()
  const { person } = useStore()
  const t = useT()

  return (
    <div className="min-h-dvh">
      <TopBar />
      {person.role !== 'ORDER_DESK' ? (
        <main className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6">
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">{t.roleScreensNext(t.role[person.role])}</h1>
          <p className="mt-2 max-w-prose text-ink-2">{t.roleScreensBody}</p>
        </main>
      ) : route.name === 'review' ? (
        <Review orderId={route.orderId} />
      ) : (
        <Inbox />
      )}
      <Toast />
    </div>
  )
}
