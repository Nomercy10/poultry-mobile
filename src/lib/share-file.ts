import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';

/**
 * Saves text as a file and opens the share sheet (WhatsApp, email, Drive…).
 * Falls back to sharing the text itself if the phone can't share files.
 */
export async function shareTextFile(name: string, text: string, mimeType: string, title: string): Promise<void> {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  // A byte-order mark so Excel opens the ₹ sign and Hindi/Marathi text correctly.
  await file.write(`﻿${text}`);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: title, UTI: 'public.comma-separated-values-text' });
    return;
  }
  await Share.share({ title, message: text });
}

/**
 * Downloads a file the server builds (a PDF or Excel report) and opens the share
 * sheet. `headers` carries the sign-in token. Throws if the download fails.
 */
export async function shareDownload(
  url: string,
  name: string,
  mimeType: string,
  title: string,
  headers: Record<string, string>,
): Promise<void> {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  const saved = await File.downloadFileAsync(url, file, { headers, idempotent: true });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(saved.uri, { mimeType, dialogTitle: title });
    return;
  }
  throw new Error('Sharing is not available on this device');
}
