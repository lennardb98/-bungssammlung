/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UploadTab } from "./components/UploadTab";
import { BrowseTab } from "./components/BrowseTab";
import { DesignerTab } from "./components/DesignerTab";
import { SessionsTab } from "./components/SessionsTab";
import { SharedSessionView } from "./components/SharedSessionView";
import { HiddenStatsTable } from "./components/HiddenStatsTable";
import { TutorialOverlay } from "./components/TutorialOverlay";
import { Search, PenTool, UploadCloud, Calendar, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Exercise } from "@/types";

export default function App() {
  const [activeTab, setActiveTab] = useState("browse");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [editExercise, setEditExercise] = useState<Exercise | null>(null);
  const [sharedSessionId, setSharedSessionId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get("sharedSessionId");
    }
    return null;
  });
  const [isStatsTableOpen, setIsStatsTableOpen] = useState(false);
  
  const clickCountRef = useRef(0);
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      setSharedSessionId(params.get("sharedSessionId"));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  if (sharedSessionId) {
    return <SharedSessionView sessionId={sharedSessionId} />;
  }

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    setIsMobileMenuOpen(false);
    if (val !== "designer") {
      setEditExercise(null);
    }
  };

  const handleEditGraphic = (exercise: Exercise) => {
    setEditExercise(exercise);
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
    <div className="min-h-screen bg-emerald-50/30 p-4 md:p-8">
      <TutorialOverlay />
      <HiddenStatsTable isOpen={isStatsTableOpen} onClose={() => setIsStatsTableOpen(false)} />
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex flex-col mb-8 relative gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 cursor-pointer" onClick={handleLogoClick}>
              <img 
                src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
                alt="CoachCanvas Logo" 
                className="h-14 w-auto object-contain rounded-xl"
                referrerPolicy="no-referrer"
              />
              <div>
                <h1 className="text-3xl font-black text-slate-900 tracking-tight">Coach<span className="text-emerald-500">Canvas</span></h1>
                <p className="text-slate-500 font-medium hidden sm:block">Dein digitaler Trainingsplaner</p>
              </div>
            </div>
          </div>
          
          {/* Mobile Menu Toggle */}
          <div className="md:hidden">
            <Button 
              variant="outline" 
              className="w-full flex justify-center items-center gap-2 h-12 rounded-xl"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              <span className="font-semibold">{isMobileMenuOpen ? "Menü schließen" : "Menü öffnen"}</span>
            </Button>
          </div>

          {/* Mobile Menu Overlay */}
          {isMobileMenuOpen && (
            <div className="w-full bg-white border border-slate-200 rounded-2xl shadow-sm md:hidden flex flex-col p-2 gap-1 animate-in slide-in-from-top-2">
              <button onClick={() => handleTabChange("browse")} className={`flex items-center gap-3 p-4 rounded-xl font-semibold transition-all ${activeTab === "browse" ? "bg-emerald-50 text-emerald-700" : "text-slate-600 hover:bg-slate-50"}`}>
                <Search size={20} /> Sammlung
              </button>
              <button onClick={() => handleTabChange("sessions")} className={`flex items-center gap-3 p-4 rounded-xl font-semibold transition-all ${activeTab === "sessions" ? "bg-emerald-50 text-emerald-700" : "text-slate-600 hover:bg-slate-50"}`}>
                <Calendar size={20} /> Einheiten
              </button>
              <button onClick={() => handleTabChange("upload")} className={`flex items-center gap-3 p-4 rounded-xl font-semibold transition-all ${activeTab === "upload" ? "bg-emerald-50 text-emerald-700" : "text-slate-600 hover:bg-slate-50"}`}>
                <UploadCloud size={20} /> Hochladen
              </button>
              {/* "Grafik erstellen" is intentionally omitted on mobile */}
            </div>
          )}
        </div>

        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full relative">
          {/* Desktop Tabs */}
          <TabsList className="hidden md:grid w-full max-w-3xl grid-cols-4 bg-white shadow-sm border border-slate-200 rounded-2xl p-1.5 h-14 items-center">
            <TabsTrigger value="browse" className="w-full h-full rounded-xl text-slate-500 hover:text-slate-800 font-semibold data-[state=active]:bg-emerald-50 data-[state=active]:text-emerald-700 data-[state=active]:shadow-sm transition-all flex items-center justify-center gap-2">
              <Search size={16} /> Sammlung
            </TabsTrigger>
            <TabsTrigger value="sessions" className="w-full h-full rounded-xl text-slate-500 hover:text-slate-800 font-semibold data-[state=active]:bg-emerald-50 data-[state=active]:text-emerald-700 data-[state=active]:shadow-sm transition-all flex items-center justify-center gap-2">
              <Calendar size={16} /> Einheiten
            </TabsTrigger>
            <TabsTrigger value="designer" className="w-full h-full rounded-xl text-slate-500 hover:text-slate-800 font-semibold data-[state=active]:bg-emerald-50 data-[state=active]:text-emerald-700 data-[state=active]:shadow-sm transition-all flex items-center justify-center gap-2">
              <PenTool size={16} /> Grafik erstellen
            </TabsTrigger>
            <TabsTrigger value="upload" className="w-full h-full rounded-xl text-slate-500 hover:text-slate-800 font-semibold data-[state=active]:bg-emerald-50 data-[state=active]:text-emerald-700 data-[state=active]:shadow-sm transition-all flex items-center justify-center gap-2">
              <UploadCloud size={16} /> Hochladen
            </TabsTrigger>
          </TabsList>

          <TabsContent value="browse" className="mt-8">
            <BrowseTab onEditGraphic={handleEditGraphic} />
          </TabsContent>
          <TabsContent value="sessions" className="mt-8">
            <SessionsTab />
          </TabsContent>
          <TabsContent value="designer" className="mt-8 hidden md:block">
            <DesignerTab editExercise={editExercise} onSaveComplete={() => { setEditExercise(null); setActiveTab('browse'); }} />
          </TabsContent>
          <TabsContent value="upload" className="mt-8">
            <UploadTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
