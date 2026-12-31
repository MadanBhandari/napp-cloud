Welcome to napp-cloud dashboard app!

[Web](https://napp-cloud.vercel.app/)

# Demo Login

1. Super Admin
admin@nappcloud.local admin123

2. Owner
owner@ghorahimart.local password123

3. Cashier
cashier@ghorahimart.local password123

4. Staff
staff@ghorahimart.local password123


# Getting Started

To run this application:

```bash
npm install
npm run dev
```

# Building For Production

To build this application for production:

```bash
npm run build
```

## Linting & Formatting

This project uses [Biome](https://biomejs.dev/) for linting and formatting. The following scripts are available:


```bash
npm run lint
npm run format
npm run check
```



## Routing

This project uses [TanStack Router](https://tanstack.com/router) with file-based routing. Routes are managed as files in `src/routes`.


## Server Functions

TanStack Start provides server functions that allow you to write server-side code that seamlessly integrates with your client components.

```tsx
import { createServerFn } from '@tanstack/react-start'

const getServerTime = createServerFn({
  method: 'GET',
}).handler(async () => {
  return new Date().toISOString()
})

// Use in a component
function MyComponent() {
  const [time, setTime] = useState('')
  
  useEffect(() => {
    getServerTime().then(setTime)
  }, [])
  
  return <div>Server time: {time}</div>
}
```

## API Routes

You can create API routes by using the `server` property in your route definitions:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

export const Route = createFileRoute('/api/hello')({
  server: {
    handlers: {
      GET: () => json({ message: 'Hello, World!' }),
    },
  },
})
```

## Data Fetching

There are multiple ways to fetch data in your application. You can use TanStack Query to fetch data from a server. But you can also use the `loader` functionality built into TanStack Router to load the data for a route before it's rendered.

For example:

```tsx
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/people')({
  loader: async () => {
    const response = await fetch('https://swapi.dev/api/people')
    return response.json()
  },
  component: PeopleComponent,
})

function PeopleComponent() {
  const data = Route.useLoaderData()
  return (
    <ul>
      {data.results.map((person) => (
        <li key={person.name}>{person.name}</li>
      ))}
    </ul>
  )
}
```

# database setup

Postgressdb with drizzle-orm

Ensure Postgres is up and schema is pushed
docker compose up -d
npx drizzle-kit generate
npx drizzle-kit push

### Run the seed script

npx tsx src/db/seed.ts


## TODOs

---
Protecting the Other Internal Routes
src/routes/businesses/new.tsx: Add beforeLoad: () => requireSuperAdmin().
src/routes/businesses/$businessId/route.tsx: Add beforeLoad: ({ params }) => requireBusinessAccess(params.businessId).
src/routes/index.tsx: In beforeLoad, call getCurrentUser(): if null → redirect to /login; if SUPER_ADMIN → redirect to /businesses; else if businessId → redirect to /businesses/${user.businessId}.
Server functions (src/server/*.ts): Remove the unused drizzle-orm import from businesses/index.tsx above, and inside listBusinesses / createBusiness / updateBusiness / listBusinessInvoices / listBusinessProducts, enforce the same session check on the server so direct RPC calls can't bypass route guards. (Note: eq is only needed in the server-side listBusinesses filter if you scope OWNER queries there.)
---