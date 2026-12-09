# Lenlu FileCheck

A native Windows duplicate-file finder by **Lenlu Groups**. Use it to audit project archives, photo exports, downloads or backups before organizing them. It works offline, without an account or browser extension.

## Get started

1. Download the portable executable or installer from [GitHub Releases](https://github.com/lenluarun/F/releases).
2. Run **FileCheck.exe** for the portable app or **Lenlu-FileCheck-Setup-1.0.1.exe** to install it for your Windows account. Both are unsigned. Windows 10 or 11 with .NET Framework 4.8 is recommended.
3. Click **Browse** or paste a folder path. Select **Include subfolders** and a minimum file size. Click **Scan folder**. You can cancel a scan.
4. Review duplicate groups in descending order of extra copy size. Select a group to see every matching path. Filter by part of a filename or path. Select a copy and click **Show in Explorer** to inspect it.
5. **Export CSV** saves all matched paths, sizes, group numbers and SHA-256 fingerprints, including groups hidden by the search filter. **Skipped entries** lists entries excluded during discovery or comparison. A rescan replaces the previous results.

FileCheck leaves scanned files intact. Manage individual files separately in Explorer.

## How matching works

FileCheck indexes non-empty files meeting the chosen size threshold, hashes candidates with equal lengths using SHA-256, then compares matching candidates byte by byte. It streams file contents in 64 KiB chunks. It skips reparse points, offline placeholders and system entries. Files with multiple hard links are excluded from content comparison so their directory aliases do not inflate savings. Read failures and observed changes are reported. Results reflect files at scan time.

**Extra copy size** is the total logical length of all but one copy in each group. Compression, sparse files and filesystem allocation can affect actual space recovered. Similar photos or documents with different metadata will only match when their stored bytes are identical.

## Build

Run **.\build.ps1** from Windows PowerShell with .NET Framework and Inno Setup 6 installed. Outputs go to **build**. The original green folder-and-gateway mark identifies FileCheck in the header, app icon and installer. The footer carries the monochrome Lenlu Groups lockup and the credit **A digital product by Lenlu Groups**. Its installer has a dedicated product identity.
