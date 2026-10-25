/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UploadTab } from "./components/UploadTab";
import { BrowseTab } from "./components/BrowseTab";
import { DesignerTab } from "./components/DesignerTab";
import { SessionsTab } from "./components/SessionsTab";
import { PeriodizationTab } from "./components/PeriodizationTab";
import { ChangingTeamsTab } from "./components/ChangingTeamsTab";
import { LandingPageTab } from "./components/LandingPageTab";
import { SharedSessionView } from "./components/SharedSessionView";
import { SharedPeriodizationView } from "./components/SharedPeriodizationView";
import { SharedExerciseView } from "./components/SharedExerciseView";
import { SharedWeeklyPlanView } from "./components/SharedWeeklyPlanView";
import { HiddenStatsTable } from "./components/HiddenStatsTable";
import { TutorialOverlay } from "./components/TutorialOverlay";
import { AuthProvider, useAuth } from "./components/AuthProvider";
import { UserManagement } from "./components/UserManagement";
import { MatchdayPrepTab } from "./components/MatchdayPrepTab";
import { UserProfileModal } from "./components/UserProfileModal";
import { DailyExerciseFeedbackModal } from "./components/DailyExerciseFeedbackModal";
import { LegalOverlay } from "./components/LegalOverlay";
import { CookieBanner } from "./components/CookieBanner";
import { Search, Folder, PenTool, UploadCloud, Calendar, Menu, X, Users, LogOut, LogIn, ChevronLeft, ChevronRight, Layers, UserCheck, Shuffle, Sparkles, User, Settings, AlertTriangle, Save, Loader2, MessageSquareHeart, ExternalLink, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Exercise, ClubSetting } from "@/types";
import { deserializeData } from "./lib/shareUtils";
import { subscribeToClubSettings } from "@/lib/db";

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

function formatUserRole(role?: string) {
  switch (role) {
    case 'standard_abo': return 'Standard-Abo';
    case 'superuser': return 'Superuser';
    case 'admin': return 'Admin';
    case 'vereinsadmin': return 'Vereinsadmin';
    case 'cheftrainer': return 'Cheftrainer';
    case 'trainer': return 'Trainer';
    case 'neuanmeldung': return 'Neuanmeldung';
    default: return role || 'Trainer';
  }
}

