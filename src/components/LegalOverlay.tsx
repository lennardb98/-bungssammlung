import React from "react";
import { X, Shield, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LegalOverlayProps {
  type: "impressum" | "datenschutz" | null;
  onClose: () => void;
}

export function LegalOverlay({ type, onClose }: LegalOverlayProps) {
  if (!type) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            {type === "impressum" ? (
              <div className="p-2.5 bg-emerald-100 text-emerald-700 rounded-xl">
                <FileText size={20} />
              </div>
            ) : (
              <div className="p-2.5 bg-blue-100 text-blue-700 rounded-xl">
                <Shield size={20} />
              </div>
            )}
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                {type === "impressum" ? "Impressum" : "Datenschutzerklärung"}
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Rechtliche Informationen der CoachCanvas Web-App
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="rounded-xl hover:bg-slate-200 text-slate-500">
            <X size={20} />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-slate-600 text-sm leading-relaxed scrollbar-thin scrollbar-thumb-slate-200">
          {type === "impressum" ? (
            <div className="space-y-4">
              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-base">Angaben gemäß § 5 TMG</h3>
                <p className="text-slate-700 font-semibold text-lg">Lennard Berning</p>
                <p className="text-slate-600">
                  Dachsweg 36<br />
                  48607 Ochtrup
                </p>
              </section>

              <hr className="border-slate-100" />

              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-base">Kontakt</h3>
                <p className="flex flex-col">
                  <span><strong className="text-slate-800">Telefon:</strong> 015142370955</span>
                  <span><strong className="text-slate-800">E-Mail:</strong> lennard.berning@gmx.de</span>
                </p>
              </section>

              <hr className="border-slate-100" />

              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-base">Verbraucher­streit­beilegung/Universal­schlichtungs­stelle</h3>
                <p className="text-slate-500 text-xs leading-relaxed">
                  Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.
                </p>
              </section>

              <hr className="border-slate-100" />

              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-400">Haftung für Inhalte</h3>
                <p className="text-slate-500 text-xs">
                  Als Diensteanbieter sind wir gemäß § 7 Abs.1 TMG für eigene Inhalte auf diesen Seiten nach den allgemeinen Gesetzen verantwortlich. Nach §§ 8 bis 10 TMG sind wir als Diensteanbieter jedoch nicht verpflichtet, übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige Tätigkeit hinweisen. Verpflichtungen zur Entfernung oder Sperrung der Nutzung von Informationen nach den allgemeinen Gesetzen bleiben hiervon unberührt.
                </p>
              </section>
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
                  Der Verantwortliche für die Datenverarbeitung auf dieser Website ist:
                </p>
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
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

              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-base">3. Datenerfassung in dieser App</h3>
                <h4 className="font-semibold text-slate-800 mt-2">A. Registrierung und Benutzerprofil</h4>
                <p>
                  Für die Nutzung der CoachCanvas-Plattform ist eine Registrierung erforderlich. Dabei erfassen wir Ihre E-Mail-Adresse sowie Ihren Namen und Ihren Verein. Dies dient der Verifizierung Ihrer Berechtigung sowie der Bereitstellung personalisierter Funktionen (z.B. Erstellung und Planung von Trainingseinheiten).
                </p>
                
                <h4 className="font-semibold text-slate-800 mt-2">B. Firebase Firestore und Authentication</h4>
                <p>
                  Diese Anwendung nutzt Dienste der Google Firebase Platform (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland) für die sichere Nutzeranmeldung und Datenbank-Speicherung:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-slate-500 text-xs">
                  <li><strong>Firebase Authentication:</strong> Verwaltet Benutzerkonten und Passwörter sicher im Einklang mit europäischen Sicherheitsstandards.</li>
                  <li><strong>Firebase Firestore:</strong> Cloud-Datenbank zum Speichern Ihrer erstellten Taktiken, Periodisierungen und Einheiten.</li>
                </ul>
                <p className="text-slate-500 text-xs">
                  Die Datenverarbeitung basiert auf Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung bzw. vorvertragliche Maßnahmen) sowie unserem berechtigten Interesse (Art. 6 Abs. 1 lit. f DSGVO) an einem stabilen und sicheren Systembetrieb.
                </p>
              </section>

              <hr className="border-slate-100" />

              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-base">4. Cookies und Local Storage</h3>
                <p>
                  Unsere App verwendet so genannte „Local Storage“ und „Session Storage“ Mechanismen des Webbrowsers, um Ihren Login-Status aufrechtzuerhalten und Ihre Sitzung zu sichern. Es handelt sich hierbei um technisch notwendige Daten, ohne die die Funktionsweise von CoachCanvas (Benutzer-Login) nicht möglich wäre.
                </p>
              </section>

              <hr className="border-slate-100" />

              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-base">5. Ihre Rechte</h3>
                <p>
                  Sie haben jederzeit das Recht, unentgeltlich Auskunft über Herkunft, Empfänger und Zweck Ihrer gespeicherten personenbezogenen Daten zu erhalten. Sie haben außerdem ein Recht, die Berichtigung oder Löschung dieser Daten zu verlangen.
                </p>
                <p>
                  Hierzu sowie zu weiteren Fragen zum Thema Datenschutz können Sie sich jederzeit unter der im Impressum angegebenen Adresse an uns wenden. Des Weiteren steht Ihnen ein Beschwerderecht bei der zuständigen Aufsichtsbehörde zu.
                </p>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex justify-end bg-slate-50/50">
          <Button 
            onClick={onClose} 
            className="px-6 h-11 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold transition-all shadow-md active:scale-95 cursor-pointer"
          >
            Schließen
          </Button>
        </div>

      </div>
    </div>
  );
}
