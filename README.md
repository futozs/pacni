<p align="center"><img src="public/icon.svg" width="96" height="96" alt=""></p>

# Pacni

Ingyenes QR-kód- és vonalkód-készítő: [qr.futozs.hu](https://qr.futozs.hu). Nincs regisztráció, fizetés, reklám és követés.

![A Pacni képernyője: balra a beviteli mező, jobbra egy tintafolton a kész QR-kód](docs/kepernyo.png)

## Miért más

A legtöbb „ingyenes” oldal nem a te linkedet teszi a QR-kódba, hanem a sajátját, ami továbbirányít. Így számolják, ki olvasta be, és így tudják kikapcsolni, ha nem fizetsz. A Pacni magát az adatot teszi bele, ezért nincs mit kikapcsolni.

- **Az adat a gépeden marad.** Egyetlen kivétel a Módosítható típus, ami attól módosítható, hogy a célja a szerveren van.
- **Letöltés előtt visszaolvassa a QR-kódot**, gyenge kamerát utánozva is.
- **Szól, ha a linked követ**: ha rövidítőn megy át, vagy `utm_` és `fbclid` van benne.
- **Internet nélkül is működik**, ha egyszer már megnyitottad.

## Mit tud

|              |                                                                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tartalom     | link, szöveg, Wi-Fi, névjegy, esemény, hely, email, SMS, hívás, WhatsApp, 13 közösségi oldal, több link egy oldalon, jelszavas üzenet, euróutalás (EPC), Bitcoin, GS1 Digital Link, 2FA, kis fájl |
| Módosítható  | nyomtatás után is átírható vagy kikapcsolható cél, fiók és beolvasásszámlálás nélkül                                                                                                              |
| Vonalkód     | EAN-13, EAN-8, UPC-A, ITF-14 a GS1 General Specifications 26.0 méreteivel és ellenőrző számmal                                                                                                    |
| Stílus       | 10 pontforma, 5 sarokforma, színátmenet, logó, emoji, 5 keret, 8 kész minta, saját stílusok mentése                                                                                               |
| Letöltés     | PNG, JPG, WebP, SVG, PDF, EPS, vágólap, nyomtatás                                                                                                                                                 |
| Tömeggyártás | lista, CSV vagy sorszámozás, darabkorlát nélkül; ZIP vagy nyomtatható A4-es ív                                                                                                                    |
| Beolvasás    | kamerával, képből vagy vágólapról                                                                                                                                                                 |

Egy QR-kódba legfeljebb 2953 bájt fér. Bolti vonalkódhoz a számot a GS1 Magyarország adja ki, azt a Pacni nem tudja pótolni.

## Futtatás

```bash
bun install
bun run dev
```

A `bun run build && bun run start` az éles változatot indítja, memóriában futó Postgresszel. Élesben a Vercel szolgálja ki a statikus oldalt, az `api/links.ts` pedig a Módosítható típust. Ehhez egy Postgres kell a `DATABASE_URL` változóban, nélküle csak ez a típus nem működik.

A fejlesztés szabályai az [AGENTS.md](AGENTS.md) és a [CONTRIBUTING.md](CONTRIBUTING.md) fájlban vannak.

## English

Pacni is a free QR code and barcode generator with a Hungarian interface. Codes are static and made in the browser, so they never expire and cannot be tracked. The optional editable type stores only its target link on the server. Every code is decoded again before download. MIT licensed.
