$ErrorActionPreference = 'Stop'

$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) {
    $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'
}
Push-Location -LiteralPath $PSScriptRoot
try {
    New-Item -ItemType Directory -Path 'dist' -Force | Out-Null
    $compilerArgs = @(
        '/nologo', '/target:winexe', '/optimize+', '/warnaserror', '/platform:anycpu',
        '/out:dist\JustGoof Doom.exe', '/win32manifest:app.manifest',
        '/resource:art\atlas.png,Doom.Atlas', '/resource:art\frames.csv,Doom.Frames',
        '/reference:System.Drawing.dll', '/reference:System.Windows.Forms.dll',
        'Program.cs', 'Overlay.cs', 'Surface.cs', 'Scene.cs', 'Actor.cs', 'Composer.cs'
    )
    & $compiler @compilerArgs
    if ($LASTEXITCODE -ne 0) { throw "Build failed with compiler exit code $LASTEXITCODE." }
} finally {
    Pop-Location
}
