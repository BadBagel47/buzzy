# Buzzy — läs först vid fortsatt arbete

Uppdaterad 2026-12-23. Läs därefter [arbetssättet](WORKING_AGREEMENTS.md), [planen](PLAN.md) och relevanta ID:n i [backloggen](BACKLOG.md). Senare användarinstruktioner har företräde. Äldre dokument som säger “senaste” kan beskriva tidigare faser.

## Agentregler och inventering

- Agentregler: v1.18 (2026-12-16), https://raw.githubusercontent.com/BadBagel47/agent-rules/main/AGENTS.md . Anpassat till v1.18 2026-12-20 (från v1.6). Nytt sedan v1.6 som påverkar arbetet: svarsformatet (inga hashar, filnamn eller mätvärden i chatten, rapport på högst cirka tio rader, frågor med Q-etiketter, direktlänk och kodblock i manuella steg, slå upp värden själv), körförslag med motivering, modell och nivå per grupp och högst fem frågor, delad infrastruktur via trythis-infra och delad design via trythis-design, kort säkerhetsgenomgång före publicering av ändringar som rör nycklar, åtkomst eller användardata, säkerhetslarm läses vid start, sparsamt med tokens, samt WEB.md (webbgrunder) för webbprojekt.
- Säkerhetsinställningar (kontrollerat 2026-12-20): Dependabot-larm och säkerhetsuppdateringar, hemlighetsskanning med push-skydd och CodeQL (standarduppsättning, repot är publikt) är på. Agenten kan inte läsa larmen själv (GitHubs API för larmen är spärrat i molnsessionen); larmen förmedlas av ägaren eller trythis-infra.
- Inventory: 2026-11-13
- Projektspråk: engelska i produkttexten (host, spelare, viewer). Dokument på svenska, kod och commits på engelska.
- Publiceringsmetod: Cloudflare-Workern `buzzy-rooms` via push till `release` (se Publicering och åtkomst; Firebase Hosting fram till 2026-11-28). Push till `main` publicerar inte.
- Grenar: `main`, `release` (spegel av `main` för publicering) och `restore/fore-cloudflare` (återställningspunkt före #408), alla avsiktligt kvar. Taggarna `fore-viewer` och `fore-g3` (före Firebase togs bort) är återställningspunkter. Inga öppna PR:er eller Issues.
- Känslig information (kontrollerat 2026-11-13, alla grenar och hela historiken): Firebase-webbnyckeln finns i historiken (koden togs bort 2026-11-30) och är offentlig av design. `sk-ant-api03-localtestkey…` i proven är en påhittad testnyckel. Hostens frågor och svar lagras i rummet (`room.store`) och i hostens webbläsare och skickas aldrig till spelare eller viewer. Demofrågornas svar (#388) finns i källkoden, men de är bara exempel. `.gitignore` täcker `.env`.
- Verktygsläge 2026-11-18, Claude-molnsession: push till `main`, `release` och andra grenar fungerar, `gh` läser via REST (GraphQL och skrivning via API är spärrat), taggar kan inte pushas direkt; de skapas via arbetsflödet `create-tags.yml`.
- Verktygsläge 2026-11-21: agenten kan inte läsa privata utkast till säkerhetsrapporter i repot (listan returneras tom). Säkerhetsgenomgången från #415 ligger där; användaren klistrar in den vid behov.
- Engångsåtgärder: klara: publicering via `release` (#385), `.claude/settings.json` (lagt in av användaren) och taggar via arbetsflöde (2026-11-18, se Återställningspunkt). Möjlig framtida: databas- och Auth-behörighet för tjänstekontot, för gallring (#332, alternativ A).

### Beslut

- 2026-11-13: ID-formatet `#NNN` behålls (anpassningsplanens punkt 3.1). Det avviker från agentreglernas B-/F-/D-NNN. Regeltexten finns i [AGENTS.md](../AGENTS.md).
- 2026-11-13: anpassningen till agentreglerna v1.5 är genomförd (punkterna 1–4).
- 2026-12-20: anpassningen till v1.18 är gjord i dokumenten. Webbgrunderna (punkt 1.1) lades in samma dag: ingen tryckmarkering, tryckt läge, ingen textmarkering på knappar, 16 px text i formulär, siffror med lika bredd, SVG-ikoner i stället för tecken på rätt/fel-knapparna, theme-color; egna rullgardinspilar fanns redan.
- 2026-12-23 (användaren: "Q4 rek, Q5 rek"): Cloudflares besöksstatistik stängs av för Buzzys adresser, via trythis-infra (#471). AI-frågornas kostnad mäts med riktiga Claude innan en billigare modell övervägs (#414).
- 2026-12-20 (användaren: "Q2 och q3 rek"): hostens mörka tema ska utgå från spelarnas navy, med en gemensam färgskala i hela Buzzy (#463, #469 punkt 4 och 7). Webbgrunderna i WEB.md (anpassningsplanens punkt 1.1) läggs in i Buzzy där de saknas, efter körningen för det mörka temat; Buzzy behåller sin egna design.
- 2026-11-13 (#406, integritetstexten): ansvarig anges som "Buzzy" utan namn, ett kontaktformulär läggs till senare, och texten beskriver läget i dag. Agenten har påpekat att det troligen inte räcker för GDPR:s krav på identitet och kontaktuppgift.
- 2026-11-18 (#408, flytten till network-kit): vid flytten får rummen fler spelarplatser och färre storskärmar än i dag (12 och 4), och rumskoderna blir 6 tecken. Exakta antal bestäms vid flytten.
- 2026-11-21 (#408): fokus på flytten till network-kit; network-kits stöd (F-147–F-151, D-152) byggs först; 30 spelare och 1 storskärm per rum; egen Worker på egen underdomän under provperioden; adminsidan och Playtest används; samma Cloudflare-nyckel som de andra spelen. Detaljer i [NETWORK_KIT_408.md](NETWORK_KIT_408.md).
- 2026-11-21 (#408): network-kit 0.21.0 är publicerad med allt Buzzy bad om, och 0.22.0 strax efter (inspelningsbeskedet i ett hörn). Flytten använder `v0.22.0`. Nästa steg är körning F (Buzzys rum på network-kit bakom en switch), som väntar på körbesked.
- 2026-11-21 (#408): rumsservern `buzzy-rooms` är publicerad på `buzzy-rooms.trythis.one` ([run 44962882792](https://github.com/BadBagel47/buzzy/actions/runs/44962882792), `7aa345f`, network-kit 0.22.0). Kontrollen efter publiceringen stoppades av landsspärren på trythis.one (GitHub-hemligheten `TRYTHIS_COUNTRY_BYPASS` saknas), och agentens miljö blockeras också; användaren kontrollerar från Sverige. Spelet `buzzy-rooms` läggs till på adminsidan för hand tills network-kit F-159 finns. Nästa steg: användarprov med valet "New room server (trial)".
- 2026-11-30 (#408): flytten är klar (G1–G4). Buzzy körs helt på Cloudflare; Firebase-koden och Firebase-projektet är borttagna. Användaren har provat på buzzy.trythis.one (host, spelare, poäng, avslut). Nästa: skriptade Playtest-prov (#450) när network-kit 0.23.0 är publicerad, #458 (mindre fynd i rumsservern) och network-kit B-163.
- Övriga beslut om arbetssättet finns i [WORKING_AGREEMENTS.md](WORKING_AGREEMENTS.md), och mål och pausade spår i [PLAN.md](PLAN.md). Kör betyder bygga, prova, pusha och publicera via `release`.

### Pending adaptation

- Ingen. Punkt 1.1 (webbgrunderna) godkändes 2026-12-20 och ligger i körförslaget i backloggen.

### Dokumentkarta

[PLAN.md](PLAN.md) (mål), [WORKING_AGREEMENTS.md](WORKING_AGREEMENTS.md) (arbetssätt), [BACKLOG.md](BACKLOG.md) (funktioner och buggar, med Proposed runs och Klart), [PRIVACY_332.md](PRIVACY_332.md) (integritet och gallring), [NETWORK_KIT_408.md](NETWORK_KIT_408.md) (avstämning inför flytten), `reviews/` (genomgången #415), [WEBBSETUP.md](WEBBSETUP.md) (Firebase, domän och regler), ID-underlag: [CONFETTI_283_284.md](CONFETTI_283_284.md), [INVESTIGATION_290.md](INVESTIGATION_290.md), [PAKET_289.md](PAKET_289.md), [PILOT_RUN_289.md](PILOT_RUN_289.md), [PLAYER_EXIT_295_297.md](PLAYER_EXIT_295_297.md), [RECONNECT_293.md](RECONNECT_293.md), [RULES_REVIEW_289.md](RULES_REVIEW_289.md), [UI_BATCH_292_303.md](UI_BATCH_292_303.md), [UI_REFINEMENTS_304_313.md](UI_REFINEMENTS_304_313.md), historik i `docs/archive/`.

## Aktuellt läge

Uppdaterat 2026-12-20. Fullständig status per ID finns i [BACKLOG.md](BACKLOG.md), och förslag på körningar under Proposed runs där.

- Senaste kodpublicering: `8c39cab`, [run 51219401226](https://github.com/BadBagel47/buzzy/actions/runs/51219401226), status success, 2026-12-23; hela provsviten kördes. Innehåller #472 (buzzrarna stängs även när den sista utan buzz tas bort eller lämnar).
- 2026-12-23: oberoende granskning av alla ändringar sedan 2026-12-20 (logik och utseende). Fynd: #417 återöppnad, #414 rättad uppgift, #473–#480. Nästa steg: körförslaget A–D i backloggen, väntar på användarens Kör.
- Föregående kodpublicering: `ca7ddd8`, [run 50801071344](https://github.com/BadBagel47/buzzy/actions/runs/50801071344), status success, 2026-12-21; hela provsviten kördes. Innehåller #469 punkt 6 och 8 och spelarens väntläge (prispall, startsida, vilka som är i rummet), #458 (rumsserverns kontroller och prov) och #414 (promptcachning, reserver kollas bara vid behov, kostnad per steg). Tidigare: `f2dacde` (#463, #469 punkt 4 och 7, webbgrunderna) och flera publiceringar 2026-12-20. Inte provade av användaren.
- 2026-11-13: #404 (provfelet) är rättat. Provet var inaktuellt sedan #335, eftersom en avstängd spelare lämnar via statusskärmen. Det är bara en provändring, så ingen ny publicering behövs.
- 2026-11-13: underlaget för #332 och #405 (integritet, lagring, gallring) finns i [PRIVACY_332.md](PRIVACY_332.md). Det väntar på användarens beslut.
- 2026-11-12: AI-frågor (#387–#395) och demoläget (#388) är live. Prov mot riktiga Claude väntar på användarens nyckel.
- 2026-11-12: mörkt hosttema (#378, #384, #386, #399, #401) är live. Prov i WebKit (iPad/iPhone) återstår.

## Kända öppna buggar

- #290 (vibration vid buzz): märks inte i Android Brave eller Chrome. Felsökning på enheten återstår.
- #345 (tillfälligt hostfel): presentationen är rättad, men orsaken är okänd. Ett nytt exempel behövs.
- #284 (konfetti efter många tryck): rättningen är publicerad, men stoppet reproducerades inte. Verkligt prov återstår.
- Många publicerade ändringar saknar användarprov på riktig enhet. De står som "användarprov återstår" under Klart i backloggen.

## Nästa steg

0. #468: a och c klara (provet publicerat 2026-12-20; network-kit 0.23.0 har rättelserna). b väntar på ägaren: stänga falsklarmen och larmet om Google-nyckeln.
0b. #469: alla punkter publicerade 2026-12-20 och 2026-12-21 (inte provade av användaren).
1. Användaren beslutar om #332 och #405 enligt avsnitt 5 i [PRIVACY_332.md](PRIVACY_332.md). Därefter registreras genomförandet (sida och gallring).
2. Användarprov: touch-dragning (#400), mörkt tema i WebKit, iPad med Brave (#353), vibration (#290).
3. Prov av #387 (AI-frågor) mot riktiga Claude när nyckeln finns.
4. Parkerat: #331, #348, #349, #350, #351 väg 2, #360, #377 och #380. Se backloggen.

## Kod och kontroller

- App: `buzzy-live-pilot/src/`. `nk-client.js` är klienten mot rumsservern (network-kit); `bridge.js` kopplar spelgränssnittet till rummets tillstånd; `connection.js` har tidsgränsen för väntan (`deadline`). Firebase-klienten togs bort 2026-11-30 (#408 G3).
- Sidor (#441, 2026-11-21): källan ligger i `buzzy-live-pilot/app/` (`page.js`, `page.css`, `page-network.css`, mallarna `host.template.html` och `player.template.html`, `player-page-patches.mjs` för spelarens buzzerutrymme, `index.html`, `viewer.html`). `scripts/build-pages.mjs` (`npm run pages`) bygger `host.html`, `player.html`, `index.html` och `viewer.html` och stoppar om en include-markering eller spelarersättning inte träffar exakt en gång. Ändra sidorna i `app/`, inte i de byggda filerna. Den gamla generatorn med ersättningskedjan på den frysta prototypen ligger kvar som historik i `buzzy-live-pilot/legacy-generator/` och används inte.
- Spelregler och klientgränssnitt (#442): [GAME_RULES.md](GAME_RULES.md) listar reglerna och var de upprätthålls. `src/room-code.js` har rumskodens format och sessionsnyckeln på ett ställe. `client.room(code)` ger namngivna läsningar (`control`, `meta`, `archive`, `hostState` m.fl.) i stället för Firebase-sökvägar i `bridge.js`. `bridge.js` kontrollerar vid start att `window.BuzzyView` har alla medlemmar den använder.
- Frågebibliotek (#444): `src/question-library.js` sparar hostens frågor i webbläsaren (`localStorage`, nyckeln `buzzy-question-library`), kopierar in dem i varje nytt rum (som ospelade) och har export/import till JSON-fil.
- network-kit (#408, 2026-11-21): rumsservern är Workern `buzzy-rooms` (`buzzy-live-pilot/worker/`, `wrangler.jsonc`) med Buzzys regler i `rooms/rules.js` och inställningar i `rooms/options.js`; network-kit 0.22.0 är kopierad till `vendor/network-kit/` (ändra aldrig kopian, uppdatera med network-kits `scripts/vendor.mjs`). `src/nk-client.js` har samma gränssnitt som `src/client.js`; `src/backend.js` väljer klient efter rumskodens längd (4 Firebase, 6 network-kit). Hosten väljer rumsserver på startsidan ("Use the new room server (trial)"), valet sparas i webbläsaren. Viewerlänken bär viewernyckeln efter `#key=`. Prov: `tests/rooms-rules.test.mjs` (regler i Node, ingår i `test:config`) och `tests/network-kit-408.integration.mjs` (startar `wrangler dev` med `wrangler.local.jsonc`). Publicering: `.github/workflows/deploy-rooms.yml` vid push till `release` som rör rumsservern; kräver GitHub-hemligheten `CLOUDFLARE_API_TOKEN`.
- Sidor på Workern (#408 G2, 2026-11-28): `scripts/build-worker.mjs` (`npm run build:worker`) bygger sidorna till `dist-worker/` med `VITE_BUZZY_ROOMS_URL=same-origin` och skriver säkerhetsrubrikerna i `dist-worker/_headers`; `wrangler.jsonc` har `assets` som pekar dit. Förfrågningar som inte matchar en sida går till rumsservern.
- AI-frågor (#387): `src/ai-questions.js` (flöde, nyckel i webbläsaren, låtsad klient via `window.__buzzyAiMock` bara på 127.0.0.1/localhost), sidkoden ingår i `app/page.js` (tidigare `ai-host-page.js`, nu i `legacy-generator/`). Modell `claude-opus-5-5`, webbsökning `web_search_20260209`, strikta submit-verktyg, `fallbacks: "default"`.
- Hostens tema (#378): `src/host-theme.js` skapar det mörka temat vid körning ur sidans stilar under `:root[data-host-theme=dark]`. Nya ljusa färger i host-CSS får automatiskt en mörk motsvarighet; justeringar för mörkt läge görs i modulens `extras`. Play-radens ikonläge (#379) sköts i `src/host-layout.js`. Viewern är fristående: `src/viewer.js`, `src/viewer.css` och genererad `viewer.html`. Ändra aktiva transformations-/CSS-/JS-filer, inte frysta HTML-referenser i repots `buzzy-output/`.
- Layout/effekter: `src/room-ui.css`, `host-layout.js`, `host-markup.js`, `celebration.js`. Konfetti: 432 bitar, startfördröjning 0–360 ms. Uppflygning och dalning är separata tider.
- Prov (från #408 G3, 2026-11-30): `npm test` bygger sidorna, startar en lokal rumsserver (`scripts/rooms-test.mjs` med `wrangler dev` och `wrangler.local.jsonc`, utan gräns för nya rum per besökare) och kör hela webbläsarsviten. `npm run test:config` kör snabbproven (reglerna i Node, sidbygget, frågebanken, network-kits röktest). `npm run test:production` bygger `dist-worker/` och provar sidor och rum från en lokal Worker (`wrangler.pages-local.jsonc`), med säkerhetsrubrikerna. `npm run rooms` startar bara den lokala rumsservern. Prov som läser rummets tillstånd använder `read()` i `tests/browser-support.mjs` (gamla Firebase-sökvägar översätts till rummets tillstånd).
- Layoutproven förutsätter typsnittet Inter (finns här och installeras i CI). Webbläsarproven delar portarna 5173 och 8787: kör inte två sviter samtidigt.

## Publicering och åtkomst

Uppdaterat 2026-11-30 (#408 G3: Firebase är borttaget ur koden).

- Buzzy körs på Cloudflare-Workern `buzzy-rooms` (network-kit 0.22.0): sidorna (`dist-worker/`, byggda med `npm run build:worker`) och rummen. Adresser: `buzzy.trythis.one` och `buzzy-rooms.trythis.one`, kopplade som custom domains och hanterade från trythis-infra (#467; inga `routes` i `wrangler.jsonc`, ingen workers.dev-adress). Rummen ligger i EU (`ROOM_JURISDICTION`).
- Publicering: agenten pushar aktuell `main` till `release` (`git push origin main:release`). [deploy-rooms.yml](https://github.com/BadBagel47/buzzy/actions/workflows/deploy-rooms.yml) kör hela provsviten och publicerar Workern. Kräver GitHub-hemligheten `CLOUDFLARE_API_TOKEN` (finns sedan 2026-11-21). Kontrollen efter publiceringen stoppas av landsspärren på trythis.one så länge `TRYTHIS_COUNTRY_BYPASS` saknas; agentens miljö blockeras också, så användaren kontrollerar sidan.
- Adresser och DNS (beslut av ägaren 2026-11-30, trythis.one D-030): kopplas bara från repot trythis-infra, efter ägarens ja. Buzzy ändrar inte DNS eller adresser; behöver Buzzy en ny adress säger agenten till ägaren. `routes` är borttaget ur `wrangler.jsonc` (#467).
- Adminsidan i network-kit: spelet heter `buzzy-rooms` (läggs till för hand tills network-kit F-159 finns).
- Firebase-projektet `buzzy-197dc` är borttaget av användaren 2026-11-30 (G4; Google raderar det helt efter 30 dagar), liksom GitHub-miljöerna `firebase-pilot` och `firebase-inventory`. Firebase-koden och publiceringen finns i historiken före taggen `fore-g3`.
- Den gemensamma CLOUDFLARE_API_TOKEN bantades av ägaren 2026-11-30 (Workers Scripts Edit, Account Settings Read, Memberships Read, User Details Read, Workers Routes Edit; den sista tas bort när trythis-infra tagit över adresserna). Buzzys publicering fungerar med den. `TRYTHIS_COUNTRY_BYPASS` saknas fortfarande i Buzzy; ägaren lägger in den (samma värde som i network-kit) om kontrollen efter publicering ska gå igenom.
- Verktygsläge 2026-11-30: git-push och `gh` fungerar.
- Verktygsläge 2026-12-20: agentens proxy släpper inte igenom WebSocket (svar 426), så en hel runda kan inte provas live på buzzy.trythis.one från molnsessionen; sidor och `/rooms` går att läsa. Att ta bort grenar på GitHub nekas av proxyn; de sammanslagna arbetsgrenarna `claude/run-470-468-469`, `claude/run-418-417`, `claude/run-469-tv`, `claude/run-a11y`, `claude/run-dark-web`, `claude/run-all-469-458-414` och `claude/run-472` ligger kvar och kan tas bort.
- Agentåtkomst 2026-12-13: trythis-infra har sparat agentvärdet för `buzzy.trythis.one` i molnmiljön Default (ägarens beslut). Proxyn lägger till rubriken; agenten sätter den aldrig själv och skriver aldrig ut den. Agenten nådde `/rooms` (network-kit 0.22.0) och startsidan med svar 200 samma dag och kan därmed kontrollera publiceringar. `buzzy-rooms.trythis.one` har inget agentvärde och behövs inte. GitHub-hemligheten `TRYTHIS_COUNTRY_BYPASS` är enligt trythis-infra inlagd av ägaren 2026-12-13; agenten kan inte se hemligheter, så det bekräftas först när nästa publicering ger ett riktigt besked i stället för en varning. Värdet skrivs aldrig ut.
- Publik status kan läsas från GitHubs Actions-sida. Bekräfta både success och commit i körningen innan du rapporterar publicerat.

## Återställningspunkt

- **Nya taggar:** agenten lägger en rad `<namn> <hel commit-sha> [notering]` i `.github/tags.txt` och pushar till `main`. Arbetsflödet [create-tags.yml](https://github.com/BadBagel47/buzzy/actions/workflows/create-tags.yml) skapar taggar som saknas, kontrollerar dem på GitHub och flyttar eller tar aldrig bort en befintlig tagg. Gamla rader ligger kvar.

- **Före flytten till Cloudflare (#408):** grenen `restore/fore-cloudflare` (skapad 2026-11-18) pekar på `ad7932d`. Appkoden där är identisk med den publicerade `05c5b83` ([run 44246876775](https://github.com/BadBagel47/buzzy/actions/runs/44246876775)); efterföljande commits rör bara dokumentation. Databasreglerna är oförändrade (hash `fa60079f…`, kopia i `ops/rules-evidence/`). Grenen är avsiktligt kvar och ändras inte. Taggen `fore-cloudflare` (release "Före flytten till Cloudflare", skapad av användaren 2026-11-18) pekar på samma commit; kontrollerat av agenten.

- **Före viewer (#347):** taggen `fore-viewer` på GitHub (skapad av användaren 2026-11-10) pekar på `9916e8f`. Appkoden där är identisk med den publicerade `c8267afe59a812ffa2ec1c7a08fb054591f92217` ([run42687931351](https://github.com/BadBagel47/buzzy/actions/runs/42687931351)); efterföljande commits fram till taggen rör bara dokumentation. Molnsessionen kan inte pusha taggar, så nya taggar skapas av användaren via Releases.
- **Före Firebase togs bort (#408 G3):** taggen `fore-g3` (2026-11-30) pekar på `d2bdb0a`: sidor och rum på Cloudflare, Firebase-koden och Firebase-flödena finns kvar.
- **Backa:**
  - kod med `git revert` eller genom att återställa till en tagg
  - Workern med en ny publicering från en äldre commit (push till `release`), eller i Cloudflares översikt för Workern (tidigare versioner)
  - Firebase (före G3): koden och regeltexten (`ops/rules-evidence/`) finns i historiken före `fore-g3`; buzzy.trythis.one pekar inte längre på Firebase

## Viktiga gränser

Spelarvy och flera äldre förbättringar har fått positiv mobilåterkoppling, men markera inte varje specifikt prov som utfört utan underlag. Avsiktligt hostavslut stänger spelet för alla; nätavbrott/omladdning ska inte göra det. Identiteterna i network-kit är anonyma och lokal persistence används. Ingen analytics hittades vid kodgranskningen, men detta är inte en full granskning av faktisk lagring, leverantörsvillkor eller lagkrav. Automatisk gallring av övergivna rum är inte implementerad.
