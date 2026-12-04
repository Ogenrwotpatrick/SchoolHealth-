const fs = require('fs');
const path = 'backend/routes/adminManagement.js';
const s = fs.readFileSync(path, 'utf8');
let stack = [];
let inSingle=false,inDouble=false,inTemplate=false;
for(let i=0;i<s.length;i++){
  const c=s[i];
  const next=s[i+1];
  if(inSingle){ if(c==='\\') { i++; continue; } if(c==="'") { inSingle=false; continue; } continue; }
  if(inDouble){ if(c==='\\') { i++; continue; } if(c==='"') { inDouble=false; continue; } continue; }
  if(inTemplate){ if(c==='\\') { i++; continue; } if(c==='`') { inTemplate=false; continue; } continue; }
  if(c==='"'){ inDouble=true; continue; }
  if(c==="'"){ inSingle=true; continue; }
  if(c==='`'){ inTemplate=true; continue; }
  if(c==='/' && next==='/'){ while(i<s.length && s[i] !== '\n') i++; continue; }
  if(c==='/' && next==='*'){ i+=2; while(i<s.length && !(s[i]==='*' && s[i+1]==='/')) i++; i++; continue; }
  if('{(['.includes(c)) stack.push({c,i});
  else if('})]'.includes(c)){
    const last = stack.pop();
    const pairs = { '{': '}', '(': ')', '[': ']' };
    if(!last || pairs[last.c] !== c){
      console.log('Mismatch', c, 'at', i);
      console.log('Last on stack:', last);
      process.exit(0);
    }
  }
}
if(inSingle||inDouble||inTemplate){
  console.log('Unclosed string or template literal detected');
} else if(stack.length){
  console.log('Unclosed symbols:');
  for(const it of stack){
    const line = s.slice(0,it.i).split('\n').length;
    const ctx = s.slice(Math.max(0,it.i-80), Math.min(s.length, it.i+80)).replace(/\n/g,'\\n');
    console.log(`  ${it.c} at ${it.i} (line ${line}): ...${ctx}...`);
  }
} else {
  console.log('All balanced');
}
