import { useState, useEffect, useRef } from "react";
import type { WorkspaceFormData } from "@/components/features/doctor/MedicalWorkspacePage";

export type SyncStatus = "idle" | "saving" | "saved" | "error";

interface UseAutoSaveResult {
  syncStatus: SyncStatus;
  lastSavedAt: Date | null;
}

export function useAutoSave(
  formData: WorkspaceFormData,
  appointmentId: string,
  isValid: boolean = true
): UseAutoSaveResult {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  
  // Use a ref to keep track of the latest data without triggering effects
  const latestData = useRef(formData);
  const latestIsValid = useRef(isValid);
  
  useEffect(() => {
    latestData.current = formData;
    latestIsValid.current = isValid;
  }, [formData, isValid]);

  useEffect(() => {
    if (!appointmentId) return;

    const handler = setTimeout(async () => {
      // Only auto-save if form is reasonably valid and has some data
      if (!latestIsValid.current) return;
      
      // Prevent saving completely empty initial forms
      const isEmpty = !latestData.current.diagnosis && !latestData.current.symptoms && latestData.current.prescriptions.length === 0;
      if (isEmpty) return;

      setSyncStatus("saving");

      try {
        // Mock API Call: PUT /api/v1/medical-records/draft
        // Replace with real API when ready
        await new Promise((resolve) => {
          setTimeout(() => {
            resolve("OK");
          }, 800);
        });

        // Also save to localStorage as backup
        localStorage.setItem(`draft_${appointmentId}`, JSON.stringify(latestData.current));
        
        setSyncStatus("saved");
        setLastSavedAt(new Date());
      } catch (error) {
        console.error("Auto-save failed:", error);
        
        // Fallback: Save to localStorage
        try {
          localStorage.setItem(`draft_${appointmentId}`, JSON.stringify(latestData.current));
          setSyncStatus("error");
          setLastSavedAt(new Date());
        } catch (storageError) {
          console.error("LocalStorage save failed:", storageError);
          setSyncStatus("error");
        }
      }
    }, 1500); // 1500ms debounce

    return () => {
      clearTimeout(handler);
    };
  }, [formData, appointmentId]); // Trigger effect whenever formData changes

  return { syncStatus, lastSavedAt };
}
