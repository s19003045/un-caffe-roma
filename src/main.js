import '@fontsource/molle/latin-400-italic.css';
import '@fontsource/vollkorn/latin-500.css';
import '@fontsource/vollkorn/latin-600.css';
import '@fontsource/vollkorn/latin-500-italic.css';
import './style.css';
// 招牌與菜單是畫在貼圖上的，字型要先到位
const fonts = ['400 italic 40px Molle', '500 20px Vollkorn', '600 20px Vollkorn'].map((f) => document.fonts.load(f, 'Caffè'));
Promise.race([Promise.allSettled(fonts), new Promise((r) => setTimeout(r, 2500))]).then(() => import('./app.js')).catch((e) => { console.error(e); document.body.classList.add('failed'); document.querySelector('#fail').hidden = false; });
