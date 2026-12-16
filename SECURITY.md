# Biztonsági szabályzat

**Ne nyiss nyilvános issue-t** biztonsági hibához. Használd a GitHub privát bejelentését: [sebezhetőség bejelentése](https://github.com/futozs/pacni/security/advisories/new). Írd le a hibát, a reprodukálás lépéseit és a böngésződet. Valódi jelszót vagy bankszámlaszámot ne küldj.

Különösen érdekel minden, ami megsérti ezeket:

- a beírt adat elhagyja a böngészőt (a Módosítható típus célján kívül),
- valaki a szerkesztőkulcs nélkül átír, kikapcsol vagy kilistáz egy módosítható linket,
- a QR-kódba más kerül, mint amit a felhasználó beírt,
- egy felirat, logó vagy visszatöltött előzményfájl programot futtat.

A szerver egy módosítható QR-kódról ennyit tárol: rövid azonosító, cél, be van-e kapcsolva, a kulcs SHA-256 lenyomata és két időpont. A beolvasásokat nem naplózza és nem számolja. Az IP-cím kulcsolt lenyomata egy percig él, a túl sok kérés ellen.

To report a vulnerability, use [GitHub private vulnerability reporting](https://github.com/futozs/pacni/security/advisories/new). Please do not open a public issue.
