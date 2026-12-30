# Run with PowerShell 7 on Windows x64. Tauri calls Hook once per signing target.
param(
    [Parameter(Mandatory)]
    [ValidateSet('Collect', 'Prepare', 'Package', 'Verify', 'Hook')]
    [string] $Stage,
    [string] $FilePath
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = Split-Path $PSScriptRoot -Parent
$work = Join-Path $root 'target\signpath'
$config = Get-Content -Raw (Join-Path $root 'src-tauri\tauri.conf.json') | ConvertFrom-Json
$version = $config.version
if ($version -notmatch '^\d+\.\d+\.\d+$' -or $version -ne (Get-Content -Raw (Join-Path $root 'package.json') | ConvertFrom-Json).version) {
    throw 'Expected matching stable Tauri and npm versions.'
}

function Assert-Product([string] $Path) {
    if ($Path.EndsWith('.msi')) {
        $installer = New-Object -ComObject WindowsInstaller.Installer
        $db = $installer.OpenDatabase($Path, 0)
        $view = $db.OpenView('SELECT `Value` FROM `Property` WHERE `Property` = ''ProductVersion''')
        $view.Execute()
        $actualVersion = $view.Fetch().StringData(1)
        $product = $db.SummaryInformation(0).Property(3)
    } else {
        $info = (Get-Item -LiteralPath $Path).VersionInfo
        $actualVersion = $info.ProductVersion
        $product = $info.ProductName
    }
    if ($product -cne $config.productName -or $actualVersion -cne $version) {
        throw "Unexpected product or version for $Path ($product, $actualVersion)"
    }
}

function Assert-Signed([string] $Path) {
    $pin = $env:SIGNPATH_CERT_SHA256
    if ($pin -notmatch '^[0-9a-fA-F]{64}$') { throw 'Set SIGNPATH_CERT_SHA256 to the approved certificate SHA-256 fingerprint.' }
    $signature = Get-AuthenticodeSignature -LiteralPath $Path
    if ($signature.Status -ne 'Valid' -or $signature.SignatureType -ne 'Authenticode' -or
        !$signature.TimeStamperCertificate -or $signature.SignerCertificate.GetCertHashString('SHA256') -ne $pin) {
        throw "Missing or untrusted timestamped SignPath signature: $Path ($($signature.Status))"
    }

    Assert-Product $Path
}

function Copy-Installer([string] $Bundle, [string] $Suffix, [string] $OutputDir) {
    $file = Join-Path $root "target\release\bundle\$Bundle\Fretboard Master_${version}_x64$Suffix"
    Assert-Product $file
    $asset = Join-Path $OutputDir "Fretboard.Master_${version}_x64$Suffix"
    Copy-Item -LiteralPath $file -Destination $asset
    Get-FileHash -LiteralPath $asset -Algorithm SHA256 | Format-List Hash, Path
}

if ($Stage -eq 'Hook') {
    $bundle = $env:FBM_BUNDLE
    $name = Split-Path $FilePath -Leaf
    if ($name -eq 'fretboard-master.exe') {
        $target = "fretboard-master-$bundle.exe"
    } elseif ($bundle -eq 'nsis' -and $name -like 'nst*.tmp') {
        $target = 'uninstall.exe'
    } else {
        # Outer installers are submitted together in a separate signing request.
        return
    }
    $unsigned = Join-Path $work "unsigned-apps\$target"
    if ($env:FBM_STAGE -eq 'Prepare') {
        Assert-Product $FilePath
        Copy-Item -LiteralPath $FilePath -Destination $unsigned
    } elseif ($env:FBM_STAGE -eq 'Package') {
        if ($name -eq 'fretboard-master.exe' -and (Get-FileHash $FilePath).Hash -ne (Get-FileHash $unsigned).Hash) {
            throw "Application changed between signing and packaging: $bundle"
        }
        $signed = Join-Path $work "signed-apps\$target"
        Assert-Signed $signed
        Copy-Item -LiteralPath $signed -Destination $FilePath -Force
        New-Item -ItemType File -Path (Join-Path $work "used-$target") | Out-Null
    } else {
        throw 'Unexpected SignPath packaging stage.'
    }
    return
}

Set-Location $root
$assets = [ordered]@{ nsis = '-setup.exe'; msi = '_en-US.msi' }
if ($Stage -eq 'Collect') {
    $output = Join-Path $root 'target\windows'
    New-Item -ItemType Directory -Path $output -Force | Out-Null
    foreach ($bundle in $assets.Keys) {
        Copy-Installer $bundle $assets[$bundle] $output
    }
    return
}
if ($Stage -eq 'Verify') {
    foreach ($suffix in $assets.Values) {
        Assert-Signed (Join-Path $work "signed-installers\Fretboard.Master_${version}_x64$suffix")
    }
    return
}

if ($Stage -eq 'Prepare') {
    New-Item -ItemType Directory -Path (Join-Path $work 'unsigned-apps') | Out-Null
}
$output = Join-Path $work "$Stage-installers"
New-Item -ItemType Directory -Path $output | Out-Null
$hook = @{ cmd = 'pwsh'; args = @('-NoProfile', '-File', $PSCommandPath, 'Hook', '%1') }
$overrides = @{ bundle = @{ windows = @{ signCommand = $hook } } } | ConvertTo-Json -Depth 6 -Compress
$env:FBM_STAGE = $Stage
foreach ($bundle in $assets.Keys) {
    $env:FBM_BUNDLE = $bundle
    & node .\node_modules\@tauri-apps\cli\tauri.js bundle --ci --bundles $bundle --config $overrides
    if ($LASTEXITCODE -ne 0) { throw "Tauri $bundle packaging failed." }
    Copy-Installer $bundle $assets[$bundle] $output
}

# NSIS may ignore an unsuccessful uninstaller finalizer. Require every hook to have completed.
foreach ($name in 'fretboard-master-nsis.exe', 'fretboard-master-msi.exe', 'uninstall.exe') {
    $evidence = if ($Stage -eq 'Prepare') { "unsigned-apps\$name" } else { "used-$name" }
    if (!(Test-Path -LiteralPath (Join-Path $work $evidence))) { throw "Missing $Stage hook for $name" }
}
if ((Get-FileHash "$work\unsigned-apps\fretboard-master-nsis.exe").Hash -eq
    (Get-FileHash "$work\unsigned-apps\fretboard-master-msi.exe").Hash) {
    throw 'Missing Tauri bundle-type patch.'
}
