param(
  [switch]$SkipSelfExtract,
  [switch]$RefreshDependencies,
  [string]$OutputPath = ""
)
$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Source = Join-Path $Root "src\index.template.html"
$ConfigPath = Join-Path $Root "app.config.json"
$DepsPath = Join-Path $Root "dependencies.json"
$VendorDir = Join-Path $Root "vendor"
$SelfExtractBuilder = Join-Path $Root "scripts\build-self-extract.ps1"
function Get-Sha256Hex([string]$Path) {$stream=[IO.File]::OpenRead($Path);try{$sha=[Security.Cryptography.SHA256]::Create();try{return (($sha.ComputeHash($stream)|ForEach-Object{$_.ToString("x2")})-join"")}finally{$sha.Dispose()}}finally{$stream.Dispose()}}
function Get-Sha256HexFromBytes([byte[]]$Bytes) {$sha=[Security.Cryptography.SHA256]::Create();try{return (($sha.ComputeHash($Bytes)|ForEach-Object{$_.ToString("x2")})-join"")}finally{$sha.Dispose()}}
function Compress-GzipBytes([byte[]]$Bytes) {
  $buffer=New-Object System.IO.MemoryStream
  try{
    $gzip=New-Object -TypeName System.IO.Compression.GZipStream -ArgumentList $buffer, ([System.IO.Compression.CompressionMode]::Compress)
    try{$gzip.Write($Bytes,0,$Bytes.Length)}finally{$gzip.Dispose()}
    return ,$buffer.ToArray()
  }finally{$buffer.Dispose()}
}
if(-not(Test-Path $Source)){throw "Source file not found: $Source"}
$app=Get-Content -Raw -Encoding UTF8 $ConfigPath|ConvertFrom-Json
$deps=Get-Content -Raw -Encoding UTF8 $DepsPath|ConvertFrom-Json
$mp4dep=$deps.dependencies|Where-Object{$_.name -eq 'mp4box'}|Select-Object -First 1
if(-not $mp4dep){throw 'mp4box dependency is missing'}
New-Item -ItemType Directory -Force -Path $VendorDir|Out-Null
foreach($depFile in $mp4dep.files){
  if([string]$depFile.sha256 -cnotmatch '^[a-f0-9]{64}$'){throw "Missing or invalid pinned SHA-256 for $($depFile.file)"}
  $local=Join-Path $VendorDir ([string]$depFile.file)
  if($RefreshDependencies -or -not(Test-Path -LiteralPath $local)){
    Write-Host "Downloading $($depFile.file) (MP4Box.js $($mp4dep.version))..." -ForegroundColor Cyan
    # Keep a good offline cache if refresh fails. Never cache unverified bytes.
    $tmp=$local+'.'+[Guid]::NewGuid().ToString('N')+'.tmp'
    try{
      [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
      $wc=New-Object Net.WebClient
      try{$wc.DownloadFile([string]$depFile.url,$tmp)}finally{$wc.Dispose()}
      if((Get-Sha256Hex $tmp) -cne [string]$depFile.sha256){throw "Downloaded file does not match pinned SHA-256"}
      [IO.File]::Copy($tmp,$local,$true)
    }catch{throw "Could not refresh $($depFile.url): $($_.Exception.Message)"}
    finally{if(Test-Path -LiteralPath $tmp){Remove-Item -LiteralPath $tmp -Force}}
  }
}
$specified=-not[string]::IsNullOrWhiteSpace($OutputPath)
if(-not $specified){$OutputPath=[string]$app.build.output}
if(-not[IO.Path]::IsPathRooted($OutputPath)){$OutputPath=Join-Path $Root $OutputPath}
$OutDir=Split-Path -Parent $OutputPath;New-Item -ItemType Directory -Force -Path $OutDir|Out-Null
$html=[IO.File]::ReadAllText($Source,[Text.Encoding]::UTF8)
# Keep the source file editable while retaining the exact pinned embedded WASM bytes in the standalone build.
$ortWasmPlaceholder='__ORT_WASM_GZIP_B64__'
if(-not $html.Contains($ortWasmPlaceholder)){throw 'Embedded WASM placeholder missing'}
$ortWasmParts=@(1..7 | ForEach-Object { Join-Path $Root ('src\embedded\ort-wasm-gzip.part{0:D2}.b64' -f $_) })
foreach($part in $ortWasmParts){if(-not(Test-Path $part)){throw "Missing embedded WASM chunk: $part"}}
$ortWasmPayload=($ortWasmParts | ForEach-Object { [IO.File]::ReadAllText($_,[Text.Encoding]::ASCII) }) -join ''
if($ortWasmPayload.Length -ne 4376504 -or -not $ortWasmPayload.StartsWith('H4sI')){throw 'Embedded WASM payload does not match its pinned format'}
$html=$html.Replace($ortWasmPlaceholder,$ortWasmPayload)
$buildGeneratedAt=[DateTime]::UtcNow
$html = & (Join-Path $Root 'scripts/expand-app-info.ps1') -Template $html -Timestamp ($buildGeneratedAt.ToString('o'))
$licenseText=[IO.File]::ReadAllText((Join-Path $Root 'LICENSE'),[Text.Encoding]::UTF8).TrimEnd()
$notices=[IO.File]::ReadAllText((Join-Path $Root 'THIRD_PARTY_NOTICES.md'),[Text.Encoding]::UTF8)
$licenseBlock=[regex]::Match($notices,'(?s)```text\r?\n(.+?)\r?\n```')
if(-not $licenseBlock.Success){throw 'Missing bundled license texts in THIRD_PARTY_NOTICES.md'}
$buildInfo=@{
  '__BUILD_VERSION__'=[string]$app.version
  '__BUILD_TIMESTAMP_UTC__'=$buildGeneratedAt.ToString('yyyy-MM-dd HH:mm',[Globalization.CultureInfo]::InvariantCulture)+' UTC'
  '__BUILD_LICENSE_TEXT__'=[Net.WebUtility]::HtmlEncode($licenseText)
  '__BUILD_THIRD_PARTY_LICENSES__'=[Net.WebUtility]::HtmlEncode($licenseBlock.Groups[1].Value)
}
foreach($key in $buildInfo.Keys){if(-not $html.Contains($key)){throw "Build info placeholder missing: $key"};$html=$html.Replace($key,[string]$buildInfo[$key])}

$manifestFiles=@()
foreach($depFile in $mp4dep.files){
  $local=Join-Path $VendorDir ([string]$depFile.file)
  $placeholder=[string]$depFile.placeholder
  if(-not $html.Contains($placeholder)){throw "Dependency placeholder missing: $placeholder"}
  $rawBytes=[IO.File]::ReadAllBytes($local)
  $digest=Get-Sha256HexFromBytes $rawBytes
  if($digest -cne [string]$depFile.sha256){throw "SHA-256 mismatch in $local. Run build-standalone.ps1 -RefreshDependencies to restore the pinned file."}
  $gzipBytes=Compress-GzipBytes $rawBytes
  $html=$html.Replace($placeholder,[Convert]::ToBase64String($gzipBytes))
  # Describe the same verified buffers embedded in the HTML, not a second cache read.
  $manifestFiles += [pscustomobject]@{
    file=[string]$depFile.file
    source=[string]$depFile.url
    sha256=$digest
    bytes=$rawBytes.Length
    embedded=[pscustomobject]@{
      compression='gzip'
      bytes=$gzipBytes.Length
      sha256=(Get-Sha256HexFromBytes $gzipBytes)
      encoding='base64'
    }
  }
}
$required=@('Video Face Redactor','connect-src ''none''','ORT_JS_GZIP','ORT_WASM_GZIP','YUNET_GZIP','VideoDecoder','VideoEncoder','MP4Box.createFile()','MP4BOX_MAIN_GZIP_B64','gunzipTextB64','emoji')
foreach($item in $required){if(-not $html.Contains($item)){throw "Required content missing: $item"}}
if($html.Contains('__MP4BOX_') -or $html.Contains('__ORT_WASM_') -or $html.Contains('__BUILD_')){throw 'Unresolved build placeholder found'}
if($html -match '<script[^>]+src=["'']https?://'){throw 'Runtime external script source detected'}
[IO.File]::WriteAllText($OutputPath,$html,(New-Object Text.UTF8Encoding($false)))
[IO.File]::WriteAllText((Join-Path $OutDir '.nojekyll'),'',(New-Object Text.UTF8Encoding($false)))
# Keep a convenient expanded root-level copy for local use and GitHub releases.
$RootHtml = Join-Path $Root 'video-face-redactor.html'
[IO.File]::WriteAllText($RootHtml,$html,(New-Object Text.UTF8Encoding($false)))
$manifest=[pscustomobject]@{
  generatedAt=$buildGeneratedAt.ToString('o')
  app=[pscustomobject]@{name=[string]$app.name;version=[string]$app.version}
  dependencies=@([pscustomobject]@{name=[string]$mp4dep.name;version=[string]$mp4dep.version;license=[string]$mp4dep.license;files=$manifestFiles})
}
$manifestPath=Join-Path $OutDir 'dependency-manifest.json'
$manifestJson=$manifest|ConvertTo-Json -Depth 8
[IO.File]::WriteAllText($manifestPath,$manifestJson,(New-Object Text.UTF8Encoding($false)))
Write-Host "Built Video Face Redactor $($app.version)" -ForegroundColor Green
Write-Host "Output: $OutputPath"
Write-Host "Root copy: $RootHtml"
Write-Host "Dependency manifest: $manifestPath"
Write-Host "Size: $([Math]::Round((Get-Item $OutputPath).Length/1MB,2)) MB"
Write-Host "Embedded libraries: gzip + Base64 (runtime remains offline)" -ForegroundColor DarkGray
Write-Host "SHA-256: $(Get-Sha256Hex $OutputPath)"
if(-not $SkipSelfExtract -and [bool]$app.build.selfExtract.enabled){
  if(-not(Test-Path $SelfExtractBuilder)){throw "Self-extract builder not found: $SelfExtractBuilder"}
  $selfOut=if($specified){Join-Path (Split-Path -Parent $OutputPath) (([IO.Path]::GetFileNameWithoutExtension($OutputPath))+'.self-extract.html')}else{Join-Path $Root ([string]$app.build.selfExtract.output)}
  & $SelfExtractBuilder -InputPath $OutputPath -OutputPath $selfOut -AppName ([string]$app.name) -AppNameJa ([string]$app.nameJa)
}
