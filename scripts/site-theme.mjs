// Presentation-only dark theme generated from each page's existing CSS.
// The original HTML, CSS, app code, student URLs and access rules are untouched.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import postcss from 'postcss'; // already pinned in package-lock via sanitize-html

const scope = ':where(html[data-mayne-theme="dark"])';
const rootScope = 'html[data-mayne-theme="dark"]';
const skipSelector = /(?:\b(?:svg|canvas|img|video|iframe)\b|(?:^|[.#\s-])(?:qr(?:-code)?|qrcode|chart|plot|diagram|media-preview|program-output|slide-preview|slide-canvas|video-preview|document-preview|swatch|color-picker|palette)(?:$|[\s.#:[>_-]))/i;
const themeColors = {
  canvas: '#0c1d30', panel: '#142d47', raised: '#1b3653',
  text: '#f0f5fb', muted: '#b9cadd', gold: '#e9bd71', line: '#45556a',
};
function parseColor(v) {
  v=v.trim().toLowerCase();
  if(v==='white') return [255,255,255,1];
  if(v==='black') return [0,0,0,1];
  let m=v.match(/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if(m){let s=m[1];if(s.length<=4)s=[...s].map(c=>c+c).join('');return [parseInt(s.slice(0,2),16),parseInt(s.slice(2,4),16),parseInt(s.slice(4,6),16),s.length===8?parseInt(s.slice(6,8),16)/255:1];}
  m=v.match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*(\d*\.?\d+))?\s*\)$/);
  return m?[+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]]:null;
}
const lightness=([r,g,b])=>(r*.2126+g*.7152+b*.0722)/255;
const chroma=([r,g,b])=>Math.max(r,g,b)-Math.min(r,g,b);
const warmAccent=([r,g,b])=>r>130&&g>75&&r>g&&g>b+35;
const pale=c=>lightness(c)>.69&&(chroma(c)<85||Math.min(...c.slice(0,3))>165);
const tokenPattern=/(?:var\(\s*--[\w-]+\s*\)|rgba?\([^()]*\)|#[\da-f]{8}\b|#[\da-f]{6}\b|#[\da-f]{4}\b|#[\da-f]{3}\b|\bwhite\b|\bblack\b)/gi;
function resolve(token,vars){
  const name=token.match(/^var\(\s*(--[\w-]+)\s*\)$/i)?.[1];
  return parseColor(name?vars.get(name)||'':token);
}
function mapColor(token,kind,vars,context){
  const c=resolve(token,vars);
  if(!c||c[3]<.80)return token;
  const l=lightness(c),s=chroma(c);
  if(kind==='surface' && pale(c)){
    // Keep intentional gold accents and saturated category/status colors.
    if(warmAccent(c)&&s>70)return token;
    return context.canvas?themeColors.canvas:l>.94?themeColors.panel:themeColors.raised;
  }
  if(kind==='line' && pale(c)) return themeColors.line;
  if(kind==='text' && !context.keepText && l<.53) {
    // Keep hue distinctions for warning, success and assessment category text.
    if(s>65&&c[0]>c[2]+35&&c[0]>c[1]+25)return '#ffb6b2';
    if(s>65&&c[1]>c[0]+30&&c[1]>c[2]+10)return '#a4e0bf';
    if(s>70&&c[2]>c[1]+30&&c[0]>c[1]+15)return '#d5c4f7';
    if(warmAccent(c)||context.brandAccent)return themeColors.gold;
    return l>.29?themeColors.muted:themeColors.text;
  }
  return token;
}
function transformValue(value,kind,vars,context){
  // Never alter image/QR sources or paint/shadow functions.
  if(/\burl\s*\(|\bimage-set\s*\(/i.test(value))return value;
  return value.replace(tokenPattern,t=>mapColor(t,kind,vars,context));
}
function scopeSelector(selector) {
  const s=selector.trim();
  if(!s||skipSelector.test(s))return null;
  if(/^:root\b/.test(s))return s.replace(/^:root\b/,':root'+scope);
  if(/^html(?=$|[.#:\s>+~[])/i.test(s))return s.replace(/^html/i,'html'+scope);
  return scope+' '+s;
}
function inExcludedAtRule(rule) {
  for(let p=rule.parent;p;p=p.parent) {
    if(p.type==='atrule' && (/keyframes|font-face|page|property|starting-style/i.test(p.name)|| (p.name==='media' && /\bprint\b/i.test(p.params))))return true;
  }
  return false;
}
export function generateDarkCss(styles, { branded=false }={}) {
  const roots=styles.map(source=>{try{return postcss.parse(source);}catch{return null;}}).filter(Boolean);
  const vars=new Map();
  for(const root of roots) root.walkRules(r=>{
    if(!/(?:^|,)\s*(?::root|html)\s*(?:,|$)/.test(r.selector))return;
    r.walkDecls(/^--/,d=>{if(parseColor(d.value))vars.set(d.prop,d.value);});
  });
  const result=postcss.root();
  for(const root of roots){
    const output=root.clone();
    output.walkRules(rule=>{
      if(inExcludedAtRule(rule)){rule.remove();return;}
      const selectors=postcss.list.comma(rule.selector).map(scopeSelector).filter(Boolean);
      if(!selectors.length){rule.remove();return;}
      const background=rule.nodes.filter(n=>n.type==='decl'&&/^(background|background-color)$/.test(n.prop)).at(-1)?.value||'';
      const base=resolve(background,vars);
      const context={
        canvas:postcss.list.comma(rule.selector).some(s=>/^(html|body|:root)\s*$/.test(s.trim())),
        keepText:!!base&&((warmAccent(base)&&chroma(base)>70)||(!pale(base)&&lightness(base)>.50)),
        brandAccent:false,
      };
      rule.selector=selectors.join(',');
      for(const node of [...rule.nodes]){
        if(node.type!=='decl'){node.remove();continue;}
        const prop=node.prop.toLowerCase();
        const kind=prop==='color'?'text':/^(?:background|background-color)$/.test(prop)?'surface':/^(?:border(?:-(?:top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end))?(?:-color)?|outline-color)$/.test(prop)?'line':null;
        if(!kind){node.remove();continue;}
        // On the common Mayne pages, the existing blue link/heading accent becomes gold.
        const brandAccent=branded&&kind==='text'&&(/var\(--blue(?:-deep)?\)/.test(node.value)||/^\s*#(?:235d97|184979|24629d|295b83)\s*$/i.test(node.value));
        const replacement=transformValue(node.value,kind,vars,{...context,brandAccent});
        if(replacement===node.value)node.remove();else node.value=replacement;
      }
      if(!rule.nodes.length)rule.remove();
    });
    // Keep nested screen media/support queries with changed declarations only.
    output.walkAtRules(a=>{if(!['media','supports','container','layer'].includes(a.name)||!a.nodes)a.remove();});
    let changed=true;while(changed){changed=false;output.walkAtRules(a=>{if(a.nodes&&!a.nodes.length){a.remove();changed=true;}});}
    output.walkComments(c=>c.remove());
    if(output.nodes.length) result.append(...output.nodes);
  }
  return result.toString();
}

const controlsCss=String.raw`
#mayne-theme-switch{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));z-index:60;display:inline-flex;align-items:center;justify-content:center;gap:7px;min-width:92px;min-height:42px;padding:9px 13px;border:1px solid #bf9a53;border-radius:999px;background:#fff;color:#152d49;box-shadow:0 4px 18px #0b20352a;font:700 12px/1.2 system-ui,sans-serif;cursor:pointer;white-space:nowrap;letter-spacing:0;text-transform:none}
#mayne-theme-switch:focus-visible{outline:3px solid #e9bd71;outline-offset:3px}
html[data-mayne-theme="dark"] #mayne-theme-switch{background:#142d47;color:#f1cf8e;border-color:#e9bd71}
:fullscreen #mayne-theme-switch,body:has(#output:not([hidden])) #mayne-theme-switch{display:none}
@media print{#mayne-theme-switch{display:none!important}}
`;
const darkBase=String.raw`
html[data-mayne-theme="dark"]{color-scheme:dark;background:#0c1d30;color:#f0f5fb;accent-color:#e9bd71}
html[data-mayne-theme="dark"] body{background-color:#0c1d30;color:#f0f5fb}
html[data-mayne-theme="dark"] :where(input,select,textarea):not([type=checkbox],[type=radio],[type=range],[type=color],[type=file]){background-color:#142d47;color:#f0f5fb;border-color:#45556a}
html[data-mayne-theme="dark"] :where(input,textarea)::placeholder{color:#b9cadd}
html[data-mayne-theme="dark"] :where(a,button,input,select,textarea):focus-visible{outline-color:#e9bd71}
html[data-mayne-theme="dark"] :where(header.header,header.site-header,.site-head,.brandbar,.app-header,.topbar){border-bottom-color:#c69e55}
`;
const sharedBrand=String.raw`
html[data-mayne-theme="dark"] .header{background:#10243a;border-bottom:1px solid #c69e55}
html[data-mayne-theme="dark"] .brand-name{color:#f0f5fb}
html[data-mayne-theme="dark"] .brand-name b{color:#e9bd71}
html[data-mayne-theme="dark"] .nav a{color:#dce7f2}
html[data-mayne-theme="dark"] .nav a:hover,html[data-mayne-theme="dark"] .nav a[aria-current="page"]{color:#e9bd71}
html[data-mayne-theme="dark"] .nav .nav-button,html[data-mayne-theme="dark"] .btn.primary{background:#e9bd71;border-color:#e9bd71;color:#10243a}
html[data-mayne-theme="dark"] .btn.primary:hover{background:#f1d097;color:#10243a}
html[data-mayne-theme="dark"] .btn.secondary,html[data-mayne-theme="dark"] .btn.flat{background:#142d47;border-color:#c69e55;color:#e9bd71}
html[data-mayne-theme="dark"] .quick-launch-grid>a,html[data-mayne-theme="dark"] .journey-tile,html[data-mayne-theme="dark"] .page-card,html[data-mayne-theme="dark"] .catalog-card{border-color:#526078}
html[data-mayne-theme="dark"] .quick-launch-grid>a:hover,html[data-mayne-theme="dark"] .journey-tile:hover,html[data-mayne-theme="dark"] .page-card:hover,html[data-mayne-theme="dark"] .catalog-card:hover{border-color:#e9bd71}
html[data-mayne-theme="dark"] .catalog-filter.active,html[data-mayne-theme="dark"] .catalog-filter[aria-pressed="true"]{background:#e9bd71;color:#10243a;border-color:#e9bd71}
`;
const darkStudio=String.raw`
html[data-mayne-theme="dark"]{--bg:#0c1d30;--pane:#142d47;--pane-deep:#10243a;--surface:#1b3653;--panel:#142d47;--panel-high:#1b3653;--line:#45556a;--line-soft:#344960;--thin:#344960;--accent:#e9bd71;--accent-ink:#10243a;--gold:#e9bd71;--gold-soft:#e9bd7120}
html[data-mayne-theme="dark"] :where(.app-header,.topbar){background:#10243a;border-bottom-color:#c69e55}
`;
const assessmentOverrides=String.raw`
html[data-mayne-theme="dark"]{--studio-bg:#0c1d30;--studio-surface:#142d47;--studio-soft:#1b3653;--studio-ink:#f0f5fb;--studio-muted:#b9cadd;--studio-line:#45556a;--studio-gold:#e9bd71;--bg-container:#142d47;--bg-card:#142d47;--bg-question:#1b3653;--text-main:#f0f5fb;--text-muted:#b9cadd;--border-color:#45556a;--border-light:#344960}
html[data-mayne-theme="dark"] body[data-active-tab]{--bg-body:#0c1d30}
`;
const boot=String.raw`
(()=>{'use strict';
const key='mayne-leadership-theme-v1', root=document.documentElement;
const params=new URLSearchParams(location.search);
// Do not touch dedicated clean program feeds or embedded document/lesson frames.
if(params.get('output')==='1'||window.self!==window.top)return;
const cleanView=/(?:-present|-projector|-display|-output)\.html$/i.test(location.pathname);
let mode='light';
try{if(localStorage.getItem(key)==='dark')mode='dark';}catch{}
const meta=document.querySelector('meta[name="theme-color"]');
const originalMeta=meta?.getAttribute('content');
let button;
function apply(next,persist=false){
 mode=next==='dark'?'dark':'light';
 if(mode==='dark')root.dataset.mayneTheme='dark';else delete root.dataset.mayneTheme;
 if(meta&&originalMeta!==null)meta.setAttribute('content',mode==='dark'?'#0c1d30':originalMeta);
 if(button){button.setAttribute('aria-pressed',String(mode==='dark'));button.setAttribute('aria-label',mode==='dark'?'Switch to original light mode':'Switch to navy and gold dark mode');button.textContent=mode==='dark'?'☀ Light':'☾ Dark';}
 if(persist)try{localStorage.setItem(key,mode);}catch{}
}
apply(mode);
function mount(){
 if(cleanView||document.getElementById('mayne-theme-switch'))return;
 button=document.createElement('button');button.id='mayne-theme-switch';button.type='button';
 button.addEventListener('click',()=>apply(mode==='dark'?'light':'dark',true));
 document.body.append(button);apply(mode);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
window.addEventListener('storage',event=>{if(event.key===key)apply(event.newValue);});
window.addEventListener('pageshow',()=>{try{apply(localStorage.getItem(key));}catch{}});
})();
`;

// HTML pages may use local external styles and/or inline styles. No new public
// routes are necessary, so PIN-free student pages stay PIN-free.
export async function themePage(html, filename, rootDir) {
  if(!/<\/head\s*>/i.test(html)||html.includes('id="mayne-theme-css"'))return html;
  const styles=[];
  const styleTags=/<style\b[^>]*>([\s\S]*?)<\/style\s*>|<link\b[^>]*>/gi;
  let m;
  while((m=styleTags.exec(html))){
    if(m[1]!==undefined){styles.push(m[1]);continue;}
    if(!/\brel\s*=\s*["']?stylesheet\b/i.test(m[0]))continue;
    const href=m[0].match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
    if(!href||/^(?:[a-z]+:|\/\/)/i.test(href))continue;
    const file=path.resolve(rootDir,href.replace(/^\//,'').split(/[?#]/)[0]);
    if(!file.startsWith(path.resolve(rootDir)+path.sep))continue;
    try{styles.push(await readFile(file,'utf8'));}catch{}
  }
  const branded=/<link\b[^>]*href=["']\/?assets\/styles\.css(?:[?"'])/i.test(html);
  const studio=/^(?:mayne-studio|video-editor)\.html$/i.test(filename);
  // Some specialized studios are already dark by design. Keep their existing
  // dark UI in "Light" mode, and adapt their chrome to the navy/gold palette.
  const alreadyDark=studio||styles.some(s=>/:root\s*\{[^}]*color-scheme\s*:\s*dark\b/i.test(s));
  const assessment=/^leadership-assessments\.html$/i.test(filename);
  const generated=alreadyDark?'':generateDarkCss(styles,{branded});
  const css=controlsCss+'\n@media screen{\n'+darkBase+'\n'+generated+'\n'+(branded?sharedBrand:'')+'\n'+(studio?darkStudio:'')+'\n'+(assessment?assessmentOverrides:'')+'\n}';
  // Run preference setup after original meta tags, before the browser paints.
  return html.replace(/<\/head\s*>/i,()=>'<style id="mayne-theme-css">'+css.replace(/<\/style/gi,'<\\/style')+'</style><script id="mayne-theme-boot">'+boot+'</script></head>');
}
