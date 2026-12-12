#!/bin/sh
set -eu
{
cat <<'HTML'
<!doctype html><html lang="en"><meta charset="utf-8"><title>Stageworks · Operator manual</title>
<style>html{color-scheme:dark}body{font:15px/1.65 system-ui;max-width:830px;padding:8px 23px;margin:auto;color:#d5e1f1;background:#111721}a,h2{color:#60e4ff}a{text-decoration:none}a:hover{text-decoration:underline}h2{margin:2em 0 .6em;border-top:1px solid #354355;padding-top:1em}strong,h1{color:white}table{border-collapse:collapse}th,td{padding:8px 12px;border:1px solid #344258;text-align:left}th{background:#1d2938}li{margin:.48em 0}nav ul{list-style:none;padding-left:8px}nav{padding:6px 15px;background:#192232;border-radius:8px}.top{position:fixed;bottom:12px;right:12px;background:#263c52;border-radius:8px;padding:5px 12px}img{max-width:88px;filter:brightness(0) invert(.92);float:right}@media print{body,h1,h2,strong,a{color:black;background:white}.top,img{display:none}h2{break-after:avoid}}</style>
<body id="start"><img src="assets/lenlu.svg" alt="Lenlu Groups"><a href="#start" class="top">↑ Index</a>
HTML
pandoc --from=gfm --to=html5 --toc --standalone -M pagetitle=Stageworks docs/Manual.md | sed -n '/^<body>/,/^<\/body>/p' | sed '1d;$d'
echo '</body></html>'
} > studio/manual.html
