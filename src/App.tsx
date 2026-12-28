/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { HOME_CLUB_ID } from "./lib/clubs";
import React, { useState, useEffect, useRef, lazy, Suspense } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AuthProvider, useAuth } from "./components/AuthProvider";
import { PlanBanner } from "./components/PlanBanner";
import { PLAN_LABELS, canOpenTab, homeTab } from "./lib/plans";
import { LegalOverlay, type LegalType } from "./components/LegalOverlay";
import { CookieBanner } from "./components/CookieBanner";
import { LockedScreen, useTrackerLock } from "./components/TrackerLock";
import { Search, Folder, PenTool, UploadCloud, Calendar, Menu, X, Users, LogOut, LogIn, ChevronLeft, ChevronRight, Layers, UserCheck, Shuffle, Sparkles, User, Settings, AlertTriangle, Save, Loader2, MessageSquareHeart, ExternalLink, ClipboardList, MonitorPlay, Timer, UsersRound, BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Exercise, ClubSetting } from "@/types";
import { deserializeData } from "./lib/shareUtils";
import { subscribeToClubSettings } from "@/lib/db";
import { OffersSection } from "./components/OffersSection";
import { OFFER_NAMES, type TrainerOffer } from "./lib/offers";

// Große Bereiche werden erst geladen, wenn sie gebraucht werden. So muss der
// Browser für die Login-Seite nicht das komplette App-Bundle herunterladen.
function lazyNamed<M extends Record<K, React.ComponentType<any>>, K extends keyof M>(
  loader: () => Promise<M>,
  name: K,
): React.LazyExoticComponent<M[K]> {
  return lazy(() => loader().then((m) => ({ default: m[name] })));
}

const BrowseTab = lazyNamed(() => import("./components/BrowseTab"), "BrowseTab");
const DesignerTab = lazyNamed(() => import("./components/DesignerTab"), "DesignerTab");
const SessionsTab = lazyNamed(() => import("./components/SessionsTab"), "SessionsTab");
const PeriodizationTab = lazyNamed(() => import("./components/PeriodizationTab"), "PeriodizationTab");
const ChangingTeamsTab = lazyNamed(() => import("./components/ChangingTeamsTab"), "ChangingTeamsTab");
const SpielzeitTab = lazyNamed(() => import("./components/SpielzeitTab"), "SpielzeitTab");
const KaderTab = lazyNamed(() => import("./components/KaderTab"), "KaderTab");
const LandingPageTab = lazyNamed(() => import("./components/LandingPageTab"), "LandingPageTab");
const SharedSessionView = lazyNamed(() => import("./components/SharedSessionView"), "SharedSessionView");
const SharedPeriodizationView = lazyNamed(() => import("./components/SharedPeriodizationView"), "SharedPeriodizationView");
const SharedExerciseView = lazyNamed(() => import("./components/SharedExerciseView"), "SharedExerciseView");
const SharedWeeklyPlanView = lazyNamed(() => import("./components/SharedWeeklyPlanView"), "SharedWeeklyPlanView");
const HiddenStatsTable = lazyNamed(() => import("./components/HiddenStatsTable"), "HiddenStatsTable");
const TutorialOverlay = lazyNamed(() => import("./components/TutorialOverlay"), "TutorialOverlay");
const UserManagement = lazyNamed(() => import("./components/UserManagement"), "UserManagement");
const PlanTab = lazyNamed(() => import("./components/PlanTab"), "PlanTab");
const MatchdayPrepTab = lazyNamed(() => import("./components/MatchdayPrepTab"), "MatchdayPrepTab");
const VideoAnalysisTab = lazyNamed(() => import("./components/VideoAnalysisTab"), "VideoAnalysisTab");
const UserProfileModal = lazyNamed(() => import("./components/UserProfileModal"), "UserProfileModal");
const DailyExerciseFeedbackModal = lazyNamed(() => import("./components/DailyExerciseFeedbackModal"), "DailyExerciseFeedbackModal");

