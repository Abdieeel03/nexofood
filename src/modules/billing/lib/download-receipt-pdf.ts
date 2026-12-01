"use client";

import { axiosClient } from "@/lib/axios";

export async function downloadReceiptPdf(
  endpoint: string,
  fallbackFilename: string
): Promise<void> {
  const response = await axiosClient.get<Blob>(endpoint, {
    responseType: "blob",
  });

  const blob = new Blob([response.data], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);

  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = fallbackFilename;
    link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}
