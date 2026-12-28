# Deploy only the new parent request services and merged Firestore rules.
# Run from a checked-out and reviewed v6.4.4 repository. No Git push or release.
param([string]$Project = "apeis-strength", [switch]$EnableAI)
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
if (!(Test-Path "firebase.json") -or !(Test-Path "functions/parent-requests.js")) { throw "Run in the updated portal repository." }
$firebase = Get-Command firebase.cmd -ErrorAction SilentlyContinue
if (!$firebase) { $firebase = Get-Command firebase -ErrorAction Stop }
$npm = Get-Command npm.cmd -ErrorAction Stop
function Run-Checked($cmd, [string[]]$argv) {
  & $cmd.Source @argv
  if ($LASTEXITCODE -ne 0) { throw "Stopped because $($cmd.Name) returned exit code $LASTEXITCODE. Do not activate the public link yet." }
}
Write-Host "Target Firebase project: $Project. This will deploy rules and selected Cloud Functions, not reset data."
if ((Read-Host "Type the exact project ID to proceed") -ne $Project) { throw "Cancelled." }
Push-Location functions
try { Run-Checked $npm @("ci"); Run-Checked $npm @("test") } finally { Pop-Location }
Run-Checked $firebase @("deploy","--only","firestore:rules","--project",$Project)
$only = "functions:strength-ops:spParentRequestPublic,functions:strength-ops:spParentRequestStaff,functions:strength-ops:spParentRequestEscalation,functions:strength-ops:spParentRequestTransferSync"
Run-Checked $firebase @("deploy","--only",$only,"--project",$Project)
if ($EnableAI) {
  Write-Host "Enter your Gemini API key at the Firebase prompt. Do not paste it in chat or GitHub."
  Run-Checked $firebase @("functions:secrets:set","SP_PARENT_AI_KEY","--project",$Project)
  Run-Checked $firebase @("deploy","--only","functions:strength-ops:spParentRequestAI","--project",$Project)
}
Write-Host "Cloud deployment succeeded. Keep public submissions disabled until a controlled synthetic end-to-end test passes. See docs/PARENT-FACILITATION-V644.md."
