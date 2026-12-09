# Rebuilds this GitHub Pages site from the source folders.
#   portfolio      -> /                (D:\eyad-portfolio, public pages only)
#   projects 02-11 -> /projects/       (D:\Personal Projects)
#   Signal POS     -> /signal-pos/     (GitHub: EyadALDeek010/signal-pos-phone-shop)
# Run:  powershell -ExecutionPolicy Bypass -File build.ps1
# Then: git add -A; git commit -m "Update site"; git push
$ErrorActionPreference = 'Stop'
$site      = $PSScriptRoot
$portfolio = 'D:\eyad-portfolio'
$projects  = 'D:\Personal Projects'
$base      = 'https://eyadaldeek010.github.io'
$utf8      = New-Object System.Text.UTF8Encoding($false)

# Clean everything except git data and this script
Get-ChildItem $site -Force | Where-Object { $_.Name -notin '.git', 'build.ps1', 'README.md' } | Remove-Item -Recurse -Force

# 1. Portfolio (no admin page, no database files)
foreach ($f in 'index.html', 'request.html', '404.html', 'favicon.svg', 'robots.txt', 'sitemap.xml') {
  Copy-Item "$portfolio\$f" "$site\$f"
}
New-Item -ItemType Directory "$site\assets" | Out-Null
foreach ($d in 'css', 'js', 'data', 'img', 'projects') { Copy-Item "$portfolio\assets\$d" "$site\assets\$d" -Recurse }
Remove-Item "$site\assets\css\admin.css", "$site\assets\js\admin.js" -ErrorAction SilentlyContinue

# 2. Projects gallery and apps 02-11
New-Item -ItemType Directory "$site\projects\_shared" -Force | Out-Null
Copy-Item "$projects\index.html" "$site\projects\index.html"
foreach ($f in 'kit.css', 'kit.js', 'home.css', 'student-forum.png') { Copy-Item "$projects\_shared\$f" "$site\projects\_shared\$f" }
Get-ChildItem $projects -Directory | Where-Object { $_.Name -match '^(0[2-9]|1[01])-' } | ForEach-Object {
  Copy-Item $_.FullName "$site\projects\$($_.Name)" -Recurse
}
Get-ChildItem "$site\projects" -Recurse -Include 'README.md', 'vercel.json' | Remove-Item -Force

# 3. Signal POS from its own repository (web files only)
$tmp = Join-Path $env:TEMP 'signal-pos-build'
if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
git clone -q --depth 1 https://github.com/EyadALDeek010/signal-pos-phone-shop.git $tmp
New-Item -ItemType Directory "$site\signal-pos" | Out-Null
Get-ChildItem $tmp -File | Where-Object { $_.Extension -in '.html', '.css', '.js', '.png', '.svg', '.jpg', '.webp' } |
  Copy-Item -Destination "$site\signal-pos"
Remove-Item $tmp -Recurse -Force

# 4. Point links at this site (portfolio's project links included)
function Set-Text($path, $pairs) {
  $c = [IO.File]::ReadAllText($path, $utf8)
  foreach ($k in $pairs.Keys) { $c = $c.Replace($k, $pairs[$k]) }
  [IO.File]::WriteAllText($path, $c, $utf8)
}
$portfolioUrls = @{ 'https://eyad-portfolio-two.vercel.app' = $base }
foreach ($f in 'index.html', 'request.html', 'robots.txt', 'sitemap.xml') { Set-Text "$site\$f" $portfolioUrls }
Set-Text "$site\assets\data\projects.json" @{
  'https://eyad-personal-projects.vercel.app/' = "$base/projects/"
  'https://signal-pos-six.vercel.app/'         = "$base/signal-pos/"
}
Set-Text "$site\projects\index.html" @{
  'https://eyad-portfolio-iota.vercel.app/' = "$base/"
  'href="https://studentforum.wuaze.com/" target="_blank" rel="noopener"' = 'href="#" aria-disabled="true"'
}

# GitHub Pages: serve files as-is (no Jekyll processing)
New-Item -ItemType File "$site\.nojekyll" -Force | Out-Null
"Built: $(Get-Date -Format s)"
