export default function SiteNotFound() {
  return (
    <main className="mx-auto grid min-h-[60vh] max-w-md place-items-center px-6 text-center">
      <div>
        <h1 className="font-heading text-3xl text-foreground">Page not found</h1>
        <p className="mt-3 text-sm text-muted-foreground">This page does not exist or is not available right now.</p>
      </div>
    </main>
  );
}
