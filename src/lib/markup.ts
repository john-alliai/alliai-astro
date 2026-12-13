// Title markup used in content files: *word* = yellow highlight, _words_ = hand-drawn underline, newline = line break.
// The text is escaped first, so content files cannot inject HTML.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const markup = (s: string, underline = 'und') =>
  esc(s)
    .replace(/\*([^*]+)\*/g, '<span class="hl">$1</span>')
    .replace(/(^|[\s(])_([^_]+)_/g, `$1<span class="${underline}">$2</span>`)
    .replace(/\n/g, '<br>');

/** The same text without markup, for alt text and aria labels. */
export const plain = (s: string) => s.replace(/[*_]/g, '').replace(/\n/g, ' ');
