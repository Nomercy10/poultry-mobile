/** On the web, download the file instead (the file system module has no web support). */
export async function shareTextFile(name: string, text: string, mimeType: string): Promise<void> {
  // A byte-order mark so Excel opens the ₹ sign and Hindi/Marathi text correctly.
  const blob = new Blob(['﻿', text], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** On the web, fetch the file with the sign-in token and download it. */
export async function shareDownload(
  url: string,
  name: string,
  _mimeType: string,
  _title: string,
  headers: Record<string, string>,
): Promise<void> {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`Download failed (${response.status})`);
  const blob = await response.blob();
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
