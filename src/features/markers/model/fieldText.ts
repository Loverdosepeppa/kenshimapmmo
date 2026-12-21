const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function parseHexColor(text: string): string | null {
  const trimmed = text.trim();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed.toLowerCase() : null;
}

export function parseColorInput(text: string): string | null {
  const trimmed = text.trim().toLowerCase();
  return trimmed === 'transparent' ? trimmed : parseHexColor(trimmed);
}