function PageLoader() {
  return (
    <div className="min-h-[50vh] w-full flex items-center justify-center text-slate-500">
      <Loader2 className="h-8 w-8 animate-spin" aria-label="Wird geladen" />
    </div>
  );
}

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
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== "undefined") {
      const fromHash = tabFromHash(window.location.hash);
      if (fromHash) return fromHash;
    }
    return homeTab(profile);
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState<LegalType | null>(null);
  const [editExercise, setEditExercise] = useState<Exercise | null>(null);

  // Periodization & Designer unsaved state tracking & navigation guard
  const [periodizationHasUnsaved, setPeriodizationHasUnsaved] = useState(false);
  const periodizationSaveRef = useRef<(() => Promise<any>) | null>(null);
  const [designerHasUnsaved, setDesignerHasUnsaved] = useState(false);
  const designerSaveRef = useRef<(() => Promise<any>) | null>(null);
  const [unsavedSource, setUnsavedSource] = useState<"periodization" | "designer">("periodization");
  const [isUnsavedTabModalOpen, setIsUnsavedTabModalOpen] = useState(false);
  const [pendingTabChange, setPendingTabChange] = useState<string | null>(null);
  const [logoutConfirmSource, setLogoutConfirmSource] = useState<"designer" | "periodization" | null>(null);
  const [savingPeriodizationInTabChange, setSavingPeriodizationInTabChange] = useState(false);

  // Sperrmodus des Spielzeit-Trackers. Tabs mit ungespeicherter Arbeit bleiben offen, damit nichts verloren geht.
  const { lock: trackerLock, setLock: setTrackerLock } = useTrackerLock();
  const hasUnsavedWork =
    (activeTab === "periodization" && periodizationHasUnsaved) || (activeTab === "designer" && designerHasUnsaved);
  const isTrackerLocked = !!trackerLock && !!user && trackerLock.uid === user.uid && canOpenTab(profile, 'spielzeit') && !hasUnsavedWork;
  const isTrackerLockedRef = useRef(isTrackerLocked);
  isTrackerLockedRef.current = isTrackerLocked;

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
    // Andere Vereine bekommen nicht das Foto des Stammvereins
    if (profile?.clubId && profile.clubId !== HOME_CLUB_ID) return null;
    const meppen = clubSettings.find(s => s.verein.toLowerCase().includes("meppen") && s.backgroundImage);
    if (meppen) return meppen;
    return clubSettings.find((s) => Boolean(s.backgroundImage)) || null;
  }, [clubSettings, profile?.verein, profile?.clubId]);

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
  // Angebot, das vor der Registrierung auf der Startseite gewählt wurde
  const [wantedOffer, setWantedOffer] = useState<TrainerOffer | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const chooseOffer = (offer: TrainerOffer) => {
    setWantedOffer(offer);
    setAuthMode('signup');
    setAuthError("");
    // Das Namensfeld gibt es erst nach dem Umschalten auf „Registrieren“
    setTimeout(() => {
      document.getElementById("konto")?.scrollIntoView({ block: "start" });
      nameInputRef.current?.focus({ preventScroll: true });
    });
  };

  const clickCountRef = useRef(0);
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handleUrlState = () => {
      if (isTrackerLockedRef.current) return;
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

  useEffect(() => {
    if (profile && !canOpenTab(profile, activeTab)) setActiveTab(homeTab(profile));
  }, [profile, activeTab]);

  useEffect(() => {
    if ((activeTab === 'users' || activeTab === 'matchday-prep') && !isSuperuser && !loading) {
      setActiveTab(homeTab(profile));
    }
  }, [activeTab, isSuperuser, loading, profile]);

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

  // Adresse mit dem aktiven Bereich abgleichen (Zurück-Taste, Neuladen, Lesezeichen)
  const isSharedView = Boolean(
    sharedSessionId || sharedPeriodizationId || sharedExerciseId || sharedWeeklyPlanData ||
    sharedSessionData || sharedPeriodizationData || sharedExerciseData
  );
  const urlSyncedRef = useRef(false);
  useEffect(() => {
    if (!user || isSharedView) return;
    const slug = TAB_SLUGS[activeTab];
    if (!slug) return;
    const target = `#/${slug}`;
    if (window.location.hash === target) {
      urlSyncedRef.current = true;
      return;
    }
    // Erster Abgleich ersetzt den Eintrag, danach entsteht pro Wechsel ein Verlaufseintrag
    if (urlSyncedRef.current) window.history.pushState(null, "", target);
    else window.history.replaceState(null, "", window.location.pathname + window.location.search + target);
    urlSyncedRef.current = true;
  }, [activeTab, user, isSharedView]);

  // Gesperrt: Zurück-Taste und eingetippte Bereichsadressen führen immer wieder zum Tracker
  useEffect(() => {
    if (!isTrackerLocked) return;
    const target = `#/${TAB_SLUGS.spielzeit}`;
    const stay = () => {
      if (window.location.hash !== target) window.history.pushState(null, "", target);
    };
    setActiveTab("spielzeit");
    stay();
    window.addEventListener("popstate", stay);
    window.addEventListener("hashchange", stay);
    return () => {
      window.removeEventListener("popstate", stay);
      window.removeEventListener("hashchange", stay);
    };
  }, [isTrackerLocked]);

  const handleTabChangeRef = useRef<(val: string) => void>(() => {});
  useEffect(() => {
    const onPop = () => {
      if (isTrackerLockedRef.current) return;
      const tab = tabFromHash(window.location.hash);
      if (tab) handleTabChangeRef.current(tab);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-50/30 font-sans">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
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
        await signUpWithEmail(email, password, name.trim(), verein.trim(), wantedOffer);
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

  if (isTrackerLocked && trackerLock) {
    return (
      <LockedScreen lock={trackerLock} setLock={setTrackerLock}>
        <Suspense fallback={<PageLoader />}><SpielzeitTab locked /></Suspense>
      </LockedScreen>
    );
  }

  if (sharedWeeklyPlanData) {
    return <Suspense fallback={<PageLoader />}><SharedWeeklyPlanView planData={sharedWeeklyPlanData} /></Suspense>;
  }

  if (sharedPeriodizationData) {
    return <Suspense fallback={<PageLoader />}><SharedPeriodizationView planData={sharedPeriodizationData} /></Suspense>;
  }

  if (sharedPeriodizationId) {
    return <Suspense fallback={<PageLoader />}><SharedPeriodizationView planId={sharedPeriodizationId} /></Suspense>;
  }

  if (sharedSessionData) {
    return <Suspense fallback={<PageLoader />}><SharedSessionView sessionData={sharedSessionData} /></Suspense>;
  }

  if (sharedSessionId) {
    return <Suspense fallback={<PageLoader />}><SharedSessionView sessionId={sharedSessionId} /></Suspense>;
  }

  if (sharedExerciseData) {
    return <Suspense fallback={<PageLoader />}><SharedExerciseView exerciseData={sharedExerciseData} /></Suspense>;
  }

  if (sharedExerciseId) {
    return <Suspense fallback={<PageLoader />}><SharedExerciseView exerciseId={sharedExerciseId} /></Suspense>;
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-emerald-50/30 px-4 py-8 sm:px-6 lg:py-16">
        <main className="mx-auto max-w-5xl space-y-14 lg:space-y-20">
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_28rem] lg:gap-14">
        <div className="mx-auto max-w-md space-y-4 text-center lg:mx-0 lg:max-w-none lg:text-left">
          <h1 className="text-3xl font-bold tracking-tight text-balance text-slate-900 lg:text-5xl lg:leading-[1.1]">Plane dein Fußballtraining an einem Ort</h1>
          <p className="hidden text-lg text-slate-600 lg:block">Zeichne Übungen, stelle daraus Einheiten zusammen und behalte im Kalender den Überblick. Für einzelne Trainer und für ganze Vereine.</p>
          <a href="#angebote" onClick={(e) => { e.preventDefault(); document.getElementById("angebote")?.scrollIntoView({ block: "start" }); }} className="inline-flex min-h-11 items-center gap-2 font-semibold text-emerald-800 underline underline-offset-4 hover:text-emerald-950">
            Angebote ansehen
          </a>
        </div>
        <Card id="konto" className="mx-auto max-w-md w-full scroll-mt-4 p-6 sm:p-8 space-y-6 rounded-2xl shadow-xl border-none">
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
              <p className="text-3xl font-black text-slate-900 tracking-tight">Coach<span className="text-emerald-500">Canvas</span></p>
              <p className="text-slate-600 font-medium mt-1">
                {authMode === 'login' ? 'Willkommen zurück!' : 'Erstelle dein Konto'}
              </p>
            </div>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            {authMode === 'signup' && (
              <>
                {wantedOffer && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-950">
                    <span role="status">Dein Wunsch: <strong>{OFFER_NAMES[wantedOffer]}</strong></span>
                    <button type="button" onClick={() => setWantedOffer(null)} className="min-h-9 cursor-pointer font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950">Entfernen</button>
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600 ml-1">Name</label>
                  <Input 
                    ref={nameInputRef}
                    aria-label="Name"
                    placeholder="Dein Name" 
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="h-12 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600 ml-1">Verein</label>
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
              <label className="text-xs font-bold text-slate-600 ml-1">E-Mail</label>
              <Input 
                type="email"
                placeholder="trainer@beispiel.de" 
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="h-12 rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 ml-1">Passwort</label>
              <Input 
                type="password"
                placeholder="••••••••" 
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="h-12 rounded-xl"
              />
            </div>

            {authError && <p className="text-xs text-rose-500 font-medium px-1">{authError}</p>}

            <Button type="submit" className="w-full h-12 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-md transition-all">
              {authMode === 'login' ? 'Anmelden' : 'Registrieren'}
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-200" /></div>
            <div className="relative flex justify-center text-xs"><span className="bg-white px-2 text-slate-500 font-bold">Oder</span></div>
          </div>

          <div className="space-y-3">
            <Button onClick={signIn} variant="outline" className="w-full h-12 rounded-xl font-bold gap-3 border-slate-200 hover:bg-slate-50 transition-all">
              <svg aria-hidden="true" viewBox="0 0 48 48" className="w-5 h-5"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              {authMode === 'login' ? 'Mit Google anmelden' : 'Mit Google registrieren'}
            </Button>
          </div>

          <p className="text-center text-xs text-slate-600 leading-relaxed">
            Mit der {authMode === 'login' ? 'Anmeldung' : 'Registrierung'} akzeptierst du die{" "}
            <button type="button" onClick={() => setShowLegalModal('nutzung')} className="font-semibold text-slate-700 underline underline-offset-2 hover:text-emerald-700 cursor-pointer">Nutzungsbedingungen</button>{" "}
            und bestätigst, Spielerdaten nur im Auftrag deines Vereins einzugeben. Infos zum Datenschutz findest du in der{" "}
            <button type="button" onClick={() => setShowLegalModal('datenschutz')} className="font-semibold text-slate-700 underline underline-offset-2 hover:text-emerald-700 cursor-pointer">Datenschutzerklärung</button>.
          </p>

          <p className="text-center text-sm text-slate-600">
            {authMode === 'login' ? 'Noch kein Konto?' : 'Bereits ein Konto?'}
            <button 
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'signup' : 'login');
                setWantedOffer(null);
                setAuthError("");
              }}
              className="ml-1 text-emerald-700 font-bold hover:underline"
            >
              {authMode === 'login' ? 'Jetzt registrieren' : 'Hier anmelden'}
            </button>
          </p>
        </Card>
        </div>
        <OffersSection onChoose={chooseOffer} />
        </main>

        {/* Footer legal links on Login screen */}
        <div className="flex items-center justify-center flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500 font-bold mt-12">
          <button onClick={() => setShowLegalModal('impressum')} className="hover:text-emerald-700 transition-colors cursor-pointer">Impressum</button>
          <span>•</span>
          <button onClick={() => setShowLegalModal('datenschutz')} className="hover:text-emerald-700 transition-colors cursor-pointer">Datenschutz</button>
          <span>•</span>
          <button onClick={() => setShowLegalModal('nutzung')} className="hover:text-emerald-700 transition-colors cursor-pointer">Nutzungsbedingungen</button>
        </div>
        <LegalOverlay type={showLegalModal} onClose={() => setShowLegalModal(null)} />
      </div>
    );
  }

  if (user && !profile) {
    return (
      <CompleteRegistrationView 
        user={user} 
        registerUserProfile={(name, verein) => registerUserProfile(name, verein, wantedOffer)} 
        logout={logout} 
      />
    );
  }

  if (user && profile?.role === 'neuanmeldung') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-emerald-50/30 p-4">
        <Card className="max-w-md w-full p-8 space-y-6 rounded-2xl shadow-xl border-none text-center">
          <div className="space-y-4">
            <div className="flex justify-center">
              <UserCheck className="h-16 w-16 text-emerald-500 animate-pulse" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">Registrierung erfolgreich!</h1>
              <p className="text-slate-600 font-medium mt-2">
                Dein Account (<strong className="text-slate-700 font-bold">{user.email}</strong>) wurde als <span className="text-emerald-700 font-bold">Neuanmeldung</span> registriert.
              </p>
              {(profile.planRequest === 'basis' || profile.planRequest === 'plus') && (
                <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
                  Dein Wunsch <strong>{OFFER_NAMES[profile.planRequest]}</strong> ist angekommen. Wir melden uns bei dir.
                </p>
              )}
              <p className="text-xs text-slate-500 mt-4 leading-relaxed">
                Dein Konto wird jetzt geprüft. Sobald es freigeschaltet ist, kannst du loslegen.
              </p>
            </div>
          </div>
          
          <Button 
            onClick={logout} 
            variant="outline" 
            className="w-full h-11 rounded-xl font-bold gap-2 border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-rose-600 hover:border-rose-100 transition-all cursor-pointer"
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
      setLogoutConfirmSource("designer");
      return;
    }
    if (periodizationHasUnsaved) {
      setLogoutConfirmSource("periodization");
      return;
    }
    logout();
  };

  const executeTabChange = (val: string) => {
    if (!canOpenTab(profile, val)) {
      setActiveTab(homeTab(profile));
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
    if (val === activeTab) {
      setIsMobileMenuOpen(false);
      return;
    }
    if (!canOpenTab(profile, val)) {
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
  handleTabChangeRef.current = handleTabChange;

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
    // Falls der Wechsel über die Zurück-Taste kam: Adresse wieder auf den aktuellen Bereich setzen
    const slug = TAB_SLUGS[activeTab];
    if (slug && window.location.hash !== `#/${slug}`) {
      window.history.pushState(null, "", `#/${slug}`);
    }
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

  const visibleNavItems = isStandardAbo
    ? STANDARD_ABO_ITEMS
    : NAV_ITEMS.filter((item) => (!item.superuserOnly || isSuperuser) && canOpenTab(profile, item.id));
  const navGroups = groupNavItems(visibleNavItems);
  // „Grafik erstellen“ gehört zur Übungssammlung (außer im Standard-Abo, dort eigener Punkt)
  const isNavActive = (id: string) =>
    activeTab === id || (!isStandardAbo && id === "browse" && activeTab === "designer");
  const mobilePrimaryIds = isStandardAbo ? MOBILE_PRIMARY_STANDARD : profile?.plan === 'planung' ? MOBILE_PRIMARY_PLANUNG : MOBILE_PRIMARY;
  const mobilePrimaryItems = mobilePrimaryIds
    .map((id) => visibleNavItems.find((item) => item.id === id))
    .filter(Boolean) as NavItem[];
  const canOpen = (tab: string) => canOpenTab(profile, tab);
  const isInMoreMenu = !mobilePrimaryIds.some((id) => isNavActive(id));

  return (
    <div className="min-h-screen bg-slate-50/60 flex flex-col md:flex-row overflow-hidden">
      <Suspense fallback={null}>
        <TutorialOverlay />
        {isStatsTableOpen && (
          <HiddenStatsTable isOpen={isStatsTableOpen} onClose={() => setIsStatsTableOpen(false)} />
        )}
      </Suspense>
      <LegalOverlay type={showLegalModal} onClose={() => setShowLegalModal(null)} />
      <CookieBanner onOpenLegal={(t) => setShowLegalModal(t)} />
      
      {/* Sidebar Desktop (Menüband) */}
      <aside className={`hidden md:flex flex-col ${isSidebarCollapsed ? 'w-16' : 'w-[220px]'} bg-white border-r border-slate-200/80 p-3 shrink-0 h-screen sticky top-0 transition-all duration-200 ease-in-out relative z-20 print:hidden`}>
        <Button 
          variant="ghost" 
          size="icon" 
          className="absolute -right-3 top-7 bg-white border border-slate-200/80 rounded-full h-6 w-6 shadow-xs z-10 hover:bg-slate-50 text-slate-500 hover:text-slate-700 cursor-pointer"
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          title={isSidebarCollapsed ? "Menü ausklappen" : "Menü einklappen"}
        >
          {isSidebarCollapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
        </Button>

        <div className={`flex items-center ${isSidebarCollapsed ? 'justify-center' : 'gap-2.5 px-2'} mb-6 mt-1 cursor-pointer overflow-hidden select-none`} onClick={handleLogoClick} title="CoachCanvas">
          <img 
            src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
            alt="CoachCanvas Logo" 
            className="h-8 w-8 object-contain rounded-lg shrink-0 shadow-2xs"
            referrerPolicy="no-referrer"
          />
          {!isSidebarCollapsed && (
            <div className="flex flex-col min-w-0">
              <span className="text-base font-extrabold text-slate-900 tracking-tight whitespace-nowrap animate-in fade-in duration-200 leading-none">
                Coach<span className="text-emerald-700">Canvas</span>
              </span>
              <span className="text-xs text-slate-500 font-medium mt-0.5">Trainer Suite</span>
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto pr-0.5 scrollbar-none" aria-label="Hauptnavigation">
          {navGroups.map(({ group, items }, gi) => (
            <div key={group || `g${gi}`} className={gi > 0 ? "mt-4" : ""}>
              {group && (isSidebarCollapsed ? (
                <div className="mx-2 mb-2 border-t border-slate-100" aria-hidden="true" />
              ) : (
                <div className="px-3 mb-1 text-2xs font-bold uppercase tracking-wider text-slate-500">{group}</div>
              ))}
              <div className="space-y-1">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavButton
                      key={item.id}
                      active={isNavActive(item.id)}
                      onClick={() => handleTabChange(item.id)}
                      icon={<Icon size={18} />}
                      label={item.label}
                      collapsed={isSidebarCollapsed}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="pt-3 mt-auto border-t border-slate-100 flex flex-col gap-1.5">
          {/* Feedback Button */}
          <a
            href="https://forms.gle/vTEZJmD2ZYjgAAELA"
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center ${isSidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'} py-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 border border-slate-200/60 transition-colors font-medium text-2xs group cursor-pointer`}
            title="Feedback geben"
          >
            <MessageSquareHeart size={16} className="text-emerald-700 shrink-0" />
            {!isSidebarCollapsed && (
              <div className="flex items-center justify-between w-full">
                <span>Feedback geben</span>
                <ExternalLink size={11} className="text-slate-500 group-hover:text-slate-600 transition-colors" />
              </div>
            )}
          </a>

          <div 
            onClick={() => setIsProfileModalOpen(true)}
            className={`flex items-center ${isSidebarCollapsed ? 'justify-center p-1' : 'gap-2.5 px-2 py-1.5'} rounded-lg hover:bg-slate-100/80 transition-colors cursor-pointer group select-none`}
            title="Mein Profil bearbeiten"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200/80 flex items-center justify-center text-slate-700 font-bold text-xs shrink-0 group-hover:border-slate-300 transition-colors">
              {profile?.displayName?.[0] || user.displayName?.[0] || user.email?.[0].toUpperCase()}
            </div>
            {!isSidebarCollapsed && (
              <div className="flex flex-col overflow-hidden min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-slate-900 truncate">{profile?.displayName || user.displayName || user.email?.split('@')[0]}</span>
                  <Settings size={12} className="text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </div>
                <div className="flex items-center gap-1.5 truncate text-2xs text-slate-600 font-medium">
                  <span className="text-emerald-700 font-semibold">{profile?.plan ? `Abo ${PLAN_LABELS[profile.plan]}` : formatUserRole(profile?.role)}</span>
                  {profile?.team && (
                    <>
                      <span>•</span>
                      <span className="truncate">{profile.team}</span>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          <Button variant="ghost" size="sm" className={`w-full ${isSidebarCollapsed ? 'justify-center px-0' : 'justify-start gap-2.5 px-2'} h-8 text-slate-600 hover:text-rose-600 hover:bg-rose-50/70 rounded-lg text-xs font-medium transition-colors cursor-pointer`} onClick={handleLogoutWithCheck}>
            <LogOut size={16} />
            {!isSidebarCollapsed && <span>Abmelden</span>}
          </Button>

          {!isSidebarCollapsed && (
            <div className="mt-1 flex items-center justify-center gap-2 text-2xs text-slate-500 font-medium border-t border-slate-100 pt-2 flex-wrap">
              <button onClick={() => setShowLegalModal('impressum')} className="hover:text-slate-700 transition-colors cursor-pointer">Impressum</button>
              <span>•</span>
              <button onClick={() => setShowLegalModal('datenschutz')} className="hover:text-slate-700 transition-colors cursor-pointer">Datenschutz</button>
              <span>•</span>
              <button onClick={() => setShowLegalModal('nutzung')} className="hover:text-slate-700 transition-colors cursor-pointer">Nutzung</button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Header (Menüband) */}
      <div className="md:hidden bg-white border-b border-slate-200/80 px-4 py-3 sticky top-0 z-50 print:hidden flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0" onClick={handleLogoClick}>
          {/* feste Größe + leerer Alt-Text: Der Schriftzug daneben nennt den Namen schon */}
          <img 
            src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
            alt="" 
            className="h-7 w-7 object-contain rounded-lg shrink-0"
            referrerPolicy="no-referrer"
          />
          <span className="text-base font-extrabold text-slate-900 tracking-tight">Coach<span className="text-emerald-700">Canvas</span></span>
        </div>
        {/* Seitenname steht nicht mehr hier: Er steht direkt darunter als Seitentitel und ist unten in der Leiste markiert */}
      </div>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-x-0 top-0 bottom-16 bg-white z-[45] md:hidden pt-16 px-5 pb-5 flex flex-col gap-4 overflow-y-auto animate-in fade-in slide-in-from-bottom-4 print:hidden" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
          <div className="flex items-center justify-between">
            <span className="text-base font-bold text-slate-900">Alle Bereiche</span>
            <Button aria-label="Menü schließen" variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(false)} className="h-8 w-8 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer">
              <X size={20} />
            </Button>
          </div>
          {navGroups.map(({ group, items }, gi) => (
            <div key={group || `m${gi}`}>
              {group && <div className="px-1 mb-1.5 text-2xs font-bold uppercase tracking-wider text-slate-500">{group}</div>}
              <div className="space-y-1.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavButton key={item.id} active={isNavActive(item.id)} onClick={() => handleTabChange(item.id)} icon={<Icon size={22} />} label={item.label} large />
                  );
                })}
              </div>
            </div>
          ))}

          {/* Mobile Feedback Button */}
          <a
            href="https://forms.gle/vTEZJmD2ZYjgAAELA"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setIsMobileMenuOpen(false)}
            className="flex items-center justify-between w-full p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100 transition-colors cursor-pointer text-xs mt-1"
          >
            <div className="flex items-center gap-2">
              <MessageSquareHeart size={16} className="text-emerald-700" />
              <span>Feedback geben</span>
            </div>
            <ExternalLink size={14} className="text-slate-500" />
          </a>
          
          <div className="mt-auto pt-6 border-t border-slate-100">
            <div className="flex items-center justify-center gap-4 text-xs text-slate-500 font-medium mb-4 flex-wrap">
              <button onClick={() => { setShowLegalModal('impressum'); setIsMobileMenuOpen(false); }} className="hover:text-slate-700 transition-colors cursor-pointer">Impressum</button>
              <span>•</span>
              <button onClick={() => { setShowLegalModal('datenschutz'); setIsMobileMenuOpen(false); }} className="hover:text-slate-700 transition-colors cursor-pointer">Datenschutz</button>
              <span>•</span>
              <button onClick={() => { setShowLegalModal('nutzung'); setIsMobileMenuOpen(false); }} className="hover:text-slate-700 transition-colors cursor-pointer">Nutzungsbedingungen</button>
            </div>
            <div className="flex items-center justify-between">
              <div 
                className="flex items-center gap-3 cursor-pointer"
                onClick={() => { setIsProfileModalOpen(true); setIsMobileMenuOpen(false); }}
              >
                <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 font-bold text-sm">
                  {profile?.displayName?.[0] || user.displayName?.[0] || user.email?.[0].toUpperCase()}
                </div>
                <div className="flex flex-col">
                  <span className="font-semibold text-slate-900 text-sm">{profile?.displayName || user.displayName}</span>
                  <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                    <span className="text-emerald-700 font-semibold">{profile?.plan ? `Abo ${PLAN_LABELS[profile.plan]}` : formatUserRole(profile?.role)}</span>
                    {profile?.team && (
                      <>
                        <span>•</span>
                        <span>{profile.team}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <Button aria-label="Abmelden" variant="ghost" size="icon" onClick={handleLogoutWithCheck} className="text-slate-500 hover:text-rose-600 cursor-pointer">
                <LogOut size={20} />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile: Leiste unten */}
      <nav
        aria-label="Hauptnavigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur border-t border-slate-200/80 print:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex items-stretch h-16">
          {mobilePrimaryItems.map((item) => {
            const Icon = item.icon;
            const active = !isMobileMenuOpen && isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabChange(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-2xs font-semibold cursor-pointer transition-colors ${active ? "text-emerald-700" : "text-slate-600"}`}
              >
                <span className={`flex items-center justify-center h-7 w-12 rounded-full transition-colors ${active ? "bg-emerald-50" : ""}`}>
                  <Icon size={20} />
                </span>
                {item.short}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-expanded={isMobileMenuOpen}
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-2xs font-semibold cursor-pointer transition-colors ${isMobileMenuOpen || isInMoreMenu ? "text-emerald-700" : "text-slate-600"}`}
          >
            <span className={`flex items-center justify-center h-7 w-12 rounded-full transition-colors ${isMobileMenuOpen || isInMoreMenu ? "bg-emerald-50" : ""}`}>
              {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </span>
            Mehr
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-3 sm:p-5 md:p-8 lg:p-10 pb-24 sm:pb-24 md:pb-8 lg:pb-10">
        <div className={`mx-auto w-full transition-all duration-200 ${
          activeTab === "periodization" || activeTab === "matchday-prep" || activeTab === "video-analysis"
            ? "max-w-[1920px] 2xl:max-w-[2200px] px-1 sm:px-3"
            : activeTab === "overview" || activeTab === "sessions" || activeTab === "changing-teams" || activeTab === "spielzeit"
            ? "max-w-7xl 2xl:max-w-[1750px]"
            : "max-w-5xl xl:max-w-6xl 2xl:max-w-7xl"
        }`}>
          <Suspense fallback={<PageLoader />}>
          <PlanBanner profile={profile} onOpenPlan={() => handleTabChange("abo")} />
          {canOpen("overview") && activeTab === "overview" && (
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
              onNavigateToDesigner={canOpen("designer") ? () => handleTabChange("designer") : undefined}
              onOpenPlan={() => handleTabChange("abo")}
            />
          )}
          {canOpen("sessions") && activeTab === "sessions" && (
            <SessionsTab 
              initialPrefill={sessionPrefill} 
              onClearPrefill={() => setSessionPrefill(null)} 
              sessionToEditId={sessionToEditId}
              onClearEditSessionId={() => setSessionToEditId(null)}
              onNavigateToPeriodization={canOpen("periodization") ? handleBackToPeriodization : undefined}
            />
          )}
          {canOpen("periodization") && activeTab === "periodization" && (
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
          {canOpen("changing-teams") && activeTab === "changing-teams" && <ChangingTeamsTab />}
          {canOpen("spielzeit") && activeTab === "spielzeit" && <SpielzeitTab onOpenKader={() => handleTabChange("kader")} onLock={setTrackerLock} />}
          {canOpen("kader") && activeTab === "kader" && <KaderTab />}
          {canOpen("designer") && activeTab === "designer" && (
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
          {canOpen("video-analysis") && activeTab === "video-analysis" && <VideoAnalysisTab />}
          {canOpen("matchday-prep") && activeTab === "matchday-prep" && <MatchdayPrepTab />}
          {canOpen("users") && activeTab === "users" && isSuperuser && <UserManagement />}
          {canOpen("abo") && activeTab === "abo" && <PlanTab />}
          </Suspense>
        </div>
      </main>

      {/* UNSAVED CHANGES BEFORE TAB SWITCH MODAL */}
      <Dialog open={isUnsavedTabModalOpen} onOpenChange={(open) => { if (!open) handleCancelTabChange(); }}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/80 flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-bold text-slate-900 tracking-tight text-left">
                  {unsavedSource === "designer" 
                    ? "Ungespeicherte Änderungen in der Grafik" 
                    : "Ungespeicherte Änderungen in der Periodisierung"}
                </DialogTitle>
                <p className="text-xs text-slate-600 mt-0.5">
                  Bereichswechsel bestätigen
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="p-6">
            <DialogDescription className="text-xs text-slate-600 font-normal text-left leading-relaxed">
              {unsavedSource === "designer"
                ? "Du hast Änderungen an deiner Zeichnung oder den Übungsdetails vorgenommen, die noch nicht in der Datenbank gespeichert wurden. Möchtest du diese Änderungen jetzt speichern, bevor du den Bereich verlässt?"
                : "Du hast Änderungen an deiner Periodisierungstabelle bzw. Wochendramaturgie vorgenommen, die noch nicht in der Datenbank gespeichert wurden. Möchtest du diese Änderungen jetzt speichern, bevor du den Bereich verlässt?"}
            </DialogDescription>
          </div>

          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex-col sm:flex-col gap-2">
            <Button
              type="button"
              onClick={handleSaveAndChangeTab}
              disabled={savingPeriodizationInTabChange}
              className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl h-9.5 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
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
              className="w-full border-slate-200 hover:bg-slate-50 text-slate-700 font-medium rounded-xl h-9 px-4 text-xs cursor-pointer"
            >
              Ohne Speichern wechseln
            </Button>

            <Button
              type="button"
              variant="ghost"
              disabled={savingPeriodizationInTabChange}
              onClick={handleCancelTabChange}
              className="w-full text-slate-600 hover:text-slate-800 hover:bg-slate-100 font-medium rounded-xl h-8 px-4 text-xs cursor-pointer"
            >
              {unsavedSource === "designer" ? "Abbrechen (im Grafikeditor bleiben)" : "Abbrechen & im Plan bleiben"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Suspense fallback={null}>
        <UserProfileModal 
          isOpen={isProfileModalOpen} 
          onClose={() => setIsProfileModalOpen(false)} 
        />

        <DailyExerciseFeedbackModal />
      </Suspense>

      <ConfirmDialog
        isOpen={!!logoutConfirmSource}
        onClose={() => setLogoutConfirmSource(null)}
        onConfirm={() => {
          if (logoutConfirmSource === "designer") {
            setDesignerHasUnsaved(false);
          } else if (logoutConfirmSource === "periodization") {
            setPeriodizationHasUnsaved(false);
          }
          setLogoutConfirmSource(null);
          logout();
        }}
        title={logoutConfirmSource === "designer" ? "Ungespeicherte Grafik-Änderungen verwerfen?" : "Ungespeicherte Periodisierungs-Änderungen verwerfen?"}
        message={
          logoutConfirmSource === "designer"
            ? "Du hast ungespeicherte Änderungen in deiner Grafik! Möchtest du dich wirklich abmelden? Ungespeicherte Änderungen gehen verloren."
            : "Du hast ungespeicherte Änderungen in der Periodisierung! Möchtest du dich wirklich abmelden? Ungespeicherte Änderungen gehen verloren."
        }
        confirmLabel="Verwerfen & abmelden"
        cancelLabel="Abbrechen"
        variant="danger"
      />
    </div>
  );
}

// --- Navigation ---
type NavItem = { id: string; label: string; short: string; icon: React.ElementType; group: string | null; superuserOnly?: boolean };

const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Übersicht", short: "Start", icon: Sparkles, group: null },
  { id: "periodization", label: "Wochenplanung", short: "Woche", icon: Layers, group: "Planen" },
  { id: "sessions", label: "Kalender", short: "Kalender", icon: Calendar, group: "Planen" },
  { id: "matchday-prep", label: "Spieltagsvorbereitung", short: "Spieltag", icon: ClipboardList, group: "Planen", superuserOnly: true },
  { id: "browse", label: "Übungssammlung", short: "Übungen", icon: Folder, group: "Toolbox" },
  { id: "video-analysis", label: "Videoanalyse", short: "Video", icon: MonitorPlay, group: "Toolbox" },
  { id: "changing-teams", label: "Changing Teams Turnier", short: "Turnier", icon: Shuffle, group: "Toolbox" },
  { id: "spielzeit", label: "Spielzeit-Tracker", short: "Spielzeit", icon: Timer, group: "Toolbox" },
  { id: "kader", label: "Kader", short: "Kader", icon: UsersRound, group: "Verwaltung" },
  { id: "users", label: "Nutzerverwaltung", short: "Nutzer", icon: Users, group: "Verwaltung", superuserOnly: true },
  { id: "abo", label: "Mein Abo", short: "Abo", icon: BadgeCheck, group: "Verwaltung" },
];

const STANDARD_ABO_ITEMS: NavItem[] = [
  { id: "browse", label: "Übungssammlung", short: "Übungen", icon: Folder, group: null },
  { id: "periodization", label: "Wochenplanung", short: "Woche", icon: Layers, group: null },
  { id: "designer", label: "Grafik erstellen", short: "Zeichnen", icon: PenTool, group: null },
];

// Unten auf dem Handy direkt erreichbar (Rest unter „Mehr“)
const MOBILE_PRIMARY = ["overview", "sessions", "browse", "spielzeit"];
const MOBILE_PRIMARY_PLANUNG = ["sessions", "browse", "abo"];
const MOBILE_PRIMARY_STANDARD = ["browse", "periodization", "designer"];

// Adresse je Bereich, z. B. …/#/kalender
const TAB_SLUGS: Record<string, string> = {
  overview: "uebersicht",
  periodization: "wochenplanung",
  sessions: "kalender",
  "matchday-prep": "spieltag",
  kader: "kader",
  browse: "uebungen",
  designer: "zeichnen",
  "video-analysis": "video",
  "changing-teams": "turnier",
  spielzeit: "spielzeit",
  users: "nutzer",
  abo: "abo",
};

function tabFromHash(hash: string): string | null {
  const m = hash.match(/^#\/([a-z-]+)/);
  if (!m) return null;
  const entry = Object.entries(TAB_SLUGS).find(([, slug]) => slug === m[1]);
  return entry ? entry[0] : null;
}

function groupNavItems(items: NavItem[]): { group: string | null; items: NavItem[] }[] {
  const groups: { group: string | null; items: NavItem[] }[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.group === item.group) last.items.push(item);
    else groups.push({ group: item.group, items: [item] });
  }
  return groups;
}

function NavButton({ active, onClick, icon, label, large, collapsed }: { key?: string, active: boolean, onClick: () => void, icon: React.ReactNode, label: string, large?: boolean, collapsed?: boolean }) {
  return (
    <button 
      onClick={onClick} 
      className={`w-full flex items-center ${collapsed ? 'justify-center px-0' : 'gap-2.5 px-3'} rounded-lg transition-colors duration-150 cursor-pointer ${
        large ? 'p-3.5 text-base font-semibold' : 'py-2 text-xs font-medium'
      } ${
        active 
          ? "bg-slate-900 text-white font-semibold shadow-xs" 
          : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
      }`}
      title={collapsed ? label : undefined}
    >
      <span className={`${active ? 'text-white' : 'text-slate-500 group-hover:text-slate-600'} shrink-0`}>{icon}</span>
      {!collapsed && <span className="truncate">{label}</span>}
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
    <div className="min-h-screen flex flex-col items-center justify-center bg-emerald-50/30 p-4">
      <Card className="max-w-md w-full p-8 space-y-6 rounded-2xl shadow-xl border-none">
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
            <p className="text-slate-600 font-medium mt-1">
              Ergänze bitte deine Angaben, um fortzufahren.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-600 ml-1">E-Mail</label>
            <Input 
              type="email"
              value={user?.email || ""} 
              disabled
              className="h-12 rounded-xl bg-slate-50 text-slate-600 border-slate-200 cursor-not-allowed"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-600 ml-1">Name</label>
            <Input 
              placeholder="Dein Name" 
              value={name}
              onChange={e => setName(e.target.value)}
              className="h-12 rounded-xl"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-600 ml-1">Verein</label>
            <Input 
              placeholder="Dein Verein / Klub" 
              value={verein}
              onChange={e => setVerein(e.target.value)}
              className="h-12 rounded-xl"
              required
            />
          </div>

          {error && <p className="text-xs text-rose-500 font-medium px-1">{error}</p>}

          <Button 
            type="submit" 
            disabled={submitting}
            className="w-full h-12 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : "Registrierung abschließen"}
          </Button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-200" /></div>
          <div className="relative flex justify-center text-xs"><span className="bg-white px-2 text-slate-500 font-bold">Oder</span></div>
        </div>

        <Button 
          onClick={logout} 
          variant="outline" 
          className="w-full h-11 rounded-xl font-bold gap-2 border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-rose-600 hover:border-rose-100 transition-all cursor-pointer"
        >
          <LogOut size={16} />
          Abmelden / Anderes Konto wählen
        </Button>
      </Card>
    </div>
  );
}
