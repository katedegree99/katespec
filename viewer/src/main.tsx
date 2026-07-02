import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

// 初期テーマを描画前に適用（既定はダーク）。localStorage の選択を優先。
const saved = localStorage.getItem('theme');
const dark = saved ? saved === 'dark' : true;
document.documentElement.classList.toggle('dark', dark);

const el = document.getElementById('root');
if (el) createRoot(el).render(<App />);
