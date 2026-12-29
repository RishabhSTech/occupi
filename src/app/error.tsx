"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="oc-theme grid min-h-screen place-items-center bg-mist p-6">
      <div className="max-w-md">
        <h1 className="text-3xl sm:text-4xl">This page did not load</h1>
        <p className="mt-3 text-lg">Something failed on our side. Your bookings are not affected by reloading.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={reset} className="btn btn-primary">Try again</button>
          {/* A full load, not a client transition: the app may be in a broken state. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="btn btn-secondary">Go to the home page</a>
        </div>
      </div>
    </main>
  );
}
