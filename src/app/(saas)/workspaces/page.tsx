import React from "react";
import type { Metadata } from "next";
import { WorkspaceSelectorView } from "@/modules/app/components/WorkspaceSelectorView";

export const metadata: Metadata = {
  title: "Mis restaurantes",
  description: "Elige el restaurante con el que deseas trabajar en NexoFood.",
};

export default function WorkspacesPage() {
  return <WorkspaceSelectorView />;
}
