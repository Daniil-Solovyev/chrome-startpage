import { LocalizedError } from '../i18n/messages';
export function downloadJson(name: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export async function readJson(file: File): Promise<unknown> {
  if (file.size > 15 * 1024 * 1024) throw new LocalizedError('jsonTooLarge');
  try { return JSON.parse(await file.text()) as unknown; } catch { throw new LocalizedError('invalidJson'); }
}
export async function readBackground(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 4 * 1024 * 1024) throw new LocalizedError('invalidImageType');
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new LocalizedError('unreadableImage')); reader.readAsDataURL(file);
  });
  await new Promise<void>((resolve, reject) => {
    const image = new Image(); image.onload = () => image.naturalWidth * image.naturalHeight <= 32_000_000 ? resolve() : reject(new LocalizedError('imageTooLarge'));
    image.onerror = () => reject(new LocalizedError('invalidImage')); image.src = data;
  });
  return data;
}
