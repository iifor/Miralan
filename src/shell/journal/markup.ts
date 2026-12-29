export const escapeText = (s: string) => s.replace(/[<>&"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
export const action = (key: string, label: string, primary = false) =>
  `<button type="button" data-act="${key}" class="${primary ? 'tj-primary' : 'tj-plain'}">${label}</button>`;
