$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$source = Join-Path $root 'extension'
$manifestPath = Join-Path $source 'manifest.json'
$version = (Get-Content $manifestPath -Raw | ConvertFrom-Json).version
$publishedVersion = (Get-Content (Join-Path $root 'version.json') -Raw | ConvertFrom-Json).version
if ($version -ne $publishedVersion) { throw 'Manifest ve site sürümleri farklı.' }

$output = Join-Path $root 'downloads'
New-Item -ItemType Directory -Path $output -Force | Out-Null
$temporary = Join-Path ([IO.Path]::GetTempPath()) ('vod-studio-' + [Guid]::NewGuid())
New-Item -ItemType Directory -Path $temporary | Out-Null
try {
    Copy-Item (Join-Path $source '*') -Destination $temporary
    $chromium = Join-Path $output "vod-studio-chrome-$version.zip"
    Compress-Archive -Path (Join-Path $temporary '*') -DestinationPath $chromium -Force
    foreach ($browser in @('edge', 'brave', 'opera', 'vivaldi', 'safari')) {
        Copy-Item $chromium (Join-Path $output "vod-studio-$browser-$version.zip")
    }
    Copy-Item $chromium (Join-Path $root 'VOD.zip')

    $firefox = Get-Content $manifestPath -Raw | ConvertFrom-Json -AsHashtable
    $firefox.browser_specific_settings = @{
        gecko = @{
            id = 'vod-studio@haking.tr'
            strict_min_version = '142.0'
            data_collection_permissions = @{ required = @('none') }
        }
    }
    $firefox | ConvertTo-Json -Depth 12 | Set-Content (Join-Path $temporary 'manifest.json') -Encoding utf8
    Compress-Archive -Path (Join-Path $temporary '*') -DestinationPath (Join-Path $output "vod-studio-firefox-$version.zip") -Force
} finally {
    Get-ChildItem -LiteralPath $temporary -File | Remove-Item
    Remove-Item -LiteralPath $temporary
}
