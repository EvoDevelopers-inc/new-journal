/** Сохраняет байты как файл через браузерную загрузку. */
export function saveBytes(name: string, bytes: Uint8Array | Blob): void {
  const href = URL.createObjectURL(bytes instanceof Blob ? bytes : new Blob([bytes as BlobPart]));
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}
