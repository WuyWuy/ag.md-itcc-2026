import { useStore } from './data/store'
import { TopBar } from './components/TopBar'
import { Toast } from './components/ui'
import { useRoute } from './lib/router'
import { Inbox } from './screens/Inbox'
import { Loading, LoadList } from './screens/Load'
import { Overview } from './screens/Overview'
import { Picking, PickList } from './screens/Pick'
import { Review } from './screens/Review'
import { Timeline } from './screens/Timeline'

export default function App() {
  const route = useRoute()
  const { person } = useStore()

  // The acting person's role decides which screens exist: every write is logged under that person's name.
  const screen = () => {
    if (person.role === 'SUPERVISOR') return route.name === 'timeline' ? <Timeline orderId={route.orderId} /> : <Overview />
    if (person.role === 'PICKER') return route.name === 'picking' ? <Picking orderId={route.orderId} /> : <PickList />
    if (person.role === 'ORDER_DESK') return route.name === 'review' ? <Review orderId={route.orderId} /> : <Inbox />
    return route.name === 'loading' ? <Loading orderId={route.orderId} /> : <LoadList />
  }

  return (
    <div className="min-h-dvh">
      <TopBar />
      {screen()}
      <Toast />
    </div>
  )
}
