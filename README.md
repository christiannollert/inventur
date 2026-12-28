# Inventur

[![App öffnen und installieren](icons/knopf-installieren.svg)](https://christiannollert.github.io/inventur/)

Eine Vorratsliste, die Sätze versteht. Du sagst oder tippst „noch 3 Packungen Kichererbsen“ oder „eine Dose Tomaten aus dem Keller geholt“, und die App führt den Bestand. Sie zeigt, was nachgekauft werden muss.

- läuft auf Android, iPhone und PC, auch ohne Netz
- beim ersten Start wählst du: Liste nur auf diesem Gerät, oder Abgleich über Dropbox, eine eigene Datei oder GitHub
- keine Werbung, kein Tracking, kein eigener Server

*English: a voice-friendly household inventory as an installable web app. It understands German sentences only.*

## Installieren

Öffne **[christiannollert.github.io/inventur](https://christiannollert.github.io/inventur/)** im Browser. Herunterladen musst du nichts, auch nicht über den grünen Knopf „Code“.

- **Android (Chrome):** auf „Installieren“ tippen, oder im Browser-Menü „App installieren“ wählen.
- **iPhone (Safari):** Teilen, dann „Zum Home-Bildschirm“. Die Auswahl zum Speicherort erst danach in der installierten App treffen, denn sie hat einen eigenen Speicher.
- **PC (Chrome, Edge):** auf „Installieren“ klicken, oder das Symbol in der Adressleiste nehmen. Danach startest du die App über das Startmenü.

## Beispiele

| Satz | Wirkung |
|---|---|
| Ich habe noch 3 Packungen Nudeln | setzt den Bestand auf 3 |
| 6 Eier gekauft | zählt 6 dazu |
| Eine Dose Tomaten verbraucht | zieht 1 ab |
| Kein Reis mehr | setzt auf 0 |
| 2 Dosen Mais im Keller | merkt sich auch den Ort |
| Klopapier ab 3 Rollen nachkaufen | ändert die Schwelle |
| Marmelade nicht mehr nachkaufen | meldet diesen Eintrag nie |
| Was muss ich nachkaufen? | nennt die Einkaufsliste |

Ab welchem Bestand die App etwas zum Nachkaufen meldet, stellst du unter Einstellungen für alle Artikel ein (am Anfang 1). Einzelne Artikel können davon abweichen: in der Liste auf den Artikel tippen und einen eigenen Wert oder „Nie“ wählen. Klopapier meldet sie eins früher, Gramm und Milliliter erst bei 0.

## Speicherorte

| Ort | PC (Chrome, Edge) | Android (Chrome) | iPhone |
|---|---|---|---|
| Nur dieses Gerät | ja | ja | ja |
| Dropbox | ja | ja | ja |
| Datei selbst wählen | ja | je nach Cloud-App | nein |
| GitHub | ja | ja | ja |

Der Ort lässt sich in den Einstellungen wechseln. Die Liste kommt mit.

- **Dropbox:** Die App darf nur ihren eigenen Ordner unter „Apps“ lesen und schreiben.
- **Datei selbst wählen:** für OneDrive, Google Drive, Nextcloud und andere, die einen Ordner auf dem PC abgleichen. Die App liest und schreibt nur diese Datei. Ändern zwei Geräte die Datei, bevor der Cloud-Dienst abgeglichen hat, kann er eine Konfliktkopie anlegen. Sie lässt sich mit „Liste einlesen“ übernehmen, ihre Mengen ersetzen dann die vorhandenen. Firefox und Safari können keine Dateien auf diese Weise öffnen.
- **GitHub:** Nimm ein eigenes, **privates** Repository, nie das mit dem Programmcode. Der Schlüssel braucht nur „Contents: Read and write“ für dieses eine Repository. Jede Änderung wird ein Commit.

Bei Dropbox und GitHub gilt: Nehmen zwei Geräte gleichzeitig etwas heraus, zählt beides. Setzen beide eine Menge fest, gilt die zuletzt übertragene. Die Zugänge liegen unverschlüsselt im Browser-Speicher des Geräts. Geht es verloren, widerrufe sie bei Dropbox oder GitHub.

OneDrive und Google Drive sind nicht direkt angebunden. Microsoft verlangt bei reinen Web-Apps alle 24 Stunden eine neue Anmeldung.

## Datenschutz

Die Liste liegt auf dem Gerät, bei Abgleich zusätzlich an dem Ort, den du gewählt hast. Der Sprechen-Knopf nutzt die Spracherkennung des Browsers. Je nach Browser geht der Ton dafür an dessen Anbieter, bei Chrome an Google. Tippen vermeidet das.

Browser können gespeicherte Daten löschen, etwa beim Leeren des Verlaufs. Sichere eine rein lokale Liste ab und zu unter Einstellungen, „Liste sichern“.

## Selbst bereitstellen

Die App besteht aus fertigen Dateien ohne Bauschritt.

1. Dateien in ein öffentliches Repository legen.
2. Dort Settings, Pages, „Deploy from a branch“, Branch `main`, Ordner `/ (root)`.
3. Nach kurzer Zeit läuft die App unter `https://NAME.github.io/REPOSITORY/`.

Alle Pages-Seiten eines Kontos teilen sich denselben Browser-Speicher. Stell unter diesem Konto also keine fremden Skripte bereit, denn sie könnten die Zugänge lesen.

### Dropbox freischalten

Ohne diesen Schritt ist die Auswahl „Dropbox“ ausgeblendet.

1. In der [Dropbox App Console](https://www.dropbox.com/developers/apps) eine App anlegen: „Scoped access“, „App folder“, eigener Name.
2. Unter „Permissions“ `files.content.read` und `files.content.write` ankreuzen und speichern.
3. Unter „Settings“ den „App key“ kopieren und in `config.js` eintragen. „Allow public clients“ muss erlaubt sein. Das „App secret“ gehört nirgends hinein.
4. Damit andere die App nutzen können, unter „Settings“ weitere Nutzer freigeben. Ab 50 Nutzern verlangt Dropbox innerhalb von zwei Wochen eine Freigabe („Production“).

Bei jeder neuen Fassung die Versionsnummer `V` in `sw.js` hochzählen, sonst behalten installierte Apps die alte.

Lokal ausprobieren: `python3 -m http.server`, dann `http://localhost:8000`. Tests: `npm test` (Node ab Version 20).

## Lizenz

MIT, siehe [LICENSE](LICENSE). Die Schrift Gabarito steht unter der SIL Open Font License, siehe `fonts/OFL-LICENSE.txt`.
