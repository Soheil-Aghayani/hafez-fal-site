// A couplet stays together when the available page width changes.
export function paginatePoem(lines, compact = false) {
  const couplets = [];
  for (let i = 0; i < lines.length; i += 2) couplets.push(lines.slice(i, i + 2));
  const capacity = compact ? 3 : 8;
  const pages = [];
  const count = Math.ceil(couplets.length / capacity);
  let offset = 0;
  for (let index = 0; index < count; index++) {
    const size = Math.ceil((couplets.length - offset) / (count - index));
    const chunk = couplets.slice(offset, offset + size);
    const split = compact ? chunk.length : Math.ceil(chunk.length / 2);
    pages.push({ offset, right: chunk.slice(0, split), left: chunk.slice(split) });
    offset += size;
  }
  return pages;
}
export function pageAtOffset(pages, offset) {
  if (!pages.length) return 0;
  let index = 0;
  for (let i = 1; i < pages.length; i++) {
    if (pages[i].offset > offset) break;
    index = i;
  }
  return index;
}
