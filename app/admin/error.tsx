'use client'

import { Button } from '@/components/ui/button'

/** Shown instead of a page that failed. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">This page could not be shown</h1>
      <p className="max-w-md text-muted-foreground">Nothing was lost on the server. Try again. If it keeps happening, tell your developer{error.digest ? ` this code: ${error.digest}` : ' what you were doing'}.</p>
      <div className="flex gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button variant="outline" asChild><a href="/admin/dashboard">Go to the dashboard</a></Button>
      </div>
    </div>
  )
}
