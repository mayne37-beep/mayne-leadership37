import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {validate,grade} from '../../assets/forms-studio/model.js';
import {workbookData} from '../../src/forms-studio/workbook.js';
const id=c=>c.repeat(32);
test('Excel workbook round trip: tabs, numeric values, and untrusted text as text',async()=>{
 const form=validate({id:id('a'),kind:'quiz',title:'Workbook test',description:'',thanks:'Thanks',questions:[{id:id('b'),type:'choice',text:'Correct?',required:true,options:['Yes','No'],correct:['Yes'],points:5},{id:id('c'),type:'short',text:'Comment',required:true,options:[],correct:[],points:0}]});
 const row={id:id('d'),at:'2026-12-10T00:00:00Z',...grade(form,{[id('b')]:'Yes',[id('c')]:'=1+1'})};
 const event={name:'Class 1',status:'closed',form,responses:[row]};
 const data=await workbookData(event,[row]),book=new ExcelJS.Workbook();await book.xlsx.load(Buffer.from(data,'base64'));
 assert.deepEqual(book.worksheets.map(s=>s.name),['Overview','Question analysis','Answer breakdown','Score distribution','Responses']);
 assert.equal(book.getWorksheet('Responses').getCell('D2').value,100);
 assert.equal(book.getWorksheet('Responses').getCell('F2').value,'=1+1');
 assert.equal(book.getWorksheet('Responses').getCell('F2').type,ExcelJS.ValueType.String);
});
