import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <Link to="/" className="mt-4 inline-block text-sm text-blue-600 hover:underline">
        Back to dashboard
      </Link>
    </section>
  )
}
