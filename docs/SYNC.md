# Medilo — Manual Remote Sync & Snapshot Guide

Remote push from this local import is marked **`UNVERIFIED`** until you confirm your target GitHub remote (`https://github.com/HarmanPahalajani/Medilo.git` or `https://github.com/gourav-cloud/swasthya-setu.git`).

## Snapshot Archive
- **Path:** `outputs/medilo-phase7-snapshot.zip`
- **Branch included:** `feature/medilo-mvp` (with tags `phase-2-complete` .. `phase-7-complete`)

## Manual Push Commands (PowerShell)
```powershell
Set-Location "C:\Users\Win11 Pro\antigravity\imported_project-2026-12-21-28999"
git remote add origin https://github.com/HarmanPahalajani/Medilo.git
git push -u origin feature/medilo-mvp --tags
git ls-remote origin refs/heads/feature/medilo-mvp
```
