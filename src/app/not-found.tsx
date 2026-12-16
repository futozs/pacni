import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-4 p-6">
      <h1 className="text-4xl font-bold">Ez az oldal nem létezik.</h1>
      <Link href="/" className="button justify-self-start" prefetch={false}>
        QR-kód készítése
      </Link>
    </main>
  )
}
