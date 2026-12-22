export type SaveFileResult = 'shared' | 'downloaded' | 'cancelled';

/**
 * On phones the share panel lets people keep the file in Drive or send it to someone.
 * Everywhere else it is a normal download.
 */
export async function saveFile(name: string, content: string): Promise<SaveFileResult> {
  const file = new File([content], name, { type: 'application/json' });
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  if (isTouch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Some browsers refuse this kind of file. The download still works.
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
