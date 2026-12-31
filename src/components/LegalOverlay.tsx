import React from "react";
import { X, Shield, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBackToClose } from "../lib/backToClose";

export type LegalType = "impressum" | "datenschutz" | "nutzung";

const LEGAL_STAND = "Dezember 2026";

function Sec({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="font-bold text-slate-900 text-base">{title}</h3>
      {children}
    </section>
  );
}

interface LegalOverlayProps {
  type: LegalType | null;
  onClose: () => void;
}

export function LegalOverlay({ type, onClose }: LegalOverlayProps) {
  useBackToClose(!!type, onClose);
  if (!type) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200/80 max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-700 flex items-center justify-center shrink-0">
              {type === "datenschutz" ? <Shield size={18} /> : <FileText size={18} />}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">
                {type === "impressum" ? "Impressum" : type === "nutzung" ? "Nutzungsbedingungen" : "Datenschutzerklärung"}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {type === "impressum" ? "Rechtliche Informationen der CoachCanvas Web-App" : `Stand: ${LEGAL_STAND}`}
              </p>
            </div>
          </div>
          <Button aria-label="Schließen" variant="ghost" size="icon" onClick={onClose} className="rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-700 cursor-pointer">
            <X size={18} />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-slate-600 text-sm leading-relaxed scrollbar-thin scrollbar-thumb-slate-200">
          {type === "impressum" ? (
            <div className="space-y-4">
              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-base">Angaben gemäß § 5 DDG</h3>
                <p className="text-slate-700 font-semibold text-base">Lennard Berning</p>
                <p className="text-slate-600">
                  Dachsweg 36<br />
                  48607 Ochtrup
                </p>
              </section>

              <hr className="border-slate-100" />

              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-base">Kontakt</h3>
                <p className="flex flex-col tabular-nums">
                  <span><strong className="text-slate-800">Telefon:</strong> 015142370955</span>
                  <span><strong className="text-slate-800">E-Mail:</strong> lennard.berning@gmx.de</span>
                </p>
              </section>

              <hr className="border-slate-100" />

              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-base">Verbraucher­streit­beilegung/Universal­schlichtungs­stelle</h3>
                <p className="text-slate-600 text-xs leading-relaxed">
                  Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.
                </p>
              </section>

              <hr className="border-slate-100" />

              <section className="space-y-2">
                <h3 className="font-semibold text-slate-800 text-xs">Haftung für Inhalte</h3>
                <p className="text-slate-600 text-xs">
                  Als Diensteanbieter sind wir gemäß § 7 Abs. 1 DDG für eigene Inhalte auf diesen Seiten nach den allgemeinen Gesetzen verantwortlich. Nach §§ 8 bis 10 DDG sind wir als Diensteanbieter jedoch nicht verpflichtet, übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige Tätigkeit hinweisen. Verpflichtungen zur Entfernung oder Sperrung der Nutzung von Informationen nach den allgemeinen Gesetzen bleiben hiervon unberührt.
                </p>
              </section>
            </div>
          ) : type === "nutzung" ? (
            <div className="space-y-5">
              <Sec title="1. Geltung">
                <p>
                  Diese Bedingungen gelten für die Nutzung der Web-App CoachCanvas. Anbieter ist die im Impressum genannte Person. Mit der Registrierung bzw. Anmeldung akzeptierst du diese Bedingungen.
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="2. Leistungen">
                <p>
                  CoachCanvas ist ein Werkzeug für Trainer zur Planung von Übungen, Einheiten und Wochen sowie zur Organisation von Mannschaften. Die Nutzung ist kostenlos. Wir bemühen uns um eine ständige Verfügbarkeit, können diese aber nicht garantieren. Funktionen können geändert, erweitert oder eingestellt werden.
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="3. Konto">
                <p>
                  Halte deine Zugangsdaten geheim und gib dein Konto nicht an andere weiter. Freischaltung, Rollen und Mannschaftszuordnung werden von den Administratoren vergeben.
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="4. Spielerdaten – deine Pflichten">
                <p>Wenn du Spielerdaten (Kader, Anwesenheit, Spielzeit) einträgst, bestätigst du:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Du handelst als Trainer bzw. Betreuer im Auftrag deines Vereins und mit dessen Wissen.</li>
                  <li>Du trägst nur ein, was für Training und Spielbetrieb nötig ist – möglichst nur Vornamen und Rückennummern.</li>
                  <li>Du trägst <strong className="text-slate-800">keine Gesundheitsdaten</strong> (z. B. Verletzungen, Krankheiten), Kontaktdaten, Fotos oder sonstige sensible Angaben ein – auch nicht in Notiz- oder Freitextfeldern.</li>
                  <li>Du informierst deinen Verein auf Nachfrage über die Nutzung von CoachCanvas und gibst Lösch- oder Auskunftswünsche von Spielern bzw. Eltern weiter.</li>
                </ul>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="5. Verarbeitung im Auftrag (Art. 28 DSGVO)">
                <p>
                  Für Spielerdaten ist der jeweilige Verein Verantwortlicher; CoachCanvas verarbeitet sie in seinem Auftrag. Mit der Nutzung durch einen Trainer des Vereins gilt dafür Folgendes als vereinbart:
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong className="text-slate-800">Gegenstand und Zweck:</strong> Speicherung und Anzeige von Kader-, Anwesenheits- und Spielzeitdaten zur Organisation von Training und Spielbetrieb, für die Dauer der Nutzung.</li>
                  <li><strong className="text-slate-800">Betroffene und Daten:</strong> Spieler der Mannschaft; Name/Vorname, Rückennummer, Jahrgang, Anwesenheitsstatus, Einsatzzeiten.</li>
                  <li><strong className="text-slate-800">Weisungen:</strong> Die Daten werden nur zur Bereitstellung der App verarbeitet, nicht für eigene Zwecke, nicht für Werbung und nicht zur Weitergabe an Dritte.</li>
                  <li><strong className="text-slate-800">Vertraulichkeit:</strong> Zugriff haben nur der Anbieter und die vom Verein bzw. den Administratoren freigeschalteten Trainer; alle sind zur Vertraulichkeit verpflichtet.</li>
                  <li><strong className="text-slate-800">Sicherheit:</strong> verschlüsselte Übertragung (HTTPS), Anmeldung mit Passwort oder Google-Konto, Zugriffsregeln je Mannschaft und Rolle, Speicherung bei Google Firebase.</li>
                  <li><strong className="text-slate-800">Unterauftragsverarbeiter:</strong> Google Ireland Limited (Firebase) und Netlify, Inc. (Hosting). Über neue Unterauftragsverarbeiter informieren wir in dieser Erklärung; der Verein kann widersprechen.</li>
                  <li><strong className="text-slate-800">Unterstützung:</strong> Wir helfen dem Verein bei Anfragen von Betroffenen (Auskunft, Berichtigung, Löschung) und melden Datenschutzverletzungen unverzüglich.</li>
                  <li><strong className="text-slate-800">Löschung:</strong> Auf Verlangen des Vereins oder nach Ende der Nutzung werden die Spielerdaten gelöscht.</li>
                  <li><strong className="text-slate-800">Nachweise:</strong> Auf Anfrage stellen wir dem Verein die Informationen zur Verfügung, die er zum Nachweis dieser Pflichten braucht.</li>
                </ul>
                <p className="text-slate-600 text-xs">
                  Wünscht ein Verein einen gesonderten, unterschriebenen Vertrag, schließen wir diesen gern ab.
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="6. Inhalte">
                <p>
                  Du bist für die Inhalte verantwortlich, die du einstellst, und darfst nur Inhalte hochladen, an denen du die nötigen Rechte hast. Übungen und Pläne, die du erstellst, können je nach Freigabe auch von anderen Trainern deines Vereins gesehen und genutzt werden.
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="7. Haftung">
                <p>
                  Da die Nutzung kostenlos ist, haften wir nur für Vorsatz und grobe Fahrlässigkeit sowie unbeschränkt bei Verletzung von Leben, Körper oder Gesundheit. Für Datenverlust haften wir nicht, soweit er durch übliche Sicherungsmaßnahmen des Nutzers vermeidbar gewesen wäre.
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="8. Ende der Nutzung">
                <p>
                  Du kannst die Nutzung jederzeit beenden und die Löschung deines Kontos per E-Mail verlangen. Wir können Konten bei Verstößen gegen diese Bedingungen sperren oder löschen. Änderungen dieser Bedingungen werden in der App bekannt gegeben.
                </p>
              </Sec>
            </div>
          ) : (
            <div className="space-y-5">
              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-base">1. Datenschutz auf einen Blick</h3>
                <p>
                  Die Betreiber dieser Anwendung nehmen den Schutz Ihrer persönlichen Daten sehr ernst. Wir behandeln Ihre personenbezogenen Daten vertraulich und entsprechend den gesetzlichen Datenschutzvorschriften sowie dieser Datenschutzerklärung.
                </p>
                <p>
                  Wenn Sie diese Anwendung nutzen, werden verschiedene personenbezogene Daten erhoben. Personenbezogene Daten sind Daten, mit denen Sie persönlich identifiziert werden können. Die vorliegende Datenschutzerklärung erläutert, welche Daten wir erheben und wofür wir sie nutzen.
                </p>
              </section>

              <hr className="border-slate-100" />

              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-base">2. Verantwortlicher</h3>
                <p>
                  Verantwortlich für die Datenverarbeitung in dieser App ist (für Spielerdaten siehe Abschnitt 7):
                </p>
                <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200/70">
                  <p className="font-bold text-slate-800">Lennard Berning</p>
                  <p className="text-slate-600">
                    Dachsweg 36<br />
                    48607 Ochtrup
                  </p>
                  <p className="text-slate-600 mt-1">
                    E-Mail: lennard.berning@gmx.de
                  </p>
                </div>
              </section>

              <hr className="border-slate-100" />

              <Sec title="3. Hosting">
                <p>
                  Die App wird bei Netlify, Inc. (USA) gehostet. Beim Aufruf verarbeitet Netlify technisch notwendige Zugriffsdaten (z. B. IP-Adresse, Zeitpunkt, aufgerufene Seite, Browsertyp), um die Seite auszuliefern und vor Missbrauch zu schützen. Rechtsgrundlage ist unser berechtigtes Interesse an einem sicheren und stabilen Betrieb (Art. 6 Abs. 1 lit. f DSGVO).
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="4. Benutzerkonto und Anmeldung">
                <p>
                  Für die Nutzung ist ein Konto nötig. Wir speichern dabei Name, E-Mail-Adresse, Verein, zugeordnete Mannschaft(en) und Rolle. Bei der Anmeldung mit Google erhalten wir von Google Name und E-Mail-Adresse. Rechtsgrundlage ist die Bereitstellung der App (Art. 6 Abs. 1 lit. b DSGVO).
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="5. Google Firebase">
                <p>
                  Für Anmeldung (Firebase Authentication) und Speicherung (Cloud Firestore) nutzen wir Google Firebase, Anbieter: Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland. Google verarbeitet die Daten in unserem Auftrag (Art. 28 DSGVO). Dabei kann eine Übermittlung in die USA nicht ausgeschlossen werden. Google ist nach dem EU-US Data Privacy Framework zertifiziert; ergänzend gelten die Standardvertragsklauseln der EU-Kommission.
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="6. Trainingsinhalte">
                <p>
                  Übungen, Trainingseinheiten, Wochen- und Saisonpläne, Bewertungen und Notizen werden gespeichert, damit du und die Trainer deiner Mannschaft damit arbeiten können. Sie enthalten in der Regel keine personenbezogenen Daten außer dem Namen des Erstellers.
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="7. Spielerdaten (Kader, Anwesenheit, Spielzeit)">
                <p>
                  Trainer können für ihre Mannschaft einen Kader anlegen und damit Anwesenheit und Spielminuten erfassen. Gespeichert werden:
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Name bzw. Vorname, Rückennummer und – falls eingetragen – Jahrgang,</li>
                  <li>Anwesenheit je Trainingseinheit („Da“, „Entschuldigt“, „Fehlt“),</li>
                  <li>Einsatzzeiten, Ein- und Auswechslungen aus dem Spielzeit-Tracker.</li>
                </ul>
                <p>
                  <strong className="text-slate-800">Gesundheitsdaten werden nicht erfasst</strong> – auch Gründe für ein Fehlen (z. B. Verletzung oder Krankheit) werden bewusst nicht gespeichert. Kontaktdaten, Fotos oder Geburtsdaten von Spielern werden nicht abgefragt.
                </p>
                <p>
                  Zweck ist die Trainings- und Spielorganisation der Mannschaft. Sehen können diese Daten nur die Trainer der jeweiligen Mannschaft und die Administratoren der App; sie sind nicht in Teilen-Links und Ausdrucken enthalten.
                </p>
                <p>
                  Die Spielerdaten werden von den Trainern im Rahmen ihrer Tätigkeit für ihren Verein eingegeben. Verantwortlicher für diese Daten ist der jeweilige Verein; CoachCanvas verarbeitet sie in dessen Auftrag (Art. 28 DSGVO, siehe Nutzungsbedingungen, Abschnitt 5). Rechtsgrundlage ist das berechtigte Interesse des Vereins an der Organisation des Trainings- und Spielbetriebs (Art. 6 Abs. 1 lit. f DSGVO) bzw. die Vereinsmitgliedschaft (Art. 6 Abs. 1 lit. b DSGVO). Da viele Spieler minderjährig sind, beschränken wir die Daten auf das Nötigste.
                </p>
                <p>
                  Spieler bzw. ihre Eltern können sich mit Fragen oder Löschwünschen an ihren Trainer, ihren Verein oder direkt an uns (siehe Abschnitt 2) wenden.
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="8. Teilen-Links">
                <p>
                  Trainer können Übungen, Einheiten und Pläne über einen Link teilen. Wer den Link kennt, kann den geteilten Inhalt ohne Anmeldung ansehen. Geteilt werden nur Trainingsinhalte, keine Kader- oder Anwesenheitsdaten.
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="9. Feedback-Formular">
                <p>
                  Über „Feedback geben“ gelangst du zu einem Formular von Google Forms (Google Ireland Limited). Es öffnet sich erst nach deinem Klick in einem neuen Fenster; dort gilt die Datenschutzerklärung von Google.
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="10. Eingebundene Bilder">
                <p>
                  Das Logo wird derzeit vom Bilddienst postimages.org (i.postimg.cc) geladen, einige wählbare Hintergrundbilder von Unsplash (images.unsplash.com). Beim Laden erhalten diese Dienste deine IP-Adresse. Rechtsgrundlage ist unser berechtigtes Interesse an einer einheitlichen Darstellung (Art. 6 Abs. 1 lit. f DSGVO).
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="11. Cookies und lokaler Speicher">
                <p>
                  Die App setzt keine Werbe- oder Tracking-Cookies und nutzt keine Analysedienste. Im Browser („Local Storage“, „IndexedDB“) werden nur technisch notwendige Daten gespeichert, z. B. der Anmeldestatus und Einstellungen wie „Einführung gesehen“. Dafür ist keine Einwilligung nötig (§ 25 Abs. 2 Nr. 2 TDDDG).
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="12. Speicherdauer">
                <p>
                  Kontodaten speichern wir, solange das Konto besteht. Trainingsinhalte und Spielerdaten bleiben gespeichert, bis sie von einem Trainer oder Administrator gelöscht werden oder der Verein bzw. der Betroffene die Löschung verlangt. Nach Löschung eines Kontos werden die zugehörigen Profildaten entfernt.
                </p>
              </Sec>

              <hr className="border-slate-100" />

              <Sec title="13. Deine Rechte">
                <p>
                  Du hast das Recht auf Auskunft, Berichtigung, Löschung und Einschränkung der Verarbeitung, auf Datenübertragbarkeit sowie das Recht, der Verarbeitung auf Grundlage berechtigter Interessen zu widersprechen (Art. 15–21 DSGVO). Eine formlose E-Mail an die oben genannte Adresse genügt.
                </p>
                <p>
                  Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, z. B. bei der Landesbeauftragten für Datenschutz und Informationsfreiheit Nordrhein-Westfalen.
                </p>
              </Sec>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 flex justify-end bg-slate-50/70">
          <Button 
            onClick={onClose} 
            className="px-5 h-9 bg-slate-900 hover:bg-slate-800 text-white text-xs rounded-xl font-semibold transition-colors cursor-pointer"
          >
            Schließen
          </Button>
        </div>

      </div>
    </div>
  );
}
