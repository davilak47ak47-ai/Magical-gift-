export interface AppStatusResponse {
  announcementBanner: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
}

export async function fetchAppStatus(): Promise<AppStatusResponse> {
  try {
    const res = await fetch('/api/app-status', { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) throw new Error('status');
    return (await res.json()) as AppStatusResponse;
  } catch {
    return {
      announcementBanner: '',
      maintenanceMode: false,
      maintenanceMessage: '',
    };
  }
}