function AppContent() {
  const { user, profile, loading, signIn, signInWithEmail, signUpWithEmail, registerUserProfile, logout, isSuperuser, isAdmin, isStandardAbo } = useAuth();
  const [activeTab, setActiveTab] = useState(() => (profile?.role === 'standard_abo' ? 'browse' : 'overview'));
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState<"impressum" | "datenschutz" | null>(null);
  const [editExercise, setEditExercise] = useState<Exercise | null>(null);

  // Periodization & Designer unsaved state tracking & navigation guard
  const [periodizationHasUnsaved, setPeriodizationHasUnsaved] = useState(false);
  const periodizationSaveRef = useRef<(() => Promise<any>) | null>(null);
  const [designerHasUnsaved, setDesignerHasUnsaved] = useState(false);
  const designerSaveRef = useRef<(() => Promise<any>) | null>(null);
  const [unsavedSource, setUnsavedSource] = useState<"periodization" | "designer">("periodization");
  const [isUnsavedTabModalOpen, setIsUnsavedTabModalOpen] = useState(false);
  const [pendingTabChange, setPendingTabChange] = useState<string | null>(null);
  const [savingPeriodizationInTabChange, setSavingPeriodizationInTabChange] = useState(false);
  const [sharedSessionId, setSharedSessionId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get("sharedSessionId");
    }
    return null;
  });
  const [sharedPeriodizationId, setSharedPeriodizationId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get("sharedPeriodizationId");
    }
    return null;
  });
  const [sharedExerciseId, setSharedExerciseId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get("sharedExerciseId");
    }
    return null;
  });
  const [sharedWeeklyPlanId, setSharedWeeklyPlanId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get("sharedWeeklyPlanId");
    }
    return null;
  });

  // Client-side, database-free hash sharing states
  const [sharedWeeklyPlanData, setSharedWeeklyPlanData] = useState<any | null>(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      try {
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const d = hashParams.get("sharedWeeklyPlanData") || hashParams.get("weeklyPlan");
        if (d) return deserializeData(d);
      } catch (e) {
        console.error("Error decoding weekly plan data from initial URL hash", e);
      }
    }
    return null;
  });
  const [sharedExerciseData, setSharedExerciseData] = useState<any | null>(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      try {
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const d = hashParams.get("sharedExerciseData") || hashParams.get("exercise");
        if (d) return deserializeData(d);
      } catch (e) {
        console.error("Error decoding exercise data from initial URL hash", e);
      }
    }
    return null;
  });
  const [sharedSessionData, setSharedSessionData] = useState<any | null>(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      try {
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const d = hashParams.get("sharedSessionData") || hashParams.get("session");
        if (d) return deserializeData(d);
      } catch (e) {
        console.error("Error decoding session data from initial URL hash", e);
      }
    }
    return null;
  });
  const [sharedPeriodizationData, setSharedPeriodizationData] = useState<any | null>(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      try {
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const d = hashParams.get("sharedPeriodizationData") || hashParams.get("plan");
        if (d) return deserializeData(d);
      } catch (e) {
        console.error("Error decoding plan data from initial URL hash", e);
      }
    }
    return null;
  });

  const [isStatsTableOpen, setIsStatsTableOpen] = useState(false);
  const [isGuestLoggingIn, setIsGuestLoggingIn] = useState(false);
  const [sessionPrefill, setSessionPrefill] = useState<any | null>(null);
  const [sessionToEditId, setSessionToEditId] = useState<string | null>(null);
  const [clubSettings, setClubSettings] = useState<ClubSetting[]>([]);

  // Subscribe to club branding / settings
  useEffect(() => {
    const unsub = subscribeToClubSettings((loadedSettings) => {
      setClubSettings(loadedSettings);
    });
    return () => unsub();
  }, []);

  const activeClubSetting = React.useMemo(() => {
    if (!clubSettings || clubSettings.length === 0) return null;
    if (profile?.verein?.trim()) {
      const match = clubSettings.find(
        (s) => s.verein.toLowerCase().trim() === profile.verein?.toLowerCase().trim() && s.backgroundImage
      );
      if (match) return match;
    }
    const meppen = clubSettings.find(s => s.verein.toLowerCase().includes("meppen") && s.backgroundImage);
    if (meppen) return meppen;
    return clubSettings.find((s) => Boolean(s.backgroundImage)) || null;
  }, [clubSettings, profile?.verein]);

  const [targetPeriodizationPlanId, setTargetPeriodizationPlanId] = useState<string | null>(null);
  const [targetPeriodizationWeekId, setTargetPeriodizationWeekId] = useState<string | null>(null);

  const handlePlanSessionDirect = (prefillData: any) => {
    setSessionPrefill(prefillData);
    if (prefillData?.periodizationLink) {
      setTargetPeriodizationPlanId(prefillData.periodizationLink.planId || null);
      setTargetPeriodizationWeekId(prefillData.periodizationLink.weekId || null);
    }
    setActiveTab("sessions");
  };

  const handleBackToPeriodization = (target?: { planId?: string; weekId?: string }) => {
    if (target?.planId) {
      setTargetPeriodizationPlanId(target.planId);
    }
    if (target?.weekId) {
      setTargetPeriodizationWeekId(target.weekId);
    }
    handleTabChange("periodization");
  };

  const handleEditSessionDirect = (sessionId: string) => {
    setSessionToEditId(sessionId);
    setActiveTab("sessions");
  };

  useEffect(() => {
    const handleEditEvent = (e: any) => {
      if (e.detail?.sessionId) {
        handleEditSessionDirect(e.detail.sessionId);
      }
    };
    window.addEventListener("coachcanvas:edit-session" as any, handleEditEvent);
    return () => {
      window.removeEventListener("coachcanvas:edit-session" as any, handleEditEvent);
    };
  }, []);
  
  // Auth Form State
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [verein, setVerein] = useState("");
  const [authError, setAuthError] = useState("");

  const clickCountRef = useRef(0);
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handleUrlState = () => {
      const params = new URLSearchParams(window.location.search);
      setSharedSessionId(params.get("sharedSessionId"));
      setSharedPeriodizationId(params.get("sharedPeriodizationId"));
      setSharedExerciseId(params.get("sharedExerciseId"));
      setSharedWeeklyPlanId(params.get("sharedWeeklyPlanId"));

      // Hash parsing
      const hash = window.location.hash;
      if (hash) {
        try {
          const hashParams = new URLSearchParams(hash.substring(1));
          const wData = hashParams.get("sharedWeeklyPlanData") || hashParams.get("weeklyPlan");
          const exData = hashParams.get("sharedExerciseData") || hashParams.get("exercise");
          const sData = hashParams.get("sharedSessionData") || hashParams.get("session");
          const pData = hashParams.get("sharedPeriodizationData") || hashParams.get("plan");

          setSharedWeeklyPlanData(wData ? deserializeData(wData) : null);
          setSharedExerciseData(exData ? deserializeData(exData) : null);
          setSharedSessionData(sData ? deserializeData(sData) : null);
          setSharedPeriodizationData(pData ? deserializeData(pData) : null);
        } catch (e) {
          console.error("Error parsing URL hashchange or popstate", e);
        }
      } else {
        setSharedWeeklyPlanData(null);
        setSharedExerciseData(null);
        setSharedSessionData(null);
        setSharedPeriodizationData(null);
      }
    };
    
    window.addEventListener('popstate', handleUrlState);
    window.addEventListener('hashchange', handleUrlState);
    // Bind initial query hash load
    handleUrlState();

    return () => {
      window.removeEventListener('popstate', handleUrlState);
      window.removeEventListener('hashchange', handleUrlState);
    };
  }, []);

  const handleGuestLogin = async () => {
    setAuthError("");
    try {
      const guestEmail = "gast@coachcanvas.de";
      const guestPassword = "gastcoachcanvas";
      
      try {
        await signInWithEmail(guestEmail, guestPassword);
      } catch (signInErr: any) {
        if (signInErr.code === 'auth/user-not-found' || signInErr.code === 'auth/invalid-credential') {
          await signUpWithEmail(guestEmail, guestPassword, "Gast-Trainer");
        } else {
          throw signInErr;
        }
      }
    } catch (err: any) {
      console.error("Guest login failed:", err);
      setAuthError("Fehler beim Erstellen des Gast-Zugangs: " + err.message);
    }
  };

  useEffect(() => {
    if (!loading && !user) {
      const hasSharedId = sharedSessionId || sharedPeriodizationId || sharedExerciseId;
      if (hasSharedId) {
        const autoLogin = async () => {
          setIsGuestLoggingIn(true);
          try {
            await handleGuestLogin();
          } catch (e) {
            console.error("Auto guest login error:", e);
          } finally {
            setIsGuestLoggingIn(false);
          }
        };
        autoLogin();
      }
    }
  }, [loading, user, sharedSessionId, sharedPeriodizationId, sharedExerciseId]);

  useEffect(() => {
    if (isStandardAbo && activeTab !== 'browse' && activeTab !== 'designer' && activeTab !== 'periodization') {
      setActiveTab('browse');
    }
  }, [isStandardAbo, activeTab]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (designerHasUnsaved || periodizationHasUnsaved) {
        e.preventDefault();
        e.returnValue = "Du hast ungespeicherte Änderungen.";
        return e.returnValue;
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [designerHasUnsaved, periodizationHasUnsaved]);

  if (loading || isGuestLoggingIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-50/30 font-sans">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          {isGuestLoggingIn && (
            <p className="text-sm font-semibold text-emerald-600 animate-pulse">
              Gastzugang wird verbunden...
            </p>
          )}
        </div>
      </div>
    );
  }

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    try {
      if (authMode === 'signup') {
        if (!name.trim()) throw new Error("Bitte gib deinen Namen an.");
        if (!verein.trim()) throw new Error("Bitte gib deinen Verein an.");
        await signUpWithEmail(email, password, name.trim(), verein.trim());
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err: any) {
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setAuthError("E-Mail oder Passwort falsch.");
      } else if (err.code === 'auth/email-already-in-use') {
        setAuthError("Diese E-Mail Adresse wird bereits verwendet.");
      } else if (err.code === 'auth/weak-password') {
        setAuthError("Das Passwort ist zu schwach (min. 6 Zeichen).");
      } else {
        setAuthError(err.message);
      }
    }
  };

  if (sharedWeeklyPlanData) {
    return <SharedWeeklyPlanView planData={sharedWeeklyPlanData} />;
  }

  if (sharedPeriodizationData) {
    return <SharedPeriodizationView planData={sharedPeriodizationData} />;
  }

  if (sharedPeriodizationId) {
    return <SharedPeriodizationView planId={sharedPeriodizationId} />;
  }

  if (sharedSessionData) {
    return <SharedSessionView sessionData={sharedSessionData} />;
  }

  if (sharedSessionId) {
    return <SharedSessionView sessionId={sharedSessionId} />;
  }

  if (sharedExerciseData) {
    return <SharedExerciseView exerciseData={sharedExerciseData} />;
  }

  if (sharedExerciseId) {
    return <SharedExerciseView exerciseId={sharedExerciseId} />;
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-50/30 p-4">
        <Card className="max-w-md w-full p-8 space-y-6 rounded-3xl shadow-xl border-none">
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <img 
                src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
                alt="CoachCanvas Logo" 
                className="h-20 w-auto object-contain rounded-2xl"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tight">Coach<span className="text-emerald-500">Canvas</span></h1>
              <p className="text-slate-500 font-medium mt-1">
                {authMode === 'login' ? 'Willkommen zurück!' : 'Erstelle dein Konto'}
              </p>
            </div>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            {authMode === 'signup' && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase ml-1">Name</label>
                  <Input 
                    placeholder="Dein Name" 
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="h-12 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase ml-1">Verein</label>
                  <Input 
                    placeholder="Dein Verein / Klub" 
                    value={verein}
                    onChange={e => setVerein(e.target.value)}
                    className="h-12 rounded-xl"
                  />
                </div>
              </>
            )}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">E-Mail</label>
              <Input 
                type="email"
                placeholder="trainer@beispiel.de" 
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="h-12 rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Passwort</label>
              <Input 
                type="password"
                placeholder="••••••••" 
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="h-12 rounded-xl"
              />
            </div>

            {authError && <p className="text-xs text-red-500 font-medium px-1">{authError}</p>}

            <Button type="submit" className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-md transition-all">
              {authMode === 'login' ? 'Anmelden' : 'Registrieren'}
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-200" /></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2 text-slate-400 font-bold">Oder</span></div>
          </div>

          <div className="space-y-3">
            <Button onClick={signIn} variant="outline" className="w-full h-12 rounded-xl font-bold gap-3 border-slate-200 hover:bg-slate-50 transition-all">
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" />
              Mit Google anmelden
            </Button>
          </div>

          <p className="text-center text-sm text-slate-500">
            {authMode === 'login' ? 'Noch kein Konto?' : 'Bereits ein Konto?'}
            <button 
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'signup' : 'login');
                setAuthError("");
              }}
              className="ml-1 text-emerald-600 font-bold hover:underline"
            >
              {authMode === 'login' ? 'Jetzt registrieren' : 'Hier anmelden'}
            </button>
          </p>
        </Card>

        {/* Footer legal links on Login screen */}
        <div className="flex items-center justify-center gap-4 text-xs text-slate-400 font-bold mt-4">
          <button onClick={() => setShowLegalModal('impressum')} className="hover:text-emerald-600 transition-colors cursor-pointer">Impressum</button>
          <span>•</span>
          <button onClick={() => setShowLegalModal('datenschutz')} className="hover:text-emerald-600 transition-colors cursor-pointer">Datenschutz</button>
        </div>
      </div>
    );
  }

  if (user && !profile) {
    return (
      <CompleteRegistrationView 
        user={user} 
        registerUserProfile={registerUserProfile} 
        logout={logout} 
      />
    );
  }

  if (user && profile?.role === 'neuanmeldung') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-50/30 p-4">
        <Card className="max-w-md w-full p-8 space-y-6 rounded-3xl shadow-xl border-none text-center">
          <div className="space-y-4">
            <div className="flex justify-center">
              <UserCheck className="h-16 w-16 text-emerald-500 animate-pulse" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">Registrierung erfolgreich!</h1>
              <p className="text-slate-500 font-medium mt-2">
                Dein Account (<strong className="text-slate-700 font-bold">{user.email}</strong>) wurde als <span className="text-emerald-600 font-bold">Neuanmeldung</span> registriert.
              </p>
              <p className="text-xs text-slate-400 mt-4 leading-relaxed">
                Der Superuser muss dein Profil erst freischalten und dir eine passende Rolle (z.B. Trainer oder Cheftrainer) zuweisen, bevor du auf die Plattform zugreifen kannst.
              </p>
            </div>
          </div>
          
          <Button 
            onClick={logout} 
            variant="outline" 
            className="w-full h-11 rounded-xl font-bold gap-2 border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-red-600 hover:border-red-100 transition-all cursor-pointer"
          >
            <LogOut size={16} />
            Abmelden
          </Button>
        </Card>
      </div>
    );
  }

  const handleLogoutWithCheck = () => {
    if (designerHasUnsaved) {
      if (window.confirm("Du hast ungespeicherte Änderungen in deiner Grafik! Möchtest du dich wirklich abmelden? Ungespeicherte Änderungen gehen verloren.")) {
        setDesignerHasUnsaved(false);
        logout();
      }
      return;
    }
    if (periodizationHasUnsaved) {
      if (window.confirm("Du hast ungespeicherte Änderungen in der Periodisierung! Möchtest du dich wirklich abmelden? Ungespeicherte Änderungen gehen verloren.")) {
        setPeriodizationHasUnsaved(false);
        logout();
      }
      return;
    }
    logout();
  };

  const executeTabChange = (val: string) => {
    if (isStandardAbo && val !== 'browse' && val !== 'designer' && val !== 'periodization') {
      setActiveTab('browse');
      setIsMobileMenuOpen(false);
      setEditExercise(null);
      return;
    }
    setActiveTab(val);
    setIsMobileMenuOpen(false);
    if (val !== "designer") {
      setEditExercise(null);
    }
  };

  const handleTabChange = (val: string) => {
    if (isStandardAbo && val !== 'browse' && val !== 'designer' && val !== 'periodization') {
      return;
    }
    if (activeTab === "periodization" && periodizationHasUnsaved && val !== "periodization") {
      setPendingTabChange(val);
      setUnsavedSource("periodization");
      setIsUnsavedTabModalOpen(true);
      return;
    }
    if (activeTab === "designer" && designerHasUnsaved && val !== "designer") {
      setPendingTabChange(val);
      setUnsavedSource("designer");
      setIsUnsavedTabModalOpen(true);
      return;
    }
    executeTabChange(val);
  };

  const handleSaveAndChangeTab = async () => {
    setSavingPeriodizationInTabChange(true);
    try {
      if (unsavedSource === "periodization" && periodizationSaveRef.current) {
        await periodizationSaveRef.current();
        setPeriodizationHasUnsaved(false);
      } else if (unsavedSource === "designer" && designerSaveRef.current) {
        await designerSaveRef.current();
        setDesignerHasUnsaved(false);
      }
      setIsUnsavedTabModalOpen(false);
      if (pendingTabChange) {
        executeTabChange(pendingTabChange);
        setPendingTabChange(null);
      }
    } catch (err) {
      console.error(`Error saving ${unsavedSource} before tab change:`, err);
    } finally {
      setSavingPeriodizationInTabChange(false);
    }
  };

  const handleDiscardAndChangeTab = () => {
    if (unsavedSource === "periodization") {
      setPeriodizationHasUnsaved(false);
    } else if (unsavedSource === "designer") {
      setDesignerHasUnsaved(false);
    }
    setIsUnsavedTabModalOpen(false);
    if (pendingTabChange) {
      executeTabChange(pendingTabChange);
      setPendingTabChange(null);
    }
  };

  const handleCancelTabChange = () => {
    setIsUnsavedTabModalOpen(false);
    setPendingTabChange(null);
  };

  const handleEditGraphic = (exercise: Exercise) => {
    setEditExercise(exercise);
    setActiveTab("designer");
  };

  const handleCopyGraphic = (exercise: Exercise) => {
    // Copy the exercise exactly as we do for editing, ensuring all canvasState and frames properties are preserved perfectly.
    const copiedExercise: Exercise = {
      ...exercise,
      id: "", // clear ID so it registers as new
      name: `${exercise.name} (Kopie)`,
      createdBy: user?.uid || "",
    };
    setEditExercise(copiedExercise);
    setActiveTab("designer");
  };

  const handleLogoClick = () => {
    clickCountRef.current += 1;
    
    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
    }

    if (clickCountRef.current === 3) {
      setIsStatsTableOpen(true);
      clickCountRef.current = 0;
    } else {
      clickTimeoutRef.current = setTimeout(() => {
        clickCountRef.current = 0;
      }, 500); // 500ms window for triple click
    }
  };

  return (
    <div className="min-h-screen bg-emerald-50/30 flex flex-col md:flex-row overflow-hidden">
      <TutorialOverlay />
      <HiddenStatsTable isOpen={isStatsTableOpen} onClose={() => setIsStatsTableOpen(false)} />
      <LegalOverlay type={showLegalModal} onClose={() => setShowLegalModal(null)} />
      <CookieBanner onOpenLegal={(t) => setShowLegalModal(t)} />
      
      {/* Sidebar Desktop (Menüband) */}
      <div className={`hidden md:flex flex-col ${isSidebarCollapsed ? 'w-20' : 'w-64'} bg-white border-r border-slate-200 p-4 shrink-0 h-screen sticky top-0 transition-all duration-300 ease-in-out relative z-20 print:hidden`}>
        <Button 
          variant="ghost" 
          size="icon" 
          className="absolute -right-3 top-10 bg-white border border-slate-200 rounded-full h-6 w-6 shadow-sm z-10 hover:bg-emerald-50 hover:text-emerald-600 cursor-pointer"
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        >
          {isSidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </Button>

        <div className={`flex items-center ${isSidebarCollapsed ? 'justify-center' : 'gap-3'} mb-10 cursor-pointer overflow-hidden`} onClick={handleLogoClick}>
          <img 
            src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
            alt="CoachCanvas Logo" 
            className="h-10 w-auto object-contain rounded-lg shrink-0 shadow-xs"
            referrerPolicy="no-referrer"
          />
          {!isSidebarCollapsed && (
            <h1 className="text-xl font-black text-slate-900 tracking-tight whitespace-nowrap animate-in fade-in duration-300">Coach<span className="text-emerald-500">Canvas</span></h1>
          )}
        </div>

        <nav className="flex-1 space-y-2">
          {isStandardAbo ? (
            <>
              <NavButton active={activeTab === "browse"} onClick={() => handleTabChange("browse")} icon={<Folder size={20} />} label="Übungssammlung" collapsed={isSidebarCollapsed} />
              <NavButton active={activeTab === "periodization"} onClick={() => handleTabChange("periodization")} icon={<Layers size={20} />} label="Periodisierung" collapsed={isSidebarCollapsed} />
              <NavButton active={activeTab === "designer"} onClick={() => handleTabChange("designer")} icon={<PenTool size={20} />} label="Grafik erstellen" collapsed={isSidebarCollapsed} />
            </>
          ) : (
            <>
              <NavButton active={activeTab === "overview"} onClick={() => handleTabChange("overview")} icon={<Sparkles size={20} />} label="Übersicht" collapsed={isSidebarCollapsed} />
              <NavButton active={activeTab === "browse"} onClick={() => handleTabChange("browse")} icon={<Folder size={20} />} label="Sammlung" collapsed={isSidebarCollapsed} />
              <NavButton active={activeTab === "sessions"} onClick={() => handleTabChange("sessions")} icon={<Calendar size={20} />} label="Einheiten" collapsed={isSidebarCollapsed} />
              <NavButton active={activeTab === "periodization"} onClick={() => handleTabChange("periodization")} icon={<Layers size={20} />} label="Periodisierung" collapsed={isSidebarCollapsed} />
              <NavButton active={activeTab === "designer"} onClick={() => handleTabChange("designer")} icon={<PenTool size={20} />} label="Grafik erstellen" collapsed={isSidebarCollapsed} />
              <NavButton active={activeTab === "upload"} onClick={() => handleTabChange("upload")} icon={<UploadCloud size={20} />} label="Hochladen" collapsed={isSidebarCollapsed} />
              {isSuperuser && (
                <>
                  <NavButton active={activeTab === "matchday-prep"} onClick={() => handleTabChange("matchday-prep")} icon={<ClipboardList size={20} />} label="Spieltagsvorbereitung" collapsed={isSidebarCollapsed} />
                  <NavButton active={activeTab === "users"} onClick={() => handleTabChange("users")} icon={<Users size={20} />} label="Nutzer" collapsed={isSidebarCollapsed} />
                </>
              )}
              <NavButton active={activeTab === "changing-teams"} onClick={() => handleTabChange("changing-teams")} icon={<Shuffle size={20} />} label="Changing-Teams" collapsed={isSidebarCollapsed} />
            </>
          )}
        </nav>

        <div className="pt-4 mt-auto border-t border-slate-100 flex flex-col gap-2">
          {/* Feedback Button */}
          <a
            href="https://forms.gle/vTEZJmD2ZYjgAAELA"
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center ${isSidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3'} py-2 rounded-xl text-emerald-700 bg-emerald-50/70 hover:bg-emerald-100 border border-emerald-200/60 transition-all font-semibold text-xs group cursor-pointer`}
            title="Feedback geben"
          >
            <MessageSquareHeart size={18} className="text-emerald-600 shrink-0" />
            {!isSidebarCollapsed && (
              <div className="flex items-center justify-between w-full">
                <span>Feedback geben</span>
                <ExternalLink size={12} className="text-emerald-600 opacity-60 group-hover:opacity-100 transition-opacity" />
              </div>
            )}
          </a>

          <div 
            onClick={() => setIsProfileModalOpen(true)}
            className={`flex items-center ${isSidebarCollapsed ? 'justify-center' : 'gap-3'} px-2 py-2 rounded-xl hover:bg-slate-100/70 transition-all cursor-pointer group select-none`}
            title="Mein Profil bearbeiten"
          >
            <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold shrink-0 ring-2 ring-emerald-500/20 group-hover:ring-emerald-500/40 transition-all">
              {profile?.displayName?.[0] || user.displayName?.[0] || user.email?.[0].toUpperCase()}
            </div>
            {!isSidebarCollapsed && (
              <div className="flex flex-col overflow-hidden animate-in fade-in duration-300 min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-sm font-bold text-slate-900 truncate">{profile?.displayName || user.displayName || user.email?.split('@')[0]}</span>
                  <Settings size={12} className="text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </div>
                <div className="flex items-center gap-1.5 truncate">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 shrink-0">{formatUserRole(profile?.role)}</span>
                  {profile?.team && (
                    <span className="text-[10px] font-bold text-slate-500 bg-slate-200/70 px-1.5 py-0.5 rounded truncate">
                      ⚽ {profile.team}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
          <Button variant="ghost" className={`w-full ${isSidebarCollapsed ? 'justify-center px-0' : 'justify-start gap-3'} text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all cursor-pointer`} onClick={handleLogoutWithCheck}>
            <LogOut size={20} />
            {!isSidebarCollapsed && <span className="font-semibold animate-in fade-in duration-300">Abmelden</span>}
          </Button>

          {!isSidebarCollapsed && (
            <div className="mt-2 flex items-center justify-center gap-2 text-[10px] text-slate-400 font-bold border-t border-slate-100 pt-2.5 flex-wrap">
              <button onClick={() => setShowLegalModal('impressum')} className="hover:text-emerald-600 transition-colors cursor-pointer">Impressum</button>
              <span>•</span>
              <button onClick={() => setShowLegalModal('datenschutz')} className="hover:text-emerald-600 transition-colors cursor-pointer">Datenschutz</button>
              <span>•</span>
              <a href="https://forms.gle/vTEZJmD2ZYjgAAELA" target="_blank" rel="noopener noreferrer" className="hover:text-emerald-600 transition-colors cursor-pointer inline-flex items-center gap-1">
                Feedback
                <ExternalLink size={10} />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Header (Menüband) */}
      <div className="md:hidden bg-white border-b border-slate-200 p-4 sticky top-0 z-50 print:hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" onClick={handleLogoClick}>
            <img 
              src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
              alt="CoachCanvas Logo" 
              className="h-8 w-auto object-contain rounded-lg shadow-xs"
              referrerPolicy="no-referrer"
            />
            <h1 className="text-lg font-black text-slate-900 tracking-tight">Coach<span className="text-emerald-500">Canvas</span></h1>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="cursor-pointer">
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </Button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 bg-white z-40 md:hidden pt-20 p-6 flex flex-col gap-4 animate-in fade-in slide-in-from-top-4">
          {isStandardAbo ? (
            <>
              <NavButton active={activeTab === "browse"} onClick={() => handleTabChange("browse")} icon={<Folder size={24} />} label="Übungssammlung" large />
              <NavButton active={activeTab === "periodization"} onClick={() => handleTabChange("periodization")} icon={<Layers size={24} />} label="Periodisierung" large />
              <NavButton active={activeTab === "designer"} onClick={() => handleTabChange("designer")} icon={<PenTool size={24} />} label="Grafik erstellen" large />
            </>
          ) : (
            <>
              <NavButton active={activeTab === "overview"} onClick={() => handleTabChange("overview")} icon={<Sparkles size={24} />} label="Übersicht" large />
              <NavButton active={activeTab === "browse"} onClick={() => handleTabChange("browse")} icon={<Folder size={24} />} label="Sammlung" large />
              <NavButton active={activeTab === "sessions"} onClick={() => handleTabChange("sessions")} icon={<Calendar size={24} />} label="Einheiten" large />
              <NavButton active={activeTab === "periodization"} onClick={() => handleTabChange("periodization")} icon={<Layers size={24} />} label="Periodisierung" large />
              <NavButton active={activeTab === "designer"} onClick={() => handleTabChange("designer")} icon={<PenTool size={24} />} label="Grafik erstellen" large />
              <NavButton active={activeTab === "upload"} onClick={() => handleTabChange("upload")} icon={<UploadCloud size={24} />} label="Hochladen" large />
              {isSuperuser && (
                <>
                  <NavButton active={activeTab === "matchday-prep"} onClick={() => handleTabChange("matchday-prep")} icon={<ClipboardList size={24} />} label="Spieltagsvorbereitung" large />
                  <NavButton active={activeTab === "users"} onClick={() => handleTabChange("users")} icon={<Users size={24} />} label="Nutzerverwaltung" large />
                </>
              )}
              <NavButton active={activeTab === "changing-teams"} onClick={() => handleTabChange("changing-teams")} icon={<Shuffle size={24} />} label="Changing-Teams" large />
            </>
          )}
          
          {/* Mobile Feedback Button */}
          <a
            href="https://forms.gle/vTEZJmD2ZYjgAAELA"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setIsMobileMenuOpen(false)}
            className="flex items-center justify-between w-full p-3 rounded-xl bg-emerald-50/90 border border-emerald-200 text-emerald-800 font-bold hover:bg-emerald-100 transition-colors cursor-pointer shadow-xs mt-1"
          >
            <div className="flex items-center gap-2.5">
              <MessageSquareHeart size={20} className="text-emerald-600" />
              <span className="text-sm">Feedback geben</span>
            </div>
            <ExternalLink size={16} className="text-emerald-600" />
          </a>
          
          <div className="mt-auto pt-6 border-t border-slate-100">
            <div className="flex items-center justify-center gap-4 text-xs text-slate-400 font-bold mb-4 flex-wrap">
              <button onClick={() => { setShowLegalModal('impressum'); setIsMobileMenuOpen(false); }} className="hover:text-emerald-600 transition-colors cursor-pointer">Impressum</button>
              <span>•</span>
              <button onClick={() => { setShowLegalModal('datenschutz'); setIsMobileMenuOpen(false); }} className="hover:text-emerald-600 transition-colors cursor-pointer">Datenschutz</button>
              <span>•</span>
              <a href="https://forms.gle/vTEZJmD2ZYjgAAELA" target="_blank" rel="noopener noreferrer" className="hover:text-emerald-600 transition-colors cursor-pointer inline-flex items-center gap-1">
                Feedback
                <ExternalLink size={12} />
              </a>
            </div>
            <div className="flex items-center justify-between">
              <div 
                className="flex items-center gap-3 cursor-pointer"
                onClick={() => { setIsProfileModalOpen(true); setIsMobileMenuOpen(false); }}
              >
                <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold text-lg">
                  {profile?.displayName?.[0] || user.displayName?.[0] || user.email?.[0].toUpperCase()}
                </div>
                <div className="flex flex-col">
                  <span className="font-bold text-slate-900">{profile?.displayName || user.displayName}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">{formatUserRole(profile?.role)}</span>
                    {profile?.team && (
                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">⚽ {profile.team}</span>
                    )}
                  </div>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={handleLogoutWithCheck} className="text-red-500 cursor-pointer">
                <LogOut size={24} />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-3 sm:p-5 md:p-8 lg:p-10">
        <div className={`mx-auto w-full transition-all duration-200 ${
          activeTab === "periodization" || activeTab === "matchday-prep"
            ? "max-w-[1920px] 2xl:max-w-[2200px] px-1 sm:px-3"
            : activeTab === "overview" || activeTab === "sessions" || activeTab === "changing-teams"
            ? "max-w-7xl 2xl:max-w-[1750px]"
            : "max-w-5xl xl:max-w-6xl 2xl:max-w-7xl"
        }`}>
          {!isStandardAbo && activeTab === "overview" && (
            <LandingPageTab 
              onNavigateTab={handleTabChange}
              userName={profile?.displayName || user.displayName}
              userRole={profile?.role}
              onPlanSessionDirect={handlePlanSessionDirect}
              onEditSessionDirect={handleEditSessionDirect}
            />
          )}
          {activeTab === "browse" && (
            <BrowseTab 
              onEditGraphic={handleEditGraphic} 
              onCopyGraphic={handleCopyGraphic} 
              onNavigateToDesigner={() => handleTabChange("designer")}
            />
          )}
          {!isStandardAbo && activeTab === "sessions" && (
            <SessionsTab 
              initialPrefill={sessionPrefill} 
              onClearPrefill={() => setSessionPrefill(null)} 
              sessionToEditId={sessionToEditId}
              onClearEditSessionId={() => setSessionToEditId(null)}
              onNavigateToPeriodization={handleBackToPeriodization}
            />
          )}
          {activeTab === "periodization" && (
            <PeriodizationTab 
              onPlanSessionDirect={handlePlanSessionDirect} 
              onEditSessionDirect={handleEditSessionDirect}
              targetPlanId={targetPeriodizationPlanId}
              targetWeekId={targetPeriodizationWeekId}
              onClearTarget={() => {
                setTargetPeriodizationPlanId(null);
                setTargetPeriodizationWeekId(null);
              }}
              onUnsavedChangesChange={(dirty, saveFn) => {
                setPeriodizationHasUnsaved(dirty);
                if (saveFn) {
                  periodizationSaveRef.current = saveFn;
                }
              }}
            />
          )}
          {!isStandardAbo && activeTab === "changing-teams" && <ChangingTeamsTab />}
          {activeTab === "designer" && (
            <div className="w-full">
              <DesignerTab 
                editExercise={editExercise} 
                onSaveComplete={() => { 
                  setDesignerHasUnsaved(false);
                  setEditExercise(null); 
                  setActiveTab('browse'); 
                }} 
                onUnsavedChangesChange={(dirty, saveFn) => {
                  setDesignerHasUnsaved(dirty);
                  if (saveFn) {
                    designerSaveRef.current = saveFn;
                  }
                }}
              />
            </div>
          )}
          {!isStandardAbo && activeTab === "upload" && <UploadTab />}
          {!isStandardAbo && activeTab === "matchday-prep" && isSuperuser && <MatchdayPrepTab />}
          {!isStandardAbo && activeTab === "users" && isSuperuser && <UserManagement />}
        </div>
      </main>

      {/* UNSAVED CHANGES BEFORE TAB SWITCH MODAL */}
      <Dialog open={isUnsavedTabModalOpen} onOpenChange={(open) => { if (!open) handleCancelTabChange(); }}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border border-slate-200 shadow-2xl">
          <DialogHeader>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight text-left">
              {unsavedSource === "designer" 
                ? "Ungespeicherte Änderungen in der Grafik!" 
                : "Ungespeicherte Änderungen in der Periodisierung!"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600 font-medium text-left leading-relaxed mt-1">
              {unsavedSource === "designer"
                ? "Du hast Änderungen an deiner Zeichnung oder den Übungsdetails vorgenommen, die noch nicht in der Datenbank gespeichert wurden. Möchtest du diese Änderungen jetzt speichern, bevor du den Bereich verlässt?"
                : "Du hast Änderungen an deiner Periodisierungstabelle bzw. Wochendramaturgie vorgenommen, die noch nicht in der Datenbank gespeichert wurden. Möchtest du diese Änderungen jetzt speichern, bevor du den Bereich verlässt?"}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex-col sm:flex-col gap-2 pt-2 mt-2">
            <Button
              type="button"
              onClick={handleSaveAndChangeTab}
              disabled={savingPeriodizationInTabChange}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl h-10 px-4 text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 cursor-pointer"
            >
              {savingPeriodizationInTabChange ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {unsavedSource === "designer" ? "Speichere Grafik..." : "Speichere Periodisierung..."}
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {unsavedSource === "designer" ? "Grafik speichern & weiter" : "Änderungen speichern & weiter"}
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={savingPeriodizationInTabChange}
              onClick={handleDiscardAndChangeTab}
              className="w-full border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl h-9 px-4 text-xs cursor-pointer"
            >
              Ohne Speichern wechseln
            </Button>

            <Button
              type="button"
              variant="ghost"
              disabled={savingPeriodizationInTabChange}
              onClick={handleCancelTabChange}
              className="w-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 font-semibold rounded-xl h-8 px-4 text-xs cursor-pointer"
            >
              {unsavedSource === "designer" ? "Abbrechen (im Grafikeditor bleiben)" : "Abbrechen & im Plan bleiben"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <UserProfileModal 
        isOpen={isProfileModalOpen} 
        onClose={() => setIsProfileModalOpen(false)} 
      />

      <DailyExerciseFeedbackModal />
    </div>
  );
}

function NavButton({ active, onClick, icon, label, large, collapsed }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string, large?: boolean, collapsed?: boolean }) {
  return (
    <button 
      onClick={onClick} 
      className={`w-full flex items-center ${collapsed ? 'justify-center' : 'gap-3'} rounded-xl font-bold transition-all duration-200 ${large ? 'p-5 text-lg' : 'p-3 text-sm'} ${
        active 
          ? "bg-emerald-600 text-white shadow-lg shadow-emerald-200 scale-[1.02]" 
          : "text-slate-500 hover:bg-emerald-50 hover:text-emerald-600 hover:translate-x-1"
      }`}
      title={collapsed ? label : undefined}
    >
      <span className={`${active ? 'text-white' : 'text-emerald-500'} shrink-0`}>{icon}</span>
      {!collapsed && <span className="truncate animate-in fade-in duration-300">{label}</span>}
    </button>
  );
}

function CompleteRegistrationView({ 
  user, 
  registerUserProfile, 
  logout 
}: { 
  user: any, 
  registerUserProfile: (name: string, verein: string) => Promise<void>, 
  logout: () => Promise<void> 
}) {
  const [name, setName] = useState(user?.displayName || "");
  const [verein, setVerein] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Bitte gib deinen Namen an.");
      return;
    }
    if (!verein.trim()) {
      setError("Bitte gib deinen Verein an.");
      return;
    }
    setSubmitting(true);
    try {
      await registerUserProfile(name.trim(), verein.trim());
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Fehler bei der Registrierung.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-emerald-50/30 p-4">
      <Card className="max-w-md w-full p-8 space-y-6 rounded-3xl shadow-xl border-none">
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <img 
              src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
              alt="CoachCanvas Logo" 
              className="h-20 w-auto object-contain rounded-2xl"
              referrerPolicy="no-referrer"
            />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Registrierung abschließen</h1>
            <p className="text-slate-500 font-medium mt-1">
              Ergänze bitte deine Angaben, um fortzufahren.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-500 uppercase ml-1">E-Mail</label>
            <Input 
              type="email"
              value={user?.email || ""} 
              disabled
              className="h-12 rounded-xl bg-slate-50 text-slate-500 border-slate-200 cursor-not-allowed"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-500 uppercase ml-1">Name</label>
            <Input 
              placeholder="Dein Name" 
              value={name}
              onChange={e => setName(e.target.value)}
              className="h-12 rounded-xl"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-500 uppercase ml-1">Verein</label>
            <Input 
              placeholder="Dein Verein / Klub" 
              value={verein}
              onChange={e => setVerein(e.target.value)}
              className="h-12 rounded-xl"
              required
            />
          </div>

          {error && <p className="text-xs text-red-500 font-medium px-1">{error}</p>}

          <Button 
            type="submit" 
            disabled={submitting}
            className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : "Registrierung abschließen"}
          </Button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-200" /></div>
          <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2 text-slate-400 font-bold">Oder</span></div>
        </div>

        <Button 
          onClick={logout} 
          variant="outline" 
          className="w-full h-11 rounded-xl font-bold gap-2 border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-red-600 hover:border-red-100 transition-all cursor-pointer"
        >
          <LogOut size={16} />
          Abmelden / Anderes Konto wählen
        </Button>
      </Card>
    </div>
  );
}
