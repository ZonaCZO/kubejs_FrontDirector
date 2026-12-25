// Run each actual KubeJS file in the same VM scope, respecting the priority header.
const fs=require('fs'), path=require('path'), vm=require('vm');
const dir=path.join(__dirname,'../server_scripts/state');
function loadState(sandbox, options={}) {
  const context=vm.createContext(sandbox);
  let files=fs.readdirSync(dir).filter(n=>n.endsWith('.js')&&!(options.omit||[]).includes(n)).map(name=>{
    const code=fs.readFileSync(path.join(dir,name),'utf8');
    const priority=Number((code.match(/^\/\/ priority: (-?\d+)$/m)||[])[1]||0);
    return {name,code,priority};
  });
  files.sort((a,b)=>b.priority-a.priority||(options.reverse?-1:1)*a.name.localeCompare(b.name));
  if(options.extra)files.splice(files.length-1,0,...options.extra);
  for(const f of files) {
    try {vm.runInContext(f.code,context,{filename:f.name});}
    catch(e) {if(!options.continueOnError)throw e; sandbox.console.error(String(e));}
  }
  return sandbox.state86Runtime;
}
module.exports={loadState};
