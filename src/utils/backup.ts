import { Capacitor, registerPlugin } from '@capacitor/core';

interface BackupExporterPlugin {
  saveBackup(options: {
    filename: string;
    content: string;
  }): Promise<{ saved: boolean; cancelled?: boolean; shared?: boolean }>;
  shareBackup(options: {
    filename: string;
    content: string;
  }): Promise<{ saved: boolean; shared?: boolean; cancelled?: boolean }>;
}

const BackupExporter = registerPlugin<BackupExporterPlugin>('BackupExporter');

export type ExportBackupOutcome =
  | 'saved'
  | 'shared'
  | 'copied'
  | 'cancelled'
  | 'failed';

export async function exportJsonBackup(
  filename: string,
  content: string,
): Promise<ExportBackupOutcome> {
  if (Capacitor.isNativePlatform()) {
    try {
      const result = await BackupExporter.saveBackup({ filename, content });
      if (result.cancelled) return 'cancelled';
      if (result.shared) return 'shared';
      if (result.saved) return 'saved';
    } catch {
      try {
        const shareResult = await BackupExporter.shareBackup({
          filename,
          content,
        });
        if (shareResult.saved) return 'shared';
      } catch {
        // Fall through to Web Share / Clipboard fallback
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(content);
        return 'copied';
      } catch {
        return 'failed';
      }
    }
    return 'failed';
  }

  try {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'saved';
  } catch {
    return 'failed';
  }
}
