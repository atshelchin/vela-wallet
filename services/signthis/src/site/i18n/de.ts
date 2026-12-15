// The site's German text, written from en.ts.

import type { Key, Strings } from "./types.ts";

export const strings: Strings = {
  // ---- document ----
  title: "SignThis – nur signieren, was Sie sehen",
  description:
    "SignThis ist eine Signierseite für Ethereum-Smart-Contract-Konten, die mit einem Passkey signieren. Die Seite zeigt jeden Bestandteil dessen, was signiert wird, bildet die Challenge selbst und signiert nur diese.",
  skip: "Zum Inhalt springen",
  navDemo: "Demo",
  navSecurity: "Sicherheit",
  navVersions: "Versionen",
  navDevelopers: "Entwickler",
  navDocs: "Spezifikation",
  language: "Sprache",
  noscript: "Die Demo und die Versionsliste brauchen JavaScript. Alles andere auf dieser Seite funktioniert auch ohne.",

  // ---- the homepage ----
  heroTitle: "Sehen Sie, was Sie signieren. **Nur das.**",
  heroHint: "Probieren Sie es aus: Ändern Sie eine Ziffer, und der Fingerabdruck ändert sich.",
  heroTry: "Eine Signatur ausprobieren",
  heroDevelopers: "Für Entwickler",
  slipLabel: "Muster. Es signiert nichts.",
  slipAction: "Tokens senden",
  slipAmount: "Betrag",
  slipLess: "Eine Einheit weniger",
  slipMore: "Eine Einheit mehr",
  slipUnit: "in der kleinsten Einheit des Tokens",
  slipTo: "An",
  slipFlip: "Ein Zeichen ändern",
  slipToken: "Token",
  slipClaim: "Der Anfragende sagt „{claim}“",
  slipUnchecked: "ungeprüft",
  slipDiffers: "weicht vom Signierten ab",
  slipFingerprint: "Fingerabdruck",
  slipWas: "vorher {fingerprint}",
  slipReset: "Zurücksetzen",
  slipAnnounce: "Neuer Fingerabdruck: {fingerprint}",
  slipInvalid: "Kein Fingerabdruck: Der Betrag ist keine ganze Zahl im gültigen Bereich.",
  statement: "**Was die Seite zeigt, signiert sie auch.** Sie baut die zu signierenden Bytes aus den Werten auf dem Bildschirm und signiert nur diese.",
  countDeps: "**0** Abhängigkeiten",
  countRequests: "**0** Anfragen nach dem Laden",
  countFiles: "**3** Dateien",
  countHash: "**1** Hash",
  hashLine: "Jede Bereitstellung liefert dieselben Dateien aus, daher ist der Hash überall gleich. Eine Wallet prüft ihn, bevor sie die Signierseite öffnet.",
  hashHow: "So prüfen Sie",
  airLine: "AirKeys: Ein Telefon, das nie online geht, signiert per Kamera, mit Codes wie diesem.",
  codeAlt: "Ein Lumen Code mit dem Text „{text}“",
  ownTitle: "Auf Ihrer eigenen Domain betreiben",
  ownDemo: "Demo",
  ownSite:
    "Dies ist nicht die offizielle SignThis-Website. Es ist eine Bereitstellung auf {host}. Offizielle Website:",
  ownHere: "diese Website",
  ownHereLine:
    "Diese Website ist eine Bereitstellung auf {host}. Die Signierseite hier signiert mit den Passkeys von {host} oder mit denen einer übergeordneten Domain, wenn eine Anfrage diese nennt. Um für eine andere Domain zu signieren:",
  ownLine:
    "Ein Passkey gehört zu genau einer Domain, seiner `rpId`, und nur eine Seite auf dieser Domain kann ihn um eine Signatur bitten. Nutzen Sie für echte Konten eine Domain, die Sie kontrollieren:",
  ownDeploy: "Ihre eigene Domain",
  ownDeployNote: ": Legen Sie dieselben Dateien dort ab. Der Hash bleibt gleich.",
  ownExtension: "Die Chrome-Erweiterung",
  ownExtensionNote: " (aus diesem Repository gebaut): Andere Erweiterungen können ihre Seite nicht verändern. Sie nutzt standardmäßig `getvela.app` und `signthis.getvela.app` von Vela Wallet und nimmt jede Domain an, die Sie kontrollieren.",
  cardSpec: "Anfrage, Rezept, Antwort",
  cardChannels: "URL, postMessage, Lumen Code",
  cardDeploy: "Hosting, Integrität, Bedrohungen",
  cardExamples: "Echte Wallet-Operationen",
  cardTokens: "Netzwerke und Token, die die Seite kennt",
  cardVersions: "Jede Version nach ihrem Hash",

  // ---- the security page ----
  securityLead: "Was die Signierseite zeigt, wovor sie schützt und wovor nicht, und wie Sie eine Version selbst prüfen.",

  // ---- fact or claim ----
  factTitle: "Fakten und Angaben",
  factLead:
    "Bei jedem Namen auf dem Bildschirm ist angegeben, woher er stammt. Angaben gehören nicht zu dem, was signiert wird.",
  tagSigned: "signiert",
  tagPage: "Seite",
  tagClaim: "Angabe",
  factSignedTitle: "Fakt: Teil dessen, was Sie signieren",
  factSigned:
    "EIP-712-Typnamen, Feldnamen, die Domain und jeder Wert gehen gehasht in die Challenge ein. Ändert sich auch nur eines davon, lehnt der Smart Contract die Signatur ab.",
  factPageTitle: "Fakt: von der Seite ermittelt",
  factPageExample: "Übertragung von {amount} ({base} in Basiseinheiten) des Tokens {token} an die Adresse {to}",
  factPage:
    "Die Seite dekodiert die signierten Bytes selbst und sagt, was sie bewirken. Einen Aufruf erkennt sie an seiner Struktur; einen Token oder ein Netzwerk benennt sie nur aus einer eingebauten Tabelle, anhand der signierten Chain und Adresse.",
  factClaimTitle: "Angabe: was der Anfragende sagt",
  factClaim:
    "Alles, was der Anfragende mit eigenen Worten sagt, etwa seinen eigenen Namen oder „25 USDC“. Angezeigt, damit Sie es lesen können – nie geprüft und nie signiert.",
  factOpaque:
    "Ein Wert, der Inhalte verbergen kann, etwa ein langes Literal vom Typ `bytes`, wird als **opak** markiert und mitgezählt; ihn zu signieren erfordert eine zusätzliche Bestätigung.",

  // ---- threats (DEPLOY.md §3) ----
  threatsTitle: "Wovor die Seite schützt und wovor nicht",
  threatsLead:
    "Das sind die Zeilen der Bedrohungstabelle aus dem [Dokument zur Bereitstellung](doc:deploy). Eine Seite kann nicht zeigen, dass sie nicht ausgetauscht wurde, daher muss die Prüfung von außen erfolgen: siehe unten.",
  thThreat: "Bedrohung",
  thDefence: "Schutz",
  thRemains: "Was bleibt",
  none: "Keiner",
  t1: "Manipulierte Abhängigkeit",
  d1: "Keine Laufzeitabhängigkeit. Der Build hängt nur von Bun ab.",
  r1: "Bun selbst. Reproduzierbare Builds und unabhängig wiederholte Builds können das aufdecken.",
  t2: "Dateien auf dem Server ausgetauscht",
  d2: "Versionen, benannt nach ihrem Hash, Subresource Integrity, und der Anfragende sollte `H` prüfen, bevor er die Seite öffnet.",
  r2:
    "Der Browser lädt die Seite nach dieser Prüfung erneut, und eine Web-Bereitstellung kann einen Austausch dazwischen nicht erkennen. Die Browsererweiterung, deren Bytes bei der Installation feststehen, ist dem nicht ausgesetzt.",
  t3: "Domain übernommen",
  r3:
    "Der neue Inhaber kann jede beliebige Seite ausliefern und die Passkeys dieser rpId signieren lassen. Für ein Konto mit hohem Wert ist die Antwort eine rpId auf einer Domain, die Sie kontrollieren – über Ihre eigene Bereitstellung oder die Browsererweiterung.",
  t4: "Angezeigt wird nicht, was signiert wird",
  d4: "Die Seite bildet die Challenge aus genau den Werten, die sie anzeigt.",
  t5: "Angezeigt, aber nicht verstanden",
  d5: "Markierungen für opake Werte sowie Muster, die die Seite erkennt und beschreibt.",
  r5:
    "Ein unbekanntes Muster wird vollständig angezeigt, aber nicht erklärt, und ein opaker Wert wird markiert, nicht dekodiert. Sie können einen Erklärdienst fragen.",
  t6: "Eine Phishing-Website nutzt die echte Seite",
  d6: "Die Seite zeigt den signierten Inhalt und den Ursprung, den der Browser geprüft hat.",
  r6: "Eine Person kann trotzdem eine schädliche Transaktion genehmigen, die klar angezeigt wird.",
  t7: "Eine andere App registriert dasselbe Schema `signthis-<app>`",
  d7: "Der Anfragende prüft jede Antwort.",
  r7: "Die andere App kann eine Antwort abfangen, sodass der Anfragende vergeblich wartet. Fälschen kann sie keine.",
  t8: "Eine eingeschleuste Seite schickt Daten nach außen",
  d8: "Die Richtlinie der Seite verbietet jede Netzwerkanfrage, und diese Richtlinie gehört zu den gehashten Bytes.",
  t9: "Eine falsche Seite lässt AirKeys signieren",
  d9: "Der Schlüssel berührt nie ein Netzwerk. Das Telefon zeigt die rpId und die ersten Ziffern des Hashes.",
  r9: "AirKeys signiert einen Hash, den es nicht lesen kann. Die Seite, die mit AirKeys spricht, muss daher eine Version sein, der Sie vertrauen.",
  t10: "Eine Browsererweiterung, die die Seite verändern kann",
  d10: "Bei einer Web-Bereitstellung keine: Keine Webseite kann sich dagegen schützen. Die Seite sagt, wenn sie sieht, dass etwas sie verändert hat, sieht aber nicht jede Änderung. Andere Erweiterungen können die Seite der Browsererweiterung nicht verändern.",
  r10: "Eine Erweiterung, der Sie Zugriff auf die Website gegeben haben, kann verändern, was die Seite zeigt, und die Funktion ersetzen, mit der die Seite den Passkey anfragt, sodass der Passkey etwas anderes signiert. Sie läuft vor der Seite, daher ist nichts, was die Seite prüft, ihr gegenüber verlässlich. Das gilt für jede Web-Wallet. Nicht betroffen: die Browsererweiterung, der Systembrowser eines Telefons, ein Browserprofil oder privates Fenster ohne Erweiterungen und ein Konto, das zusätzlich einen Schlüssel außerhalb des Browsers braucht, etwa AirKeys.",

  // ---- demo ----
  demoTitle: "Demo: Diese Website übernimmt die Rolle der Wallet und öffnet die echte Signierseite",
  demoTransfer: "Eine Token-Übertragung signieren",
  demoSignin: "Anmelden",
  demoCreate: "Einen Demo-Passkey erstellen",
  demoNote: "Eine Demo: Nichts wird an eine Chain gesendet, und ihre Passkeys sind nicht für echte Konten gedacht.",
  demoNoteOwn:
    "Eine Demo: Nichts wird an eine Chain gesendet. Ein hier erstellter Passkey ist ein echter Passkey von {host}.",
  demoCreateNote: "Noch kein Passkey für {rpId}?",
  demoVersionLabel: "Signierseite",
  demoChecking: "{url} wird abgerufen und der SHA-256-Hash berechnet…",
  demoHashOk: "Signierseite geprüft: Es ist die Version, die diese Demo akzeptiert.",
  demoHashBad: "Der SHA-256-Hash der abgerufenen Seite ist {got}, nicht `H`. Die Demo öffnet sie nicht.",
  demoHashError: "Die Signierseite konnte nicht abgerufen werden: {error}",
  demoNoVersion: "`releases.json` enthält keine Version, die signieren kann, daher hat die Demo nichts zu öffnen.",
  demoStepRequest: "Die Anfrage",
  demoExpect: "Diese Website hat die Challenge selbst berechnet und als `expect` mitgeschickt:",
  demoRequestJson: "Anfrage-JSON",
  demoStepPage: "Die Signierseite",
  demoWaiting: "Die Signierseite ist in einem eigenen Fenster geöffnet. Lesen Sie sie, und signieren Sie dort oder lehnen Sie dort ab.",
  demoBlocked: "Der Browser hat das Fenster blockiert. Erlauben Sie Pop-ups für diese Website und versuchen Sie es erneut.",
  demoClosed: "Das Signierfenster wurde ohne Antwort geschlossen.",
  demoAnswered: "Die Signierseite hat geantwortet, und diese Website hat ihr Fenster geschlossen.",
  demoStepAnswer: "Die Antwort und was diese Website geprüft hat",
  demoAnswerJson: "Antwort-JSON",
  demoSigned: "Signiert.",
  demoCreated: "Ein Passkey wurde erstellt: {id}",
  demoError: "Beantwortet mit dem Fehler `{code}`.",
  demoAllPass: "Alle Prüfungen bestanden.",
  demoSomeFail: "Eine Prüfung ist fehlgeschlagen: Eine Wallet würde diese Antwort verwerfen.",
  pass: "bestanden",
  fail: "fehlgeschlagen",
  skipped: "nicht geprüft",
  chkVersion: "Die Antwort hat Version 1",
  chkId: "`id` ist die der ausstehenden Anfrage",
  chkRequestHash: "`requestHash` ist der SHA-256-Hash der Anfrage-Bytes, die diese Website gesendet hat",
  chkChallenge: "Die signierte Challenge ist die, die diese Website berechnet hat",
  chkType: "`clientDataJSON.type` ist {type}",
  chkOrigin: "`clientDataJSON.origin` ist die Signierseite, die diese Website akzeptiert",
  chkRpId: "`authenticatorData` beginnt mit dem SHA-256-Hash der rpId",
  chkUv: "Das Flag „Benutzer verifiziert“ ist gesetzt",
  chkSignature: "Die Signatur lässt sich mit dem öffentlichen Schlüssel des Passkeys verifizieren",
  chkSignatureUnknown:
    "Diese Website kennt den öffentlichen Schlüssel dieses Passkeys nicht. Die Website erfährt ihn, wenn Sie den Passkey hier erstellen.",
  chkKey: "Der Schlüssel in der Attestierung ist der `publicKey` der Antwort",
  chkShape: "Die Antwort hat die Form, die die Spezifikation vorgibt",

  // ---- versions (DEPLOY.md §1.2) ----
  versionsTitle: "Versionen",
  versionsLead:
    "Eine Version besteht aus drei Dateien unter `b/<H>/`, wobei `H` der SHA-256-Hash von `sign.html` ist. Eine veröffentlichte Version ändert sich nie. Es gibt keine Adresse für „die neueste“: Eine Wallet nennt die Version, die sie öffnet.",
  versionsLoading: "`releases.json` wird gelesen…",
  versionsError: "`releases.json` konnte nicht gelesen werden: {error}",
  versionsEmpty: "Es ist noch keine Version veröffentlicht.",
  colVersion: "Version `H`",
  colDate: "Datum",
  colSource: "Quell-Commit",
  colStatus: "Status",
  statusValid: "nicht widerrufen",
  statusRevoked: "widerrufen",
  dirty: "mit nicht eingecheckten Änderungen gebaut",
  unknown: "unbekannt",
  openVersion: "Öffnen",
  hashHere: "Hier hashen",
  hashHereOk: "SHA-256 stimmt mit `H` überein",
  hashHereBad: "SHA-256 ist {got}",
  verifyTitle: "Eine Version selbst prüfen",
  verifyLead: "Von dieser Website brauchen Sie nur die Dateien.",
  verify1Title: "sign.html hashen",
  verify1: "Laden Sie `b/<H>/sign.html` herunter und berechnen Sie den SHA-256-Hash. Er muss gleich `H` sein.",
  verify2Title: "SRI legt den Rest fest",
  verify2:
    "Die Datei `sign.html` lädt ihr einziges Skript und ihr einziges Stylesheet mit `integrity=\"sha256-…\"`. Der Browser führt nichts aus, dessen Hash abweicht, und die Richtlinie der Seite verbietet jede Netzwerkanfrage.",
  verify3Title: "Aus dem Quellcode neu bauen",
  verify3:
    "Der Build ist reproduzierbar: Derselbe Quell-Commit, gebaut mit `bun run build.ts` und Bun {bun}, ergibt auf jedem Rechner dasselbe `H`. Der Quellcode ist noch nicht öffentlich; sobald er es ist, ist der Neubau die dritte Prüfung, die jeder selbst vornehmen kann.",
  verifyHere: "Die Schaltfläche „Hier hashen“ führt Code aus, den diese Website ausliefert. Die Befehle oben tun das nicht.",
  siteNoThirdParty: "Die Dateien, die diese Website ausliefert, laden nichts von einem anderen Server.",

  // ---- the developers page ----
  devTitle: "Integration",
  devLead:
    "Ihre Wallet berechnet bereits die Challenge, die ihr Smart Contract prüfen wird. Schicken Sie der Signierseite das Rezept dieser Challenge und den Wert, den Sie erwarten.",
  devOwn:
    "signthis.dev ist eine Demonstration. Für echte Konten [betreiben Sie die Seite auf Ihrer eigenen Domain](doc:deploy) oder bauen die Chrome-Erweiterung aus diesem Repository und laden sie. Andere Erweiterungen können ihre Seite nicht verändern. Sie nutzt standardmäßig `getvela.app` und `signthis.getvela.app` von Vela Wallet und nimmt jede Domain, die Sie kontrollieren, als `rpId` an. Ein Passkey kann nur von Seiten auf der Domain verwendet werden, zu der er gehört.",
  ruleLabel: "Die Regel",
  rule: "Die Anfrage gibt an, woraus die Challenge besteht. Die Seite zeigt jeden Bestandteil, bildet die Challenge selbst und signiert nur diese.",
  devForTitle: "Für",
  devFor:
    "Wallets und Apps, deren Ethereum-Smart-Contract-Konten mit Passkeys signiert werden. Die Seite kennt kein Konto und keinen Signaturalgorithmus: Beides kommt mit der Anfrage.",
  dev1Title: "Die Anfrage schreiben",
  dev1:
    "Das Rezept gibt an, woraus die Challenge besteht; `expect` ist die Challenge, die Sie berechnet haben. Hier eine Anmeldung mit einer Text-Challenge.",
  dev2Title: "Die Anfrage senden",
  dev2:
    "Öffnen Sie die Seite mit `#ch=post`, warten Sie auf `ready` und senden Sie die Anfrage als String. Eine native App schreibt sie stattdessen in die Adresse: `#r=<base64url(request)>`.",
  dev3Title: "Die Antwort lesen",
  dev3: "Die Antwort enthält die `id` der Anfrage, den SHA-256-Hash der Anfrage-Bytes und die Ausgabe des Authenticators, unverändert.",
  dev4Title: "Die Antwort prüfen",
  dev4: "Eine Antwort kann unterwegs gefälscht oder verändert werden. Prüfen Sie vor der Verwendung, dass:",
  devCheck1: "`id` zu einer offenen Anfrage gehört und `requestHash` zu dieser Anfrage passt;",
  devCheck2: "`clientDataJSON.challenge` die Challenge ist, die Sie berechnet haben, und `type` gleich `webauthn.get` oder `webauthn.create` ist;",
  devCheck3: "`authenticatorData` mit dem SHA-256-Hash der rpId beginnt und das UV-Flag gesetzt hat;",
  devCheck4: "`clientDataJSON.origin` eine Signierseite ist, die Sie akzeptieren;",
  devCheck5: "sich die Signatur mit einem Schlüssel des Kontos verifizieren lässt.",
  docsTitle: "Die Spezifikation",
  docsLanguages: "Die Dokumente sind auf Englisch und in vereinfachtem Chinesisch verfasst; die Links öffnen die englische Fassung.",
  docSpecName: "Protokoll",
  docChannelsName: "Kanäle",
  docDeployName: "Bereitstellung",
  docExamplesName: "Beispiele",
  docTokensName: "Token",


  // ---- footer and document pages ----
  footerStatus: "SignThis folgt SIGNTHIS-PROTOCOL-002.",
  docContents: "Inhalt",
};

/** Keys whose text is the same as the English on purpose. */
export const sameAsEnglish: readonly Key[] = ["navDemo", "slipToken", "cardChannels", "colVersion", "colStatus", "devTitle"];
