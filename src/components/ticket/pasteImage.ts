// Inlines a pasted image as a data URL at the caret; returns false when the clipboard holds no image.
export function pasteImageAsMarkdown(
  e: React.ClipboardEvent<HTMLTextAreaElement>,
  current: string,
  onChange: (next: string) => void,
): boolean {
  const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
  const blob = item?.getAsFile();
  if (!blob) return false;
  e.preventDefault();
  const pos = e.currentTarget.selectionStart;
  const reader = new FileReader();
  reader.onload = () => {
    const md = `\n![pasted image](${String(reader.result)})\n`;
    onChange(current.slice(0, pos) + md + current.slice(pos));
  };
  reader.readAsDataURL(blob);
  return true;
}
