---

name: uj-adattipus
description: Új QR-adattípus (például Telegram, Pix, MeCard) hozzáadása a Pacnihoz. Akkor használd, ha új gomb vagy űrlap kell a típusválasztóba, vagy egy meglévő formátuma változik.
---

# Új adattípus

1. **Keresd meg a hivatalos specifikációt.** Ha nincs, a ZXing Barcode Contents wiki a mérvadó. Emlékezetből ne írj formátumot.
2. **Írd meg a tesztet a `tests/payloads.test.ts`-ben**, fölötte a specifikáció linkjével:
   - pontos kimenet egy teljes kitöltésre,
   - elválasztó jel, sortörés és visszaperjel a mezőkben (nem törhet ki a mezőből),
   - hibás adatra `FieldError` a jó mezőnévvel,
   - egy sor a `samples` tömbben, ez végzi a visszaolvasást.
3. **Vedd fel a típust** a `src/core/payloads/` megfelelő fájljába, és sorold fel az `index.ts`-ben.
   - `sensitive: true`, ha jelszó, kulcs vagy bankszámla van benne: ilyenkor alapból nem kerül az előzményekbe.
   - `plain: true` és `encoding`, ha a szabvány előírja a hibajavítást vagy a méretet.
   - A feliratokat egy tízéves is értse. Magyarázó szöveg nem kell, a placeholder mutassa meg, mit kell beírni. „Kód” önmagában sehol, csak „QR-kód”.
   - Adj neki ikont a `src/components/TypePicker.tsx` `ICONS` listájában.
4. **Felismerés**: ha a formátumnak van egyértelmű előtagja, tedd a `src/core/detect.ts` `READY` listájába, és a `tests/detect.test.ts`-be egy sort.
5. Az `e2e/pacni.spec.ts` a típusok számát is ellenőrzi, növeld meg.
6. `bun run ci`, aztán olvasd be a kódot egy iPhone-nal és egy Androiddal. Ha nincs kéznél telefon, mondd meg, hogy ez kimaradt.
