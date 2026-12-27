'use strict';
// No npm install or server needed. All resources and worker code travel with index.html.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=(pathName,enc='utf8')=>fs.readFileSync(path.join(root,pathName),enc);
const data=require('../src/data.js');
const images={};
for(const group of [data.units,data.items,data.traits]){
  for(const x of Object.values(group)){
    images[x.icon]='data:image/png;base64,'+read('assets/'+x.icon,'base64');
  }
}
function bundle(files,entry){
  let map=files.map(n=>`'./${n}.js':function(module,require){\n${read('src/'+n+'.js')}\n}`).join(',\n');
  return `(function(){\n'use strict';\nconst factories={${map}},cache={};\nfunction require(n){if(!cache[n]){const m=cache[n]={exports:{}};factories[n](m,require);}return cache[n].exports;}\n${entry}\n})();`;
}
const logic=['data','weights','rules','loadouts','search','planner'];
const worker=bundle(logic,`const planner=require('./planner.js');
self.onmessage=e=>{
  const {id,options}=e.data;
  try {self.postMessage({id,result:planner.solve(options)});}
  catch(error){self.postMessage({id,error:String(error.message)});}
};`);
const web=bundle([...logic,'icons','catalog','view','dialogs','controller'],`require('./controller.js').start(${JSON.stringify(images)},${JSON.stringify(worker)});`);
const stage='data:image/svg+xml;base64,'+read('src/stage.svg','base64');
const css=read('src/style.css').replaceAll('@STAGE@',stage);
const logo=read('src/logo.svg').trim();
const html=read('src/shell.html')
  .replace('<!--LOGO-->',()=>logo)
  .replace('@FAVICON@','data:image/svg+xml;base64,'+Buffer.from(logo).toString('base64'))
  .replace('/*STYLE*/',()=>css)
  .replace('/*SCRIPT*/',()=>web.replace(/<\/script/gi,'<\\/script'));
fs.writeFileSync(path.join(root,'index.html'),html);
console.log('smeech/index.html  '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB  '+Object.keys(images).length+' icons');
