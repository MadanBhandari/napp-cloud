import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/businesses/')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/businesses/"!</div>
}
