param([switch]$Doctor,[switch]$Current,[switch]$Candidate,[switch]$Settings)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/../../..").Path
Set-Location $root
function CheckPorts {
  $ports=Get-NetTCPConnection -State Listen | Where-Object LocalPort -in 31738,31739
  if($ports){throw 'Lab ports in use. Leave existing processes alone.'}
}
CheckPorts
foreach($name in 'node','npm.cmd','gh','tar.exe'){Get-Command $name|Out-Null}
node --check native-test.mjs
if($LASTEXITCODE){throw 'Harness syntax'}
node -e "require('node:sqlite');require('playwright');console.log(process.version,require(process.env.APPDATA+'/npm/node_modules/openclaw/package.json').version)"
if($LASTEXITCODE){throw 'Missing lab dependencies'}
if(!(Test-Path "$env:ProgramFiles/Google/Chrome/Application/chrome.exe")){throw 'Chrome required'}
if($Settings){
  node --check "$PSScriptRoot/settings.mjs"
  if($LASTEXITCODE){throw 'Settings harness syntax'}
}
function CheckBoardSkill([string]$PackageRoot){
  $manifest=Get-Content -LiteralPath "$PackageRoot/openclaw.plugin.json" -Raw | ConvertFrom-Json
  if($manifest.skills -notcontains './skills'){throw 'Missing agent skill registration'}
  $skill=Get-FileHash -LiteralPath "$PackageRoot/skills/tldraw/SKILL.md"
  if($skill.Hash -ne (Get-FileHash -LiteralPath "$root/skills/tldraw/SKILL.md").Hash){throw 'Stale tldraw skill. Run node build.mjs first.'}
}
if($Current){
  CheckBoardSkill "$root/release"
  if($Candidate -or !$Settings){throw 'Use -Current with -Settings only'}
  foreach($file in 'package.json','server.cjs','worker.js','dist/control-ui/index.js','openclaw.plugin.json'){
    Get-Item -LiteralPath "$root/release/$file"|Out-Null
  }
  $env:TLDRAW_VERIFY_CURRENT='1'
}else{$env:TLDRAW_VERIFY_CURRENT='0'}
if($Candidate){
  $asset='openclaw-tldraw-0.10.2.tgz'
  $sha=(Get-FileHash "$root/$asset").Hash
}elseif(!$Current){
$repo='TheAngryPit/openclaw-tldraw'
if((gh api "repos/$repo" --jq .visibility) -ne 'private'){throw 'Check private access'}
$asset='openclaw-tldraw-0.9.0.tgz'
$sha='22a3c7dc4d7090486926758b349686d11a7d73803d167740d3ee252d71c6f88c'
if((gh api "repos/$repo/releases/tags/v0.9.0" --jq '.assets[0].digest') -ne "sha256:$sha"){throw 'Unexpected release'}
}
if($Doctor){'Doctor OK';exit 0}
$run=Join-Path $root ('proof/verify-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path "$run/scratch"|Out-Null
Write-Output $run
Set-Location "$run/scratch"
try {
  if($Current){
    $asset=npm.cmd pack "$root/release" --ignore-scripts --silent --offline
    if($LASTEXITCODE -or $asset -notmatch '^openclaw-tldraw-[0-9.]+\.tgz$'){throw 'Local pack failed'}
    $sha=(Get-FileHash -LiteralPath $asset).Hash
    Get-FileHash "$root/release/server.cjs","$root/release/dist/control-ui/index.js"|Select-Object Hash,Path|ConvertTo-Json > "$run/current.json"
  }elseif($Candidate){Copy-Item "$root/$asset" .}else{gh release download v0.9.0 -R $repo -p $asset}
  if($LASTEXITCODE -or (Get-FileHash $asset).Hash -ne $sha){throw 'Archive mismatch'}
  $sha|Set-Content "$run/hash.txt"
  tar.exe -xf $asset
  if($LASTEXITCODE){throw 'Extraction failed'}
  if($Current){CheckBoardSkill 'package'}
  npm.cmd install --prefix package --offline --ignore-scripts --no-audit --no-fund
  if($LASTEXITCODE){throw 'Offline dependency cache incomplete'}
  $env:TLDRAW_LAB_PACKAGE=(Resolve-Path package).Path
  $env:TEMP=$env:TMP=(Get-Location).Path
  Get-ChildItem Env:OPENCLAW_*|ForEach-Object {Remove-Item -LiteralPath ("Env:"+$_.Name)}
  Set-Location $run
  CheckPorts
  $extra=@()
  if($Settings){$extra+='--settings'}elseif($Candidate){$extra+='--themes'}
  node "$root/native-test.mjs" --library @extra 1>stdout.log 2>stderr.log
  $code=$LASTEXITCODE
  $code|Set-Content exit.txt
  Get-Content stdout.log
  if($code){throw 'UI failed. Inspect private stderr locally.'}
  if($Current -and (Get-Item 'proof/thread.png').Length -lt 1000){throw 'Missing thread proof'}
  foreach($file in 'one','two','three','native','library','library-flow','library-chat'){
    if((Get-Item "proof/$file.png").Length -lt 1000){throw "Missing $file"}
  }
  $db=@(Get-ChildItem scratch -Filter library.sqlite -Recurse)
  if($db.Count -ne 1){throw 'Expected one new catalog'}
  node -e "const db=new (require('node:sqlite').DatabaseSync)(process.argv[1],{readOnly:true,timeout:5000});const list=t=>db.prepare('SELECT name FROM '+t+' ORDER BY name').all().map(r=>r.name);const names=list('boards'),versions=list('versions');console.log(JSON.stringify({names,versions}));require('node:assert/strict').deepEqual([names,versions],[['Decision map',...(process.env.TLDRAW_VERIFY_CURRENT==='1'?['Restored · Automatic snapshot']:[]),'Restored · Initial sketch',...(process.env.TLDRAW_VERIFY_CURRENT==='1'?['Restored · Media']:[]),'Second map'],['Initial sketch',...(process.env.TLDRAW_VERIFY_CURRENT==='1'?['Media']:[])]]);db.close()" $db[0].FullName >catalog.json 2>catalog.stderr.log
  if($LASTEXITCODE){
    Get-Content catalog.stderr.log
    if(!(Get-Item catalog.json).Length){throw 'Catalog read failed. Inspect catalog.stderr.log.'}
    throw 'Catalog mismatch. Compare catalog.json with the expected boards and versions.'
  }
  Get-Content catalog.json
} finally {
  Set-Location $root
  CheckPorts
  Add-Type -AssemblyName Microsoft.VisualBasic
  $path=(Resolve-Path -LiteralPath "$run/scratch").Path
  if($path -ne "$run\scratch" -or (Get-Item $path).Attributes.HasFlag([IO.FileAttributes]::ReparsePoint)){throw 'Unexpected scratch path'}
  [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($path,'OnlyErrorDialogs','SendToRecycleBin')
  if(Test-Path $path){throw 'Scratch retained'}
}
Get-Item "$run/proof/library-chat.png","$run/catalog.json"|Select-Object Name,Length
if($Settings){
  $rows=@(Get-Content "$run/settings.json" -Raw|ConvertFrom-Json)
  if($rows.Count -ne 6){throw 'Incomplete theme evidence'}
  if($rows|Where-Object { !$_.sameView -or !$_.samePage -or !$_.selected }){
    throw 'Palette sequence completed but workspace continuity failed. See settings.json.'
  }
}
