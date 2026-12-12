import JSZip from 'jszip';
import {PdfStudioEngine} from '../../assets/pdf-studio-engine.js';
const LIMIT=30000;
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main',A='http://schemas.openxmlformats.org/drawingml/2006/main';
function xml(s){if(/<!DOCTYPE|<!ENTITY/i.test(s))throw Error('Unsupported XML declarations.');const doc=new DOMParser().parseFromString(s,'application/xml');if(doc.querySelector('parsererror'))throw Error('Invalid document XML.');return doc;}
const all=(e,ns,name)=>Array.from(e.getElementsByTagNameNS(ns,name));
async function office(file){const zip=await JSZip.loadAsync(await file.arrayBuffer()),entries=Object.values(zip.files);if(entries.length>3000||entries.reduce((n,e)=>n+(e._data?.uncompressedSize||0),0)>50000000)throw Error('Office file expands beyond the processing limit.');return zip;}
async function part(zip,name){const p=zip.file(name);if(!p)return null;if((p._data?.uncompressedSize||0)>8000000)throw Error('Document section is too large.');return xml(await p.async('string'));}
export async function extract(file){
 if(!file||file.size>20*1024*1024)throw Error('Choose a file up to 20 MB.');
 const ext=file.name.split('.').pop().toLowerCase();let sections=[];
 if(ext==='txt'||ext==='md'){sections=[await file.text()];}
 else if(ext==='docx'){const z=await office(file),doc=await part(z,'word/document.xml');if(!doc)throw Error('Invalid Word file.');sections=all(doc,W,'p').map(p=>all(p,W,'t').map(n=>n.textContent).join(''));}
 else if(ext==='pptx'){const z=await office(file),files=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>Number(a.match(/\d+/)[0])-Number(b.match(/\d+/)[0]));if(files.length>200)throw Error('Split presentations over 200 slides.');for(const [i,name] of files.entries()){const d=await part(z,name);if(d.documentElement.getAttribute('show')==='0')continue;const text=all(d,A,'p').map(p=>all(p,A,'t').map(t=>t.textContent).join('')).join('\n');sections.push('Slide file '+(i+1)+'\n'+text);}}
 else if(ext==='pdf'){const response=await fetch('/assets/pdfium.wasm');if(!response.ok)throw Error('PDF reader unavailable.');const e=await PdfStudioEngine.create(await response.arrayBuffer());try{const info=e.load(await file.arrayBuffer());if(info.encrypted&&!info.owner&&!(info.permissions&16))throw Error('PDF restricts text copying.');if(info.count>200)throw Error('Split PDFs over 200 pages.');for(let i=0;i<info.count;i++){const t=e.pageText(i).trim();if(t)sections.push('Page '+(i+1)+'\n'+t);if(sections.join('\n').length>LIMIT)break;}}finally{e.close();}}
 else throw Error('Use DOCX, PPTX, PDF, TXT or MD.');
 const source=sections.join('\n').trim();if(!source||!source.replace(/Slide file \d+/g,'').trim())throw Error('No selectable text found. For scanned PDFs, run OCR in Document Studio and paste the extracted text.');
 return {text:source.slice(0,LIMIT),truncated:source.length>LIMIT};
}
