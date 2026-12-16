<p align="center"><img src="public/icon.svg" width="96" height="96" alt=""></p>

# Pacni

Ingyenes QR-kód-készítő. Beírsz bármit, QR-kód lesz belőle, letöltöd, és örökké működik. Nincs regisztráció, fizetés, reklám, követés és lejárat.

![A Pacni képernyője: balra a beviteli mező, jobbra egy tintafolton a kész QR-kód](docs/kepernyo.png)

## Miért más

A legtöbb „ingyenes” oldal nem a te linkedet teszi a kódba, hanem a sajátját, ami továbbirányít. Így számolják, ki olvasta be, és így tudják kikapcsolni, ha nem fizetsz. A Pacni magát az adatot teszi a kódba, ezért nincs mit kikapcsolni.

- **Semmi nem hagyja el a gépedet.** Nincs szerver. A böngésző biztonsági szabálya (`connect-src 'none'`) tiltja is, hogy az oldal bárhová adatot küldjön.
- **Letöltés előtt visszaolvassa a kódot**, gyenge kamerát utánozva is. Olvashatatlan stílust nem enged letölteni.
- **Szól, ha a linked követ téged**: ha rövidítőn megy át, vagy `utm_` és `fbclid` követőkód van benne.
- **Internet nélkül is működik**, ha egyszer már megnyitottad.

## Mit tud

|            |                                                                                                                                               |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Adat       | link, szöveg, Wi-Fi, névjegy, esemény, hely, email, SMS, hívás, WhatsApp, euróutalás (EPC), Bitcoin, kétlépcsős kód, nyers bájtok és kis fájl |
| Stílus     | 7 pontforma, 4 sarokforma, színátmenet, logó, emoji, keret felirattal, 8 kész minta                                                           |
| Letöltés   | PNG, SVG, PDF, JPG, WebP, vágólap, nyomtatás, 500 kód egyszerre ZIP-ben                                                                       |
| Előzmények | a böngésződben, rögzítéssel és fájlba mentéssel; jelszó csak külön kérésre kerül bele                                                         |

Egy QR-kódba legfeljebb 2953 bájt fér, ezért nagyobb képhez vagy PDF-hez csak a linkjéből lehet kódot csinálni.

## Futtatás

```bash
bun install
bun run dev
```

A `bun run build` sima statikus fájlokat tesz az `out/` mappába. Ezt bármilyen tárhely kiszolgálja, élesben nem fut Node. A biztonsági fejlécek az `out/_headers` fájlban vannak, ezt a Cloudflare magától érti, máshol a tárhely beállításába kell átvenni.

A fejlesztés szabályai az [AGENTS.md](AGENTS.md) és a [CONTRIBUTING.md](CONTRIBUTING.md) fájlban vannak.

## English

Pacni is a free QR code generator with a Hungarian interface. It runs entirely in the browser and only makes static codes, so they never expire and cannot be tracked. Every code is decoded again before download. MIT licensed.
