import type { Shape } from './types';

// Shape を再帰描画する。スカラ(GoType 文字列) / [Shape] 配列 / オブジェクト の 3 形。
export function ShapeView({ shape }: { shape: Shape }) {
  if (typeof shape === 'string') {
    return <code className="font-mono text-sm text-emerald-600 dark:text-emerald-400">{shape}</code>;
  }
  if (Array.isArray(shape)) {
    return (
      <span className="font-mono text-sm text-zinc-500">
        [<ShapeView shape={shape[0]} />]
      </span>
    );
  }
  return (
    <ul className="my-1.5 space-y-2 border-l border-zinc-200 dark:border-zinc-800 pl-4">
      {Object.entries(shape).map(([field, child]) => (
        <li key={field} className="text-sm leading-relaxed">
          <span className="font-mono text-zinc-700 dark:text-zinc-300">{field}</span>
          <span className="text-zinc-400 dark:text-zinc-600">: </span>
          <ShapeView shape={child} />
        </li>
      ))}
    </ul>
  );
}
