import { execFileSync } from 'node:child_process';
import { readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const patterns=[['stripe-secret',/sk_(?:live|test)_[A-Za-z0-9]{24,}/g],['stripe-webhook',/whsec_[A-Za-z0-9]{24,}/g],['github-token',/(?:ghp|gho|github_pat)_[A-Za-z0-9_]{30,}/g],['aws-access-key',/AKIA[0-9A-Z]{16}/g],['mercadopago-token',/APP_USR-[A-Za-z0-9-]{30,}/g]] as const;
const findings:{source:string;rule:string;fingerprint:string}[]=[];let historyBlobs=0;let worktreeFiles=0;let skippedBinaryOrLarge=0;
function scan(bytes:Buffer,source:string){if(bytes.length>2*1024*1024||bytes.subarray(0,8192).includes(0)){skippedBinaryOrLarge++;return;}
  const value=bytes.toString('utf8');for(const [rule,pattern] of patterns)for(const match of value.matchAll(pattern))findings.push({source,rule,fingerprint:createHash('sha256').update(match[0]).digest('hex').slice(0,16)});}
const worktreeOnly=process.argv.includes('--worktree-only');
const objects=worktreeOnly?[]:execFileSync('git',['rev-list','--objects','--all'],{encoding:'utf8',maxBuffer:16*1024*1024}).trim().split('\n');
for(const object of objects){const [sha,...parts]=object.split(' ');if(!parts.length)continue;const type=execFileSync('git',['cat-file','-t',sha],{encoding:'utf8'}).trim();if(type!=='blob')continue;
  const size=Number(execFileSync('git',['cat-file','-s',sha],{encoding:'utf8'}));if(size>2*1024*1024){skippedBinaryOrLarge++;continue;}
  scan(execFileSync('git',['cat-file','blob',sha],{maxBuffer:3*1024*1024}),'history:'+sha.slice(0,12)+':'+parts.join(' '));historyBlobs++;
}
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
for(const file of new Set(files)){try{if(statSync(file).isFile()){scan(readFileSync(file),'worktree:'+file);worktreeFiles++;}}catch{}}
const report={status:findings.length?'FAIL':'PASS',scope:'Focused pattern scan; not equivalent to a full Gitleaks or ASVS assessment.',historyBlobs,worktreeFiles,skippedBinaryOrLarge,findings};
mkdirSync('docs/evidence',{recursive:true});writeFileSync(`docs/evidence/secret-scan${worktreeOnly?'-worktree':''}.json`,JSON.stringify(report,null,2));
console.log(JSON.stringify({status:report.status,historyBlobs,worktreeFiles,skippedBinaryOrLarge,findings:findings.length}));if(findings.length)process.exitCode=1;
