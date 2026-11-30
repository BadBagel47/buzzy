# Buzzy — plan och mål

Uppdaterad 2026-11-30. Aktuell uppgiftsstatus finns i [BACKLOG.md](BACKLOG.md); återstartsinformation finns i [HANDOFF.md](HANDOFF.md).

## Produktmål och ramar

- Mobilen är huvudplattform: en host leder ett quiz och deltagare buzzar från egna enheter. Dator har kompletterande stöd.
- Bygg vidare på det etablerade gränssnittet och dess befintliga färger, typografi, kontroller och animationer. Hostens vyer är ljusa, spelarens spelyta och leaderboard mörka.
- Prioritera tillförlitlig gemensam spelstatus, återanslutning och tydliga besked. En rumskod ska inte ge hostbehörighet.
- Hushålla med Cloudflares gratiskvot, som delas med de andra spelen (adminsidan i network-kit visar förbrukningen). Ingen betalplan är beställd.

## Nuvarande fas

Uppdaterat 2026-11-30. Live på https://buzzy.trythis.one, helt på Cloudflare: Workern `buzzy-rooms` (network-kit) levererar sidorna och rummen, publicerad via grenen `release`. Firebase är borttaget ur koden (#408 G3); Firebase-projektet stängs av användaren efter ett prov (G4). Senaste publicering finns i [HANDOFF.md](HANDOFF.md).

## Närmast

Uppdaterat 2026-11-21. Buzzy har inga spelare ännu; användaren provar själv.

1. Flytten till network-kit (#408) är huvudspåret. network-kit används redan av Bricks, Critical och Vättigt (enligt användaren 2026-11-21). Förberedelsen (#441, #442, #429) och frågebanken utanför rummet (#444) är gjorda 2026-11-21. Flytten är gjord 2026-11-28–30 (G1–G3). Kvar: användarens prov (gärna med skriptade Playtest-prov, #450), att stänga Firebase-projektet (G4), och därefter #410 på network-kit.
2. Fynden från genomgången #415 som gällde Firebase är lösta genom flytten (Firebase är borttaget); kvar är de som gäller sidorna (#417, #418 m.fl.) och rumsserverns fynd från granskningen 2026-11-28 (#458, network-kit B-163).
3. Nya frågetyper (#410) byggs på network-kit.
4. Oberoende av flytten: tillgänglighet (#436–#440) och lägre AI-kostnad (#414).
5. Integritet och gallring (#332, #405) väntar på användarens beslut; gallringen följer med network-kit.

## Inför skarp lansering

- Bekräfta relevanta mobilflöden, tillgänglighet och verklig användning av gratiskvoten. Respektera att #253:s manuella skärmläsarprov är pausat; det har inte gjorts till nytt ovillkorligt lanseringskrav.
- Bestäm vilka som får vara host. Rummets regler säkrar hostens behörighet (ägarnyckeln i webbläsaren); deltagare spelar utan synligt inloggningssteg.
- Gå igenom lagring av spelarnamn, UID, spelhistorik, konton och övergivna rum. Rummet raderas vid bekräftat hostavslut; automatisk gallring av övergivna rum är inte implementerad.
- Prova flödena på `buzzy.trythis.one`, som körs helt på Cloudflare (Workern `buzzy-rooms`). Cloudflare-skydd på domänen ersätter inte rummets regler.
- Kontrollera leverantörsvillkor, relevanta gratisnivåer, personuppgiftsansvar och eventuella tredjepartsbilder före beslut.

Användaren har godkänt #335/#336/#339/#340. Övriga planerade steg följer separata körbesked; inga betalplans- eller regeländringar ingår i detta paket.

## Senare och historik

- #43: individuellt hostgodkännande av varje ny deltagare är uppskjutet och inget krav för första lanseringen.
- #279: större hostredesign är uppskjuten. Senare uttryckliga UI-ändringar är separata beslut.
- #111: den tidigare kodstädningen är avslutad; återstarta den inte.
- Den äldre `BUZZY_NEXT_PHASE_PLAN.md` i `/workspace/buzzy-output` bevaras som historik. Aktuell plan är detta dokument.
