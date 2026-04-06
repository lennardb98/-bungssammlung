/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UploadTab } from "./components/UploadTab";
import { BrowseTab } from "./components/BrowseTab";
import { DesignerTab } from "./components/DesignerTab";
import { SessionsTab } from "./components/SessionsTab";
import { Search, PenTool, UploadCloud, Calendar, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function App() {
  const [activeTab, setActiveTab] = useState("browse");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-emerald-50/30 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex items-center justify-between mb-8 relative">
          <div className="flex items-center gap-4">
            <img 
              src="https://i.postimg.cc/mkHnWqG7/Gemini-Generated-Image-8syqqv8syqqv8syq.png" 
              alt="CoachCanvas Logo" 
              className="h-14 w-auto object-contain rounded-xl"
              referrerPolicy="no-referrer"
            />
            <div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tight">Coach<span className="text-emerald-500">Canvas</span></h1>
              <p className="text-slate-500 font-medium hidden sm:block">Dein digitaler Trainingsplaner</p>
            </div>
          </div>
          
          {/* Mobile Menu Toggle */}
          <Button 
            variant="ghost" 
            size="icon" 
            className="md:hidden z-50 relative"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </Button>

          {/* Mobile Menu Overlay */}
          {isMobileMenuOpen && (
            <div className="absolute top-full left-0 w-full mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl z-[100] md:hidden flex flex-col p-2 gap-1 animate-in slide-in-from-top-2">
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
            <BrowseTab />
          </TabsContent>
          <TabsContent value="sessions" className="mt-8">
            <SessionsTab />
          </TabsContent>
          <TabsContent value="designer" className="mt-8 hidden md:block">
            <DesignerTab />
          </TabsContent>
          <TabsContent value="upload" className="mt-8">
            <UploadTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
