// TOC アンカーと本文セクションで共有する id 生成。
export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\w]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function appId(app: string): string {
  return `app-${slugify(app)}`;
}

// handler の DOM id。位置(index)ではなく安定した handler.id で参照する。
// id はアプリ内一意なので app でスコープして衝突を防ぐ。
export function handlerDomId(app: string, handlerId: string): string {
  return `h-${slugify(app)}-${handlerId}`;
}
