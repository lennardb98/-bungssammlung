/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UploadTab } from "./components/UploadTab";
import { BrowseTab } from "./components/BrowseTab";

export default function App() {
  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Training App</h1>
          <p className="text-slate-500">Verwalte deine Übungsskizzen und Trainingskategorien.</p>
        </div>

        <Tabs defaultValue="browse" className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="browse">Übungen durchsuchen</TabsTrigger>
            <TabsTrigger value="upload">Neue Übung hochladen</TabsTrigger>
          </TabsList>
          <TabsContent value="browse" className="mt-6">
            <BrowseTab />
          </TabsContent>
          <TabsContent value="upload" className="mt-6">
            <UploadTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
