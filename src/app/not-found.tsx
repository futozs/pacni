import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-4 p-6">
      <h1 className="text-4xl font-bold">Itt nincs semmi.</h1>
      <p>Ez az oldal nem létezik, de QR-kódot attól még tudsz csinálni.</p>
      <Link href="/" className="button justify-self-start" prefetch={false}>
        Vissza a kódkészítőhöz
      </Link>
    </main>
  )
}
