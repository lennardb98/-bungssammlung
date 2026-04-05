/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UploadTab } from "./components/UploadTab";
import { BrowseTab } from "./components/BrowseTab";
import { DesignerTab } from "./components/DesignerTab";
import { SessionsTab } from "./components/SessionsTab";
import { Search, PenTool, UploadCloud, Calendar } from "lucide-react";

export default function App() {
  return (
    <div className="min-h-screen bg-emerald-50/30 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex items-center gap-4 mb-8">
          <img 
            src="https://i.postimg.cc/mkHnWqG7/Gemini-Generated-Image-8syqqv8syqqv8syq.png" 
            alt="CoachCanvas Logo" 
            className="h-14 w-auto object-contain rounded-xl"
            referrerPolicy="no-referrer"
          />
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Coach<span className="text-emerald-500">Canvas</span></h1>
            <p className="text-slate-500 font-medium">Dein digitaler Trainingsplaner</p>
          </div>
        </div>

        <Tabs defaultValue="browse" className="w-full">
          <TabsList className="grid w-full max-w-3xl grid-cols-4 bg-white shadow-sm border border-slate-200 rounded-2xl p-1.5 h-14 items-center">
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
          <TabsContent value="designer" className="mt-8">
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
